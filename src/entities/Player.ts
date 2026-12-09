import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, tuning } from '../config/constants';
import { audioManager } from '../core/AudioManager';
import { EntityVisualRig } from '../visuals/EntityVisualRig';
import { getTextureBaseScale, TEXTURES } from '../visuals/TextureFactory';

export type PlayerBankState =
  | 'BANK_LEFT_MAX'
  | 'BANK_LEFT'
  | 'LEVEL'
  | 'BANK_RIGHT'
  | 'BANK_RIGHT_MAX';

export class Player {
  public readonly rig: EntityVisualRig;
  public readonly shieldRing: Phaser.GameObjects.Arc;
  public readonly wingmanLeft: Phaser.GameObjects.Image;
  public readonly wingmanRight: Phaser.GameObjects.Image;

  public x: number;
  public y: number;
  public vx = 0;

  /** Forgiving 10x10 core hitbox radius = 5px (4px with Baron Camo Ace Card) */
  public coreRadius = 5;
  public magnetRadius = 115;

  public hp = 100;
  public maxHp = 100;
  public bombs = 2;
  public shieldCharges = 2;
  public shieldTimer = 0;
  public invulnTimer = 0;
  public overdriveTimer = 0;
  public wingmanTimer = 0;
  public alive = true;

  private mainCannonLevel = 1;
  private wingGunsLevel = 0;
  private fireRateMult = 1.0;
  public shieldDuration = 4.5;
  private hasRearGunner = false;
  private forceArmorPiercing = false;
  private rearGunCooldown = 0;
  private wingmanFireCd = 0;

  private fireCooldown = 0;
  private smokeTimer = 0;
  private bankSmoothVx = 0;
  private readonly sceneRef: Phaser.Scene;
  private bankTextures: { l2: string; l1: string; level: string; r1: string; r2: string } = {
    l2: TEXTURES.PLAYER_BANK_L2,
    l1: TEXTURES.PLAYER_BANK_L1,
    level: TEXTURES.PLAYER_LEVEL,
    r1: TEXTURES.PLAYER_BANK_R1,
    r2: TEXTURES.PLAYER_BANK_R2,
  };

  constructor(scene: Phaser.Scene) {
    this.sceneRef = scene;
    this.x = GAME_WIDTH / 2;
    this.y = GAME_HEIGHT * 0.78;

    this.rig = new EntityVisualRig(scene, {
      x: this.x,
      y: this.y,
      bodyTexture: TEXTURES.PLAYER_LEVEL,
      bodyDepth: DEPTH.PLAYER,
      shadowTexture: TEXTURES.SHADOW_PLANE,
      shadowDepth: DEPTH.AIR_SHADOWS,
      shadowOffset: { x: 24, y: 34 },
      propellerTexture: TEXTURES.PROPELLER,
      propellerOffset: { x: 0, y: -23 },
      normalMapKey: 'player_camel_n',
      sockets: {
        muzzles: [
          { x: -7, y: -22 },
          { x: 7, y: -22 },
          { x: -20, y: -6 },
          { x: 20, y: -6 },
        ],
        exhausts: [{ x: 0, y: 18 }],
        light: { x: 0, y: -12 },
      },
    });

    this.shieldRing = scene.add
      .arc(this.x, this.y, 34, 0, 360, false, 0x4cc9f0, 0.18)
      .setStrokeStyle(2.5, 0x90e0ef, 0.9)
      .setDepth(DEPTH.PLAYER + 2)
      .setVisible(false);

    const wingBase = getTextureBaseScale(scene, TEXTURES.PLAYER_LEVEL);
    this.wingmanLeft = scene.add
      .image(this.x - 54, this.y + 24, TEXTURES.PLAYER_LEVEL)
      .setScale(0.62 * wingBase)
      .setTint(0xb7e4c7)
      .setDepth(DEPTH.PLAYER - 1)
      .setVisible(false);
    this.wingmanRight = scene.add
      .image(this.x + 54, this.y + 24, TEXTURES.PLAYER_LEVEL)
      .setScale(0.62 * wingBase)
      .setTint(0xb7e4c7)
      .setDepth(DEPTH.PLAYER - 1)
      .setVisible(false);
  }

  public applyLoadout(
    upgrades: {
      mainCannon: number;
      wingGuns: number;
      hullArmor: number;
      starMagnet: number;
      megaBomb: number;
      shield: number;
    },
    plane: { id?: string; hpBonus: number; fireRateMult: number; hasRearGunner: boolean },
    equippedCards: string[] = []
  ): void {
    this.mainCannonLevel = upgrades.mainCannon;
    this.wingGunsLevel = upgrades.wingGuns;
    this.maxHp = Math.max(60, 100 + (upgrades.hullArmor - 1) * 20 + plane.hpBonus);
    this.magnetRadius = 110 + (upgrades.starMagnet - 1) * 28;
    this.bombs = 1 + upgrades.megaBomb;
    this.shieldCharges = 1 + upgrades.shield;
    this.shieldDuration = 4.0 + upgrades.shield * 0.8;
    this.fireRateMult = plane.fireRateMult;
    this.hasRearGunner = plane.hasRearGunner;
    this.coreRadius = equippedCards.includes('baron_camo') ? 4 : 5;
    this.forceArmorPiercing = equippedCards.includes('piercing_rounds');

    const pick = (key: string, fallback: string) => (this.sceneRef.textures.exists(key) ? key : fallback);
    if (plane.id === 'spad') {
      this.bankTextures = {
        l2: pick(TEXTURES.SPAD_BANK_L2, TEXTURES.PLAYER_BANK_L2),
        l1: pick(TEXTURES.SPAD_BANK_L1, TEXTURES.PLAYER_BANK_L1),
        level: pick(TEXTURES.SPAD_LEVEL, TEXTURES.PLAYER_LEVEL),
        r1: pick(TEXTURES.SPAD_BANK_R1, TEXTURES.PLAYER_BANK_R1),
        r2: pick(TEXTURES.SPAD_BANK_R2, TEXTURES.PLAYER_BANK_R2),
      };
    } else if (plane.id === 'bristol') {
      this.bankTextures = {
        l2: pick(TEXTURES.BRISTOL_BANK_L2, TEXTURES.PLAYER_BANK_L2),
        l1: pick(TEXTURES.BRISTOL_BANK_L1, TEXTURES.PLAYER_BANK_L1),
        level: pick(TEXTURES.BRISTOL_LEVEL, TEXTURES.PLAYER_LEVEL),
        r1: pick(TEXTURES.BRISTOL_BANK_R1, TEXTURES.PLAYER_BANK_R1),
        r2: pick(TEXTURES.BRISTOL_BANK_R2, TEXTURES.PLAYER_BANK_R2),
      };
    } else {
      this.bankTextures = {
        l2: TEXTURES.PLAYER_BANK_L2,
        l1: TEXTURES.PLAYER_BANK_L1,
        level: TEXTURES.PLAYER_LEVEL,
        r1: TEXTURES.PLAYER_BANK_R1,
        r2: TEXTURES.PLAYER_BANK_R2,
      };
    }
    this.rig.setTexture(this.bankTextures.level);
    const wingBase = getTextureBaseScale(this.sceneRef, this.bankTextures.level);
    this.wingmanLeft.setTexture(this.bankTextures.level).setScale(0.62 * wingBase);
    this.wingmanRight.setTexture(this.bankTextures.level).setScale(0.62 * wingBase);
  }

  public reset(hpRatio = 1.0): void {
    this.x = GAME_WIDTH / 2;
    this.y = GAME_HEIGHT * 0.78;
    this.vx = 0;
    this.hp = Math.max(1, Math.round(this.maxHp * hpRatio));
    this.shieldTimer = 0;
    this.overdriveTimer = 0;
    this.wingmanTimer = 0;
    this.invulnTimer = 1.0;
    this.alive = true;
    this.fireCooldown = 0;
    this.wingmanFireCd = 0;
    this.rig.setVisible(true);
    this.rig.setAlpha(1);
    this.rig.setPosition(this.x, this.y);
    this.shieldRing.setVisible(false);
    this.wingmanLeft.setVisible(false);
    this.wingmanRight.setVisible(false);
  }

  public heal(amount: number): void {
    if (!this.alive) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  public grantOverdrive(seconds = 6.0): void {
    this.overdriveTimer = Math.max(this.overdriveTimer, seconds);
    audioManager.playSkill();
  }

  public grantWingmen(seconds = 10.0): void {
    this.wingmanTimer = Math.max(this.wingmanTimer, seconds);
    audioManager.playSkill();
  }

  public activateShield(free = false): boolean {
    if (!this.alive) return false;
    if (!free) {
      if (this.shieldTimer > 0 || this.shieldCharges <= 0) return false;
      this.shieldCharges--;
    }
    this.shieldTimer = this.shieldDuration;
    audioManager.playSkill();
    return true;
  }

  public consumeBomb(): boolean {
    if (!this.alive || this.bombs <= 0) return false;
    this.bombs--;
    audioManager.playExplosion(true);
    return true;
  }

  /** Returns true if player actually took damage */
  public takeDamage(amount: number): boolean {
    if (!this.alive || tuning.godMode || this.invulnTimer > 0) return false;

    if (this.shieldTimer > 0) {
      // Shield absorbs hit
      this.shieldTimer = 0;
      this.invulnTimer = 0.8;
      this.shieldRing.setVisible(false);
      audioManager.playHit(true);
      return false;
    }

    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.85;
    this.rig.triggerHitFlash(80, false);
    audioManager.playPlayerHurt();

    if (this.hp <= 0) {
      this.alive = false;
      this.rig.setStateLabel('EXPLODING');
      this.rig.setVisible(false);
      this.shieldRing.setVisible(false);
      this.wingmanLeft.setVisible(false);
      this.wingmanRight.setVisible(false);
      audioManager.playExplosion(true);
    }
    return true;
  }

  public update(
    dtSec: number,
    rawDtSec: number,
    nextX: number,
    nextY: number,
    vx: number,
    firing: boolean,
    onSpawnBullet: (x: number, y: number, vx: number, vy: number, dmg: number, ap: boolean) => void,
    onSpawnSmoke: (x: number, y: number, dark: boolean) => void,
    findNearestTarget?: (x: number, y: number, maxRange: number) => { x: number; y: number } | null
  ): void {
    if (!this.alive) return;

    this.x = nextX;
    this.y = nextY;
    this.vx = vx;

    // 5-state banking keyframe selection with slight smoothing
    this.bankSmoothVx = Phaser.Math.Linear(this.bankSmoothVx, vx, Math.min(1, rawDtSec * 16));
    let bankState: PlayerBankState = 'LEVEL';
    let tex: string = this.bankTextures.level;
    if (this.bankSmoothVx < -340) {
      bankState = 'BANK_LEFT_MAX';
      tex = this.bankTextures.l2;
    } else if (this.bankSmoothVx < -90) {
      bankState = 'BANK_LEFT';
      tex = this.bankTextures.l1;
    } else if (this.bankSmoothVx > 340) {
      bankState = 'BANK_RIGHT_MAX';
      tex = this.bankTextures.r2;
    } else if (this.bankSmoothVx > 90) {
      bankState = 'BANK_RIGHT';
      tex = this.bankTextures.r1;
    }

    this.rig.setTexture(tex);
    this.rig.setStateLabel(this.hp <= this.maxHp * 0.3 ? 'DAMAGED_SMOKE' : bankState);
    this.rig.setPosition(this.x, this.y, 1.0);
    this.rig.update(dtSec * 1000);

    // Invulnerability blink
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dtSec);
      const blink = Math.floor(this.invulnTimer * 20) % 2 === 0;
      this.rig.setAlpha(blink ? 0.5 : 1.0);
    } else {
      this.rig.setAlpha(1.0);
    }

    // Active shield visual
    if (this.shieldTimer > 0) {
      this.shieldTimer = Math.max(0, this.shieldTimer - dtSec);
      this.shieldRing.setVisible(true).setPosition(this.x, this.y);
      const pulse = 0.94 + Math.sin(performance.now() * 0.015) * 0.06;
      this.shieldRing.setScale(pulse);
    } else {
      this.shieldRing.setVisible(false);
    }

    // Low-HP black oil smoke trail (<30% HP)
    if (this.hp <= this.maxHp * 0.3) {
      this.smokeTimer -= dtSec;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.07;
        const exhaust = this.rig.getWorldSocket(this.rig.sockets.exhausts[0]);
        onSpawnSmoke(exhaust.x, exhaust.y, true);
      }
    }

    // Auto-fire main Vickers MG + Wing Guns + Overdrive + Bristol Rear Gunner
    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dtSec);
    }

    this.fireCooldown -= dtSec;
    if (firing && this.fireCooldown <= 0) {
      const isMax = tuning.maxWeapon || this.overdriveTimer > 0;
      const lvl = isMax ? 10 : this.mainCannonLevel;
      const baseCd = Math.max(0.072, (0.125 - (lvl - 1) * 0.005) / this.fireRateMult);
      this.fireCooldown = this.overdriveTimer > 0 ? baseCd * 0.72 : baseCd;

      const dmg = 11 + (lvl - 1) * 2;
      const ap = lvl >= 9 || isMax || this.forceArmorPiercing;

      const m0 = this.rig.getWorldSocket(this.rig.sockets.muzzles[0]);
      const m1 = this.rig.getWorldSocket(this.rig.sockets.muzzles[1]);

      if (lvl < 3) {
        // Lv 1-2: crisp twin/center Vickers
        onSpawnBullet(m0.x, m0.y, 0, -820, dmg, ap);
        onSpawnBullet(m1.x, m1.y, 0, -820, dmg, ap);
      } else if (lvl < 6) {
        // Lv 3-5: triple forward burst
        onSpawnBullet(m0.x, m0.y, -28, -820, dmg, ap);
        onSpawnBullet(this.x, this.y - 25, 0, -850, dmg + 2, ap);
        onSpawnBullet(m1.x, m1.y, 28, -820, dmg, ap);
      } else {
        // Lv 6-10: dense 3-way fan + armor piercing at Lv9+
        onSpawnBullet(m0.x, m0.y, -55, -810, dmg, ap);
        onSpawnBullet(this.x, this.y - 25, 0, -860, dmg + 3, ap);
        onSpawnBullet(m1.x, m1.y, 55, -810, dmg, ap);
      }

      if (this.wingGunsLevel > 0 || isMax) {
        const wDmg = 8 + this.wingGunsLevel * 1.5;
        const w0 = this.rig.getWorldSocket(this.rig.sockets.muzzles[2]);
        const w1 = this.rig.getWorldSocket(this.rig.sockets.muzzles[3]);
        onSpawnBullet(w0.x, w0.y, -150, -780, wDmg, ap);
        onSpawnBullet(w1.x, w1.y, 150, -780, wDmg, ap);
      }

      audioManager.playGun();
    }

    if (this.hasRearGunner && findNearestTarget) {
      this.rearGunCooldown -= dtSec;
      if (this.rearGunCooldown <= 0) {
        const target = findNearestTarget(this.x, this.y, 360);
        if (target) {
          this.rearGunCooldown = 0.42;
          const baseAng = Math.atan2(target.y - this.y, target.x - this.x);
          const spd = 640;
          onSpawnBullet(this.x, this.y + 4, Math.cos(baseAng - 0.05) * spd, Math.sin(baseAng - 0.05) * spd, 12, this.forceArmorPiercing);
          onSpawnBullet(this.x, this.y + 4, Math.cos(baseAng + 0.05) * spd, Math.sin(baseAng + 0.05) * spd, 12, this.forceArmorPiercing);
        }
      }
    }

    // Allied Wingman Support (twin flanking biplanes firing synchronized rounds)
    if (this.wingmanTimer > 0) {
      this.wingmanTimer = Math.max(0, this.wingmanTimer - dtSec);
      const bob = Math.sin(performance.now() * 0.006) * 4;
      const lx = Phaser.Math.Clamp(this.x - 54, 18, GAME_WIDTH - 18);
      const rx = Phaser.Math.Clamp(this.x + 54, 18, GAME_WIDTH - 18);
      const wy = this.y + 22 + bob;
      const fade = this.wingmanTimer < 2.0 ? (Math.floor(this.wingmanTimer * 10) % 2 === 0 ? 0.45 : 0.95) : 0.95;
      this.wingmanLeft.setVisible(true).setPosition(lx, wy).setAlpha(fade);
      this.wingmanRight.setVisible(true).setPosition(rx, wy).setAlpha(fade);

      this.wingmanFireCd -= dtSec;
      if (firing && this.wingmanFireCd <= 0) {
        this.wingmanFireCd = 0.22;
        onSpawnBullet(lx, wy - 14, 0, -820, 10, this.forceArmorPiercing);
        onSpawnBullet(rx, wy - 14, 0, -820, 10, this.forceArmorPiercing);
      }
    } else {
      this.wingmanLeft.setVisible(false);
      this.wingmanRight.setVisible(false);
    }
  }
}
