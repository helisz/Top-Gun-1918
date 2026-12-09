import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { audioManager } from '../core/AudioManager';
import { EntityVisualRig } from '../visuals/EntityVisualRig';
import { TEXTURES } from '../visuals/TextureFactory';

export type EnemyArchetype = 'fokker' | 'albatros' | 'flak';

export interface EnemyUpdateHooks {
  onFireBullet: (
    x: number,
    y: number,
    vx: number,
    vy: number,
    textureKey: string,
    radius: number
  ) => void;
  onSpawnSmoke: (x: number, y: number, dark: boolean) => void;
  onFlakDetonate: (x: number, y: number, radius: number) => void;
}

export class Enemy {
  public readonly rig: EntityVisualRig;
  public active = false;
  public archetype: EnemyArchetype = 'fokker';
  public isGround = false;
  public heavyArmor = false;
  public formationId = 0;

  public x = 0;
  public y = 0;
  public vx = 0;
  public vy = 0;
  public hp = 30;
  public maxHp = 30;
  public hitRadius = 24;
  public starDrop = 3;

  // Telegraph / state machine fields
  public state: 'IDLE_FLY' | 'TELEGRAPH_AIM' | 'LOCKED' | 'FIRING' = 'IDLE_FLY';
  public telegraphProgress = 0;
  public targetX = 0;
  public targetY = 0;
  public flakRadius = 56;

  private age = 0;
  private baseX = 0;
  private fireTimer = 1.0;
  private telegraphTimer = 0;
  private smokeTimer = 0;

  constructor(scene: Phaser.Scene) {
    this.rig = new EntityVisualRig(scene, {
      x: -200,
      y: -200,
      bodyTexture: TEXTURES.ENEMY_FOKKER,
      bodyDepth: DEPTH.AIR_ENEMIES,
      shadowTexture: TEXTURES.SHADOW_PLANE,
      shadowDepth: DEPTH.AIR_SHADOWS,
      shadowOffset: { x: 18, y: 26 },
      turretTexture: TEXTURES.ENEMY_FLAK_TURRET,
      turretOffset: { x: 0, y: -2 },
      normalMapKey: 'enemy_generic_n', // Reserved for Phase 5 HD-2D
      sockets: {
        muzzles: [{ x: 0, y: 18 }],
        exhausts: [{ x: 0, y: -14 }],
        light: { x: 0, y: 0 },
      },
    });
    this.rig.setVisible(false);
  }

  public spawn(
    archetype: EnemyArchetype,
    x: number,
    y: number,
    formationId = 0
  ): void {
    this.active = true;
    this.archetype = archetype;
    this.formationId = formationId;
    this.x = x;
    this.y = y;
    this.baseX = x;
    this.age = 0;
    this.state = 'IDLE_FLY';
    this.telegraphProgress = 0;
    this.telegraphTimer = 0;
    this.smokeTimer = 0;

    if (archetype === 'fokker') {
      this.isGround = false;
      this.heavyArmor = false;
      this.maxHp = 28;
      this.hp = this.maxHp;
      this.hitRadius = 24; // +15% generous hitbox
      this.starDrop = 2;
      this.vx = 0;
      this.vy = 135;
      this.fireTimer = 0.8 + Math.random() * 0.6;
      this.rig.setTexture(TEXTURES.ENEMY_FOKKER);
      this.rig.body.setDepth(DEPTH.AIR_ENEMIES);
      this.rig.shadow?.setVisible(true);
      this.rig.turret?.setVisible(false);
    } else if (archetype === 'albatros') {
      this.isGround = false;
      this.heavyArmor = false;
      this.maxHp = 52;
      this.hp = this.maxHp;
      this.hitRadius = 26;
      this.starDrop = 4;
      this.vx = 0;
      this.vy = 110;
      this.fireTimer = 1.1;
      this.rig.setTexture(TEXTURES.ENEMY_ALBATROS);
      this.rig.body.setDepth(DEPTH.AIR_ENEMIES);
      this.rig.shadow?.setVisible(true);
      this.rig.turret?.setVisible(false);
    } else {
      // Ground Flak 88mm (heavy armor + rotating turret)
      this.isGround = true;
      this.heavyArmor = true;
      this.maxHp = 110;
      this.hp = this.maxHp;
      this.hitRadius = 28;
      this.starDrop = 6;
      this.vx = 0;
      this.vy = 62; // Matches terrain scroll speed
      this.fireTimer = 1.4;
      this.rig.setTexture(TEXTURES.ENEMY_FLAK_BASE);
      this.rig.body.setDepth(DEPTH.GROUND_ENEMIES);
      this.rig.shadow?.setVisible(false);
      this.rig.turret?.setVisible(true).setDepth(DEPTH.GROUND_ENEMIES + 1);
    }

    this.rig.body.clearTint();
    this.rig.turret?.clearTint();
    this.rig.body.setVisible(true);
    this.rig.setStateLabel(this.state);
    this.rig.setPosition(this.x, this.y);
  }

  /** Returns { killed, wasHeavyRicochet } */
  public takeDamage(damage: number, armorPiercing: boolean): { killed: boolean; wasHeavyRicochet: boolean } {
    if (!this.active) return { killed: false, wasHeavyRicochet: false };

    const ricochet = this.heavyArmor && !armorPiercing;
    const finalDamage = ricochet ? damage * 0.5 : damage;
    this.hp -= finalDamage;
    this.rig.triggerHitFlash(40, ricochet);

    if (this.hp <= 0) {
      this.deactivate();
      return { killed: true, wasHeavyRicochet: ricochet };
    }
    return { killed: false, wasHeavyRicochet: ricochet };
  }

  public update(
    dtSec: number,
    playerX: number,
    playerY: number,
    hooks: EnemyUpdateHooks
  ): void {
    if (!this.active) return;
    this.age += dtSec;

    if (this.archetype === 'fokker') {
      this.y += this.vy * dtSec;
      this.x = this.baseX + Math.sin(this.age * 2.8) * 55;
      this.fireTimer -= dtSec;
      if (this.fireTimer <= 0 && this.y > 40 && this.y < GAME_HEIGHT * 0.65) {
        this.fireTimer = 1.8;
        this.state = 'FIRING';
        const angle = Math.atan2(playerY - this.y, playerX - this.x);
        const speed = 235;
        hooks.onFireBullet(
          this.x,
          this.y + 18,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          TEXTURES.BULLET_ENEMY,
          6
        );
      } else if (this.fireTimer < 1.55) {
        this.state = 'IDLE_FLY';
      }
    } else if (this.archetype === 'albatros') {
      // Descend to upper combat zone, then hover and snipe with 0.6s telegraph + 0.15s lock
      if (this.y < 190) {
        this.y += this.vy * dtSec;
      } else {
        this.y += 18 * dtSec;
      }

      if (this.state === 'IDLE_FLY') {
        this.fireTimer -= dtSec;
        if (this.fireTimer <= 0 && this.y > 70 && this.y < GAME_HEIGHT * 0.65) {
          this.state = 'TELEGRAPH_AIM';
          this.telegraphTimer = 0.6;
          this.targetX = playerX;
          this.targetY = playerY;
          audioManager.playTelegraph();
        }
      } else if (this.state === 'TELEGRAPH_AIM') {
        this.telegraphTimer -= dtSec;
        this.telegraphProgress = 1 - Math.max(0, this.telegraphTimer / 0.6);
        // Track player smoothly during telegraph
        this.targetX = Phaser.Math.Linear(this.targetX, playerX, Math.min(1, dtSec * 6));
        this.targetY = Phaser.Math.Linear(this.targetY, playerY, Math.min(1, dtSec * 6));
        if (this.telegraphTimer <= 0) {
          this.state = 'LOCKED';
          this.telegraphTimer = 0.15;
        }
      } else if (this.state === 'LOCKED') {
        this.telegraphTimer -= dtSec;
        if (this.telegraphTimer <= 0) {
          const angle = Math.atan2(this.targetY - this.y, this.targetX - this.x);
          const speed = 470;
          hooks.onFireBullet(
            this.x,
            this.y + 18,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed,
            TEXTURES.BULLET_SNIPER,
            5
          );
          this.state = 'IDLE_FLY';
          this.fireTimer = 2.4;
          this.telegraphProgress = 0;
        }
      }
    } else {
      // Ground Flak 88mm
      this.y += this.vy * dtSec;
      if (this.rig.turret) {
        const aimAngle = Math.atan2(playerY - this.y, playerX - this.x);
        this.rig.turret.setRotation(aimAngle);
      }

      if (this.state === 'IDLE_FLY') {
        this.fireTimer -= dtSec;
        if (this.fireTimer <= 0 && this.y > 60 && this.y < GAME_HEIGHT * 0.78) {
          this.state = 'TELEGRAPH_AIM';
          this.telegraphTimer = 0.95;
          this.targetX = Phaser.Math.Clamp(playerX + (Math.random() - 0.5) * 40, 60, GAME_WIDTH - 60);
          this.targetY = Phaser.Math.Clamp(playerY + (Math.random() - 0.5) * 40, 120, GAME_HEIGHT - 100);
          audioManager.playTelegraph();
        }
      } else if (this.state === 'TELEGRAPH_AIM') {
        this.telegraphTimer -= dtSec;
        this.telegraphProgress = 1 - Math.max(0, this.telegraphTimer / 0.95);
        if (this.telegraphTimer <= 0) {
          hooks.onFlakDetonate(this.targetX, this.targetY, this.flakRadius);
          this.state = 'IDLE_FLY';
          this.fireTimer = 2.6;
          this.telegraphProgress = 0;
        }
      }
    }

    // Tiered damage smoke thresholds (<=60% white smoke, <=30% dark smoke)
    const hpRatio = this.hp / this.maxHp;
    if (hpRatio <= 0.6) {
      this.smokeTimer -= dtSec;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = hpRatio <= 0.3 ? 0.08 : 0.16;
        const ex = this.rig.getWorldSocket(this.rig.sockets.exhausts[0]);
        hooks.onSpawnSmoke(ex.x, ex.y, hpRatio <= 0.3);
      }
    }

    this.rig.setStateLabel(this.state);
    this.rig.setPosition(this.x, this.y, 1.0);
    this.rig.update(dtSec * 1000);

    // Off-screen cull (> 70px)
    if (this.y > GAME_HEIGHT + 70 || this.x < -80 || this.x > GAME_WIDTH + 80) {
      this.deactivate();
    }
  }

  public deactivate(): void {
    this.active = false;
    this.state = 'IDLE_FLY';
    this.telegraphProgress = 0;
    this.rig.setVisible(false);
  }
}
