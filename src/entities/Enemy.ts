import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { audioManager } from '../core/AudioManager';
import { EntityVisualRig } from '../visuals/EntityVisualRig';
import { TEXTURES } from '../visuals/TextureFactory';

export type EnemyArchetype =
  | 'fokker'
  | 'albatros'
  | 'flak'
  | 'destroyer'
  | 'uboot'
  | 'supply'
  | 'balloon'
  | 'train_car';

export type FlightPattern = 'sine' | 'straight' | 'sweep_r' | 'sweep_l' | 'converge' | 'snake_s';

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
  public invulnerable = false;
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
  public state:
    | 'IDLE_FLY'
    | 'TELEGRAPH_AIM'
    | 'LOCKED'
    | 'FIRING'
    | 'SUBMERGED'
    | 'PERISCOPE'
    | 'SURFACING'
    | 'SURFACED_COMBAT'
    | 'DIVING' = 'IDLE_FLY';
  public telegraphProgress = 0;
  public targetX = 0;
  public targetY = 0;
  public flakRadius = 56;

  private age = 0;
  private baseX = 0;
  private fireTimer = 1.0;
  private telegraphTimer = 0;
  private subCycleTimer = 0;
  private smokeTimer = 0;
  private bulletSpeedMult = 1.0;
  private flightPattern: FlightPattern = 'sine';
  private flightPhase = 0;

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
      normalMapKey: 'enemy_generic_n',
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
    formationId = 0,
    hpMult = 1.0,
    bulletSpeedMult = 1.0,
    flightPattern: FlightPattern = 'sine',
    flightPhase = 0,
    isElite = false,
    eliteHpMult = 3.0
  ): void {
    this.active = true;
    this.archetype = archetype;
    this.formationId = formationId;
    this.bulletSpeedMult = bulletSpeedMult;
    this.flightPattern = flightPattern;
    this.flightPhase = flightPhase;
    this.x = x;
    this.y = y;
    this.baseX = x;
    this.age = 0;
    this.invulnerable = false;
    this.state = 'IDLE_FLY';
    this.telegraphProgress = 0;
    this.telegraphTimer = 0;
    this.subCycleTimer = 0;
    this.smokeTimer = 0;
    this.rig.setScaleMult(isElite ? 1.48 : 1.0);

    // Global +30% enemy HP buff across all archetypes
    const effectiveHpMult = hpMult * 1.3;

    if (archetype === 'fokker') {
      this.isGround = false;
      this.heavyArmor = false;
      this.maxHp = Math.round(28 * effectiveHpMult);
      this.hitRadius = 24;
      this.starDrop = 2;
      this.vy = flightPattern === 'snake_s' ? 148 : flightPattern === 'sweep_l' || flightPattern === 'sweep_r' ? 122 : 135;
      this.fireTimer = 0.8 + Math.random() * 0.6;
      this.rig.setTexture(TEXTURES.ENEMY_FOKKER);
      this.rig.body.setDepth(DEPTH.AIR_ENEMIES);
      this.rig.shadow?.setVisible(true);
      this.rig.turret?.setVisible(false);
    } else if (archetype === 'albatros') {
      this.isGround = false;
      this.heavyArmor = false;
      this.maxHp = Math.round(52 * effectiveHpMult);
      this.hitRadius = 26;
      this.starDrop = 4;
      this.vy = 110;
      this.fireTimer = 1.1;
      this.rig.setTexture(TEXTURES.ENEMY_ALBATROS);
      this.rig.body.setDepth(DEPTH.AIR_ENEMIES);
      this.rig.shadow?.setVisible(true);
      this.rig.turret?.setVisible(false);
    } else if (archetype === 'flak') {
      this.isGround = true;
      this.heavyArmor = true;
      this.maxHp = Math.round(110 * effectiveHpMult);
      this.hitRadius = 28;
      this.starDrop = 6;
      this.vy = 62;
      this.fireTimer = 1.4;
      this.rig.setTexture(TEXTURES.ENEMY_FLAK_BASE);
      this.rig.body.setDepth(DEPTH.GROUND_ENEMIES);
      this.rig.shadow?.setVisible(false);
      this.rig.turret?.setVisible(true).setDepth(DEPTH.GROUND_ENEMIES + 1);
    } else if (archetype === 'destroyer') {
      this.isGround = true;
      this.heavyArmor = true;
      this.maxHp = Math.round(150 * effectiveHpMult);
      this.hitRadius = 52;
      this.starDrop = 7;
      this.vy = 54;
      this.fireTimer = 1.2;
      this.rig.setTexture(TEXTURES.ENEMY_DESTROYER);
      this.rig.body.setDepth(DEPTH.GROUND_ENEMIES);
      this.rig.shadow?.setVisible(false);
      this.rig.turret?.setVisible(true).setDepth(DEPTH.GROUND_ENEMIES + 1);
    } else if (archetype === 'uboot') {
      this.isGround = true;
      this.heavyArmor = false;
      this.maxHp = Math.round(95 * effectiveHpMult);
      this.hitRadius = 44;
      this.starDrop = 8;
      this.vy = 48;
      this.state = 'SUBMERGED';
      this.invulnerable = true;
      this.subCycleTimer = 1.6;
      this.fireTimer = 0.8;
      this.rig.setTexture(TEXTURES.ENEMY_UBOOT_SUB);
      this.rig.body.setDepth(DEPTH.GROUND_ENEMIES);
      this.rig.shadow?.setVisible(false);
      this.rig.turret?.setVisible(false);
    } else if (archetype === 'balloon') {
      // City Barrage Balloon (drifting mid-air obstacle)
      this.isGround = false;
      this.heavyArmor = false;
      this.maxHp = Math.round(65 * effectiveHpMult);
      this.hitRadius = 24;
      this.starDrop = 4;
      this.vy = 52;
      this.fireTimer = 999;
      this.rig.setTexture(TEXTURES.ENEMY_BALLOON);
      this.rig.body.setDepth(DEPTH.AIR_ENEMIES);
      this.rig.shadow?.setVisible(true);
      this.rig.turret?.setVisible(false);
    } else if (archetype === 'train_car') {
      // Armored Train Railcar (heavy armor + rotating turret)
      this.isGround = true;
      this.heavyArmor = true;
      this.maxHp = Math.round(125 * effectiveHpMult);
      this.hitRadius = 26;
      this.starDrop = 6;
      this.vy = 76;
      this.fireTimer = 1.1 + Math.random() * 0.5;
      this.rig.setTexture(TEXTURES.ENEMY_TRAIN_CAR);
      this.rig.body.setDepth(DEPTH.GROUND_ENEMIES);
      this.rig.shadow?.setVisible(false);
      this.rig.turret?.setVisible(true).setDepth(DEPTH.GROUND_ENEMIES + 1);
    } else {
      // Bonus Supply Transport Plane
      this.isGround = false;
      this.heavyArmor = false;
      this.maxHp = Math.round(45 * effectiveHpMult);
      this.hitRadius = 30;
      this.starDrop = 10;
      this.vy = 105;
      this.fireTimer = 999; // Peaceful cargo plane
      this.rig.setTexture(TEXTURES.ENEMY_SUPPLY);
      this.rig.body.setDepth(DEPTH.AIR_ENEMIES);
      this.rig.shadow?.setVisible(true);
      this.rig.turret?.setVisible(false);
    }

    if (isElite) {
      this.maxHp = Math.round(this.maxHp * eliteHpMult);
      this.hitRadius = Math.round(this.hitRadius * 1.35);
      this.starDrop *= eliteHpMult >= 5 ? 5 : 3;
      this.vy *= 0.78;
    }

    this.hp = this.maxHp;
    this.rig.body.clearTint();
    this.rig.turret?.clearTint();
    this.rig.body.setAlpha(1);
    this.rig.body.setVisible(true);
    this.rig.setStateLabel(this.state);
    this.rig.setPosition(this.x, this.y);
  }

  public takeDamage(damage: number, armorPiercing: boolean): { killed: boolean; wasHeavyRicochet: boolean; ignored: boolean } {
    if (!this.active || this.invulnerable) {
      return { killed: false, wasHeavyRicochet: false, ignored: true };
    }

    const ricochet = this.heavyArmor && !armorPiercing;
    const finalDamage = ricochet ? damage * 0.5 : damage;
    this.hp -= finalDamage;
    this.rig.triggerHitFlash(40, ricochet);

    if (this.hp <= 0) {
      this.deactivate();
      return { killed: true, wasHeavyRicochet: ricochet, ignored: false };
    }
    return { killed: false, wasHeavyRicochet: ricochet, ignored: false };
  }

  public update(dtSec: number, playerX: number, playerY: number, hooks: EnemyUpdateHooks): void {
    if (!this.active) return;
    this.age += dtSec;

    const prevX = this.x;

    if (this.archetype === 'fokker') {
      this.y += this.vy * dtSec;
      if (this.flightPattern === 'straight') {
        this.x = this.baseX;
      } else if (this.flightPattern === 'sweep_r') {
        this.x += 92 * dtSec;
      } else if (this.flightPattern === 'sweep_l') {
        this.x -= 92 * dtSec;
      } else if (this.flightPattern === 'converge') {
        const toCenter = this.baseX < GAME_WIDTH / 2 ? 1 : -1;
        this.x = this.baseX + toCenter * Math.sin(Math.min(Math.PI, this.age * 1.15)) * 120;
      } else if (this.flightPattern === 'snake_s') {
        // Wide ribbon S-curve where followers trace the leader's exact path via flightPhase
        this.x = this.baseX + Math.sin(this.age * 2.4 - this.flightPhase) * 145;
      } else {
        this.x = this.baseX + Math.sin(this.age * 2.8 + this.flightPhase) * 55;
      }
      this.fireTimer -= dtSec;
      if (this.fireTimer <= 0 && this.y > 40 && this.y < GAME_HEIGHT * 0.65) {
        this.fireTimer = 1.8;
        this.state = 'FIRING';
        const angle = Math.atan2(playerY - this.y, playerX - this.x);
        const speed = 235 * this.bulletSpeedMult;
        hooks.onFireBullet(this.x, this.y + 18, Math.cos(angle) * speed, Math.sin(angle) * speed, TEXTURES.BULLET_ENEMY, 6);
      } else if (this.fireTimer < 1.55) {
        this.state = 'IDLE_FLY';
      }
    } else if (this.archetype === 'supply') {
      this.y += this.vy * dtSec;
      this.x = this.baseX + Math.sin(this.age * 1.4) * 35;
    } else if (this.archetype === 'balloon') {
      this.y += this.vy * dtSec;
      this.x = this.baseX + Math.sin(this.age * 1.2) * 16;
    } else if (this.archetype === 'train_car') {
      this.y += this.vy * dtSec;
      if (this.rig.turret) {
        this.rig.turret.setRotation(Math.atan2(playerY - this.y, playerX - this.x));
      }
      this.fireTimer -= dtSec;
      if (this.fireTimer <= 0 && this.y > 45 && this.y < GAME_HEIGHT * 0.78) {
        this.fireTimer = 1.95;
        const ang = Math.atan2(playerY - this.y, playerX - this.x);
        const speed = 250 * this.bulletSpeedMult;
        hooks.onFireBullet(this.x, this.y, Math.cos(ang) * speed, Math.sin(ang) * speed, TEXTURES.BULLET_ENEMY, 6);
      }
    } else if (this.archetype === 'albatros') {
      this.y += (this.y < 190 ? this.vy : 18) * dtSec;
      this.x = this.baseX + Math.sin(this.age * 1.5) * 28;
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
          const speed = 470 * this.bulletSpeedMult;
          hooks.onFireBullet(this.x, this.y + 18, Math.cos(angle) * speed, Math.sin(angle) * speed, TEXTURES.BULLET_SNIPER, 5);
          this.state = 'IDLE_FLY';
          this.fireTimer = 2.4;
          this.telegraphProgress = 0;
        }
      }
    } else if (this.archetype === 'flak') {
      this.y += this.vy * dtSec;
      if (this.rig.turret) {
        this.rig.turret.setRotation(Math.atan2(playerY - this.y, playerX - this.x));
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
    } else if (this.archetype === 'destroyer') {
      this.y += this.vy * dtSec;
      if (this.rig.turret) {
        this.rig.turret.setRotation(Math.atan2(playerY - this.y, playerX - this.x));
      }
      this.fireTimer -= dtSec;
      if (this.fireTimer <= 0 && this.y > 50 && this.y < GAME_HEIGHT * 0.75) {
        this.fireTimer = 2.1;
        const baseAngle = Math.atan2(playerY - this.y, playerX - this.x);
        const speed = 220 * this.bulletSpeedMult;
        for (const offset of [-0.22, 0, 0.22]) {
          hooks.onFireBullet(
            this.x,
            this.y,
            Math.cos(baseAngle + offset) * speed,
            Math.sin(baseAngle + offset) * speed,
            TEXTURES.BULLET_ENEMY,
            6
          );
        }
      }
    } else if (this.archetype === 'uboot') {
      // Full 5-state U-Boot cycle: SUBMERGED -> PERISCOPE -> SURFACING -> SURFACED_COMBAT -> DIVING
      this.y += this.vy * dtSec;
      this.subCycleTimer -= dtSec;

      if (this.state === 'SUBMERGED') {
        this.invulnerable = true;
        this.rig.setTexture(TEXTURES.ENEMY_UBOOT_SUB);
        this.rig.body.setAlpha(0.55);
        if (this.subCycleTimer <= 0 && this.y > 60) {
          this.state = 'PERISCOPE';
          this.subCycleTimer = 0.9;
        }
      } else if (this.state === 'PERISCOPE') {
        this.invulnerable = true;
        this.rig.body.setAlpha(0.75);
        if (this.subCycleTimer <= 0) {
          this.state = 'SURFACING';
          this.subCycleTimer = 0.5;
        }
      } else if (this.state === 'SURFACING') {
        this.invulnerable = false;
        this.rig.setTexture(TEXTURES.ENEMY_UBOOT);
        this.rig.body.setAlpha(0.9);
        if (this.subCycleTimer <= 0) {
          this.state = 'SURFACED_COMBAT';
          this.subCycleTimer = 3.2;
          this.fireTimer = 0.4;
        }
      } else if (this.state === 'SURFACED_COMBAT') {
        this.invulnerable = false;
        this.rig.body.setAlpha(1.0);
        this.fireTimer -= dtSec;
        if (this.fireTimer <= 0) {
          this.fireTimer = 1.25;
          const angle = Math.atan2(playerY - this.y, playerX - this.x);
          const speed = 240 * this.bulletSpeedMult;
          hooks.onFireBullet(this.x, this.y, Math.cos(angle) * speed, Math.sin(angle) * speed, TEXTURES.BULLET_ENEMY, 6);
        }
        if (this.subCycleTimer <= 0) {
          this.state = 'DIVING';
          this.subCycleTimer = 0.6;
        }
      } else if (this.state === 'DIVING') {
        this.invulnerable = true;
        this.rig.body.setAlpha(0.6);
        if (this.subCycleTimer <= 0) {
          this.state = 'SUBMERGED';
          this.subCycleTimer = 2.0;
        }
      }
    }

    // Tiered damage smoke thresholds
    if (!this.invulnerable) {
      const hpRatio = this.hp / this.maxHp;
      if (hpRatio <= 0.6) {
        this.smokeTimer -= dtSec;
        if (this.smokeTimer <= 0) {
          this.smokeTimer = hpRatio <= 0.3 ? 0.08 : 0.16;
          const ex = this.rig.getWorldSocket(this.rig.sockets.exhausts[0]);
          hooks.onSpawnSmoke(ex.x, ex.y, hpRatio <= 0.3);
        }
      }
    }

    // Smooth procedural lateral banking for airborne enemies
    if (!this.isGround && this.archetype !== 'balloon' && dtSec > 0.0001) {
      const vx = (this.x - prevX) / dtSec;
      this.rig.setBankVisual(vx);
    } else {
      this.rig.setBankVisual(0);
    }

    this.rig.setStateLabel(this.state);
    this.rig.setPosition(this.x, this.y, 1.0);
    this.rig.update(dtSec * 1000);

    if (this.y > GAME_HEIGHT + 80 || this.x < -80 || this.x > GAME_WIDTH + 80) {
      this.deactivate();
    }
  }

  public deactivate(): void {
    this.active = false;
    this.invulnerable = false;
    this.state = 'IDLE_FLY';
    this.telegraphProgress = 0;
    this.rig.setBankVisual(0);
    this.rig.setVisible(false);
  }
}
