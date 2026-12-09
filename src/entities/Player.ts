import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, tuning } from '../config/constants';
import { audioManager } from '../core/AudioManager';
import { EntityVisualRig } from '../visuals/EntityVisualRig';
import { TEXTURES } from '../visuals/TextureFactory';

export type PlayerBankState =
  | 'BANK_LEFT_MAX'
  | 'BANK_LEFT'
  | 'LEVEL'
  | 'BANK_RIGHT'
  | 'BANK_RIGHT_MAX';

export class Player {
  public readonly rig: EntityVisualRig;
  public readonly shieldRing: Phaser.GameObjects.Arc;

  public x: number;
  public y: number;
  public vx = 0;

  /** Forgiving 10x10 core hitbox radius = 5px */
  public readonly coreRadius = 5;
  public magnetRadius = 115;

  public hp = 100;
  public maxHp = 100;
  public bombs = 2;
  public shieldCharges = 2;
  public shieldTimer = 0;
  public invulnTimer = 0;
  public alive = true;

  private fireCooldown = 0;
  private smokeTimer = 0;
  private bankSmoothVx = 0;

  constructor(scene: Phaser.Scene) {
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
      normalMapKey: 'player_camel_n', // Reserved for Phase 5 HD-2D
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
  }

  public reset(): void {
    this.x = GAME_WIDTH / 2;
    this.y = GAME_HEIGHT * 0.78;
    this.vx = 0;
    this.hp = this.maxHp;
    this.bombs = 2;
    this.shieldCharges = 2;
    this.shieldTimer = 0;
    this.invulnTimer = 1.0;
    this.alive = true;
    this.fireCooldown = 0;
    this.rig.setVisible(true);
    this.rig.setAlpha(1);
    this.rig.setPosition(this.x, this.y);
    this.shieldRing.setVisible(false);
  }

  public activateShield(): boolean {
    if (!this.alive || this.shieldTimer > 0 || this.shieldCharges <= 0) return false;
    this.shieldCharges--;
    this.shieldTimer = 4.5;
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
    onSpawnSmoke: (x: number, y: number, dark: boolean) => void
  ): void {
    if (!this.alive) return;

    this.x = nextX;
    this.y = nextY;
    this.vx = vx;

    // 5-state banking keyframe selection with slight smoothing
    this.bankSmoothVx = Phaser.Math.Linear(this.bankSmoothVx, vx, Math.min(1, rawDtSec * 16));
    let bankState: PlayerBankState = 'LEVEL';
    let tex: string = TEXTURES.PLAYER_LEVEL;
    if (this.bankSmoothVx < -340) {
      bankState = 'BANK_LEFT_MAX';
      tex = TEXTURES.PLAYER_BANK_L2;
    } else if (this.bankSmoothVx < -90) {
      bankState = 'BANK_LEFT';
      tex = TEXTURES.PLAYER_BANK_L1;
    } else if (this.bankSmoothVx > 340) {
      bankState = 'BANK_RIGHT_MAX';
      tex = TEXTURES.PLAYER_BANK_R2;
    } else if (this.bankSmoothVx > 90) {
      bankState = 'BANK_RIGHT';
      tex = TEXTURES.PLAYER_BANK_R1;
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

    // Auto-fire main Vickers MG
    this.fireCooldown -= dtSec;
    if (firing && this.fireCooldown <= 0) {
      this.fireCooldown = tuning.maxWeapon ? 0.085 : 0.115;
      const m0 = this.rig.getWorldSocket(this.rig.sockets.muzzles[0]);
      const m1 = this.rig.getWorldSocket(this.rig.sockets.muzzles[1]);
      onSpawnBullet(m0.x, m0.y, 0, -820, 12, tuning.maxWeapon);
      onSpawnBullet(m1.x, m1.y, 0, -820, 12, tuning.maxWeapon);

      if (tuning.maxWeapon) {
        const w0 = this.rig.getWorldSocket(this.rig.sockets.muzzles[2]);
        const w1 = this.rig.getWorldSocket(this.rig.sockets.muzzles[3]);
        onSpawnBullet(w0.x, w0.y, -135, -790, 10, true);
        onSpawnBullet(w1.x, w1.y, 135, -790, 10, true);
        onSpawnBullet(this.x, this.y - 25, 0, -860, 14, true);
      }

      audioManager.playGun();
    }
  }
}
