import Phaser from 'phaser';
import { DEPTH, GAME_WIDTH } from '../config/constants';
import { getTextureBaseScale, TEXTURES } from '../visuals/TextureFactory';

export interface BossPart {
  id: string;
  offsetX: number;
  offsetY: number;
  sprite: Phaser.GameObjects.Image;
  hp: number;
  maxHp: number;
  hitRadius: number;
  destroyed: boolean;
  flashTimer: number;
  fireTimer: number;
  smokeTimer: number;
  pattern: 'fan' | 'aimed' | 'ring';
}

export interface BossUpdateHooks {
  onFireBullet: (x: number, y: number, vx: number, vy: number, tex: string, r: number) => void;
  onSpawnSmoke: (x: number, y: number, dark: boolean) => void;
}

/**
 * Multi-Part Destructible Boss Framework (Sky Force Reloaded style).
 * Each subsystem/turret has independent HP, hit flash, damage smoke, wreck sprite,
 * and permanently removes its bullet pattern when destroyed.
 */
export class Boss {
  public readonly hull: Phaser.GameObjects.Image;
  public readonly parts: BossPart[] = [];
  public active = false;
  public x = GAME_WIDTH / 2;
  public y = -120;
  public name = 'BOSS';

  private phaseAge = 0;
  private bulletSpeedMult = 1.0;

  private readonly sceneRef: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.sceneRef = scene;
    this.hull = scene.add
      .image(this.x, this.y, TEXTURES.BOSS_HULL)
      .setScale(getTextureBaseScale(scene, TEXTURES.BOSS_HULL))
      .setDepth(DEPTH.AIR_ENEMIES)
      .setVisible(false);

    const partDefs: Array<{ id: string; ox: number; oy: number; pattern: BossPart['pattern']; hp: number }> = [
      { id: 'L-ENGINE', ox: -92, oy: 4, pattern: 'fan', hp: 220 },
      { id: 'R-ENGINE', ox: 92, oy: 4, pattern: 'fan', hp: 220 },
      { id: 'L-TURRET', ox: -44, oy: 24, pattern: 'aimed', hp: 180 },
      { id: 'R-TURRET', ox: 44, oy: 24, pattern: 'aimed', hp: 180 },
      { id: 'CORE', ox: 0, oy: -4, pattern: 'ring', hp: 320 },
    ];

    const partBaseScale = getTextureBaseScale(scene, TEXTURES.BOSS_PART);
    for (const def of partDefs) {
      const sp = scene.add
        .image(this.x + def.ox, this.y + def.oy, TEXTURES.BOSS_PART)
        .setScale(partBaseScale)
        .setDepth(DEPTH.AIR_ENEMIES + 2)
        .setVisible(false);
      this.parts.push({
        id: def.id,
        offsetX: def.ox,
        offsetY: def.oy,
        sprite: sp,
        hp: def.hp,
        maxHp: def.hp,
        hitRadius: 24,
        destroyed: false,
        flashTimer: 0,
        fireTimer: 1.4,
        smokeTimer: 0,
        pattern: def.pattern,
      });
    }
  }

  public getActionSprites(): Phaser.GameObjects.Image[] {
    return [this.hull, ...this.parts.map((p) => p.sprite)];
  }

  public spawn(name: string, hpMult: number, bulletSpeedMult: number, tint = 0xffffff): void {
    this.active = true;
    this.name = name;
    this.x = GAME_WIDTH / 2;
    this.y = -110;
    this.phaseAge = 0;
    this.bulletSpeedMult = bulletSpeedMult;

    const hullBase = getTextureBaseScale(this.sceneRef, TEXTURES.BOSS_HULL);
    this.hull
      .setScale(hullBase)
      .setPosition(this.x, this.y)
      .setVisible(true);
    if (hullBase < 1) {
      this.hull.clearTint();
    } else {
      this.hull.setTint(tint);
    }

    const baseHps = [220, 220, 180, 180, 320];
    const partBaseScale = getTextureBaseScale(this.sceneRef, TEXTURES.BOSS_PART);
    this.parts.forEach((p, idx) => {
      p.maxHp = Math.round(baseHps[idx] * hpMult);
      p.hp = p.maxHp;
      p.destroyed = false;
      p.flashTimer = 0;
      p.fireTimer = 1.2 + idx * 0.35;
      p.smokeTimer = 0;
      p.sprite
        .setTexture(TEXTURES.BOSS_PART)
        .setScale(partBaseScale)
        .clearTint()
        .setPosition(this.x + p.offsetX, this.y + p.offsetY)
        .setVisible(true);
    });
  }

  public getHpRatio(): number {
    let cur = 0;
    let max = 0;
    for (const p of this.parts) {
      cur += Math.max(0, p.hp);
      max += p.maxHp;
    }
    return max > 0 ? cur / max : 0;
  }

  public getPartWorldPos(p: BossPart): { x: number; y: number } {
    return { x: this.x + p.offsetX, y: this.y + p.offsetY };
  }

  public damagePart(
    part: BossPart,
    damage: number,
    armorPiercing: boolean
  ): { partDestroyed: boolean; bossDefeated: boolean; ricochet: boolean } {
    if (!this.active || part.destroyed) {
      return { partDestroyed: false, bossDefeated: false, ricochet: false };
    }

    const ricochet = !armorPiercing && part.id === 'CORE';
    const finalDmg = ricochet ? damage * 0.65 : damage;
    part.hp -= finalDmg;
    part.flashTimer = 0.045;
    part.sprite.setTintFill(ricochet ? 0xb8c0c8 : 0xffffff);

    if (part.hp <= 0) {
      part.hp = 0;
      part.destroyed = true;
      part.sprite
        .clearTint()
        .setTexture(TEXTURES.BOSS_PART_WRECK)
        .setScale(getTextureBaseScale(this.sceneRef, TEXTURES.BOSS_PART_WRECK));

      const allDestroyed = this.parts.every((pt) => pt.destroyed);
      if (allDestroyed) {
        this.deactivate();
      }
      return { partDestroyed: true, bossDefeated: allDestroyed, ricochet };
    }

    return { partDestroyed: false, bossDefeated: false, ricochet };
  }

  public update(dtSec: number, playerX: number, playerY: number, hooks: BossUpdateHooks): void {
    if (!this.active) return;
    this.phaseAge += dtSec;

    // Descend to boss arena position, then sway horizontally
    const targetY = 175;
    if (this.y < targetY) {
      this.y = Math.min(targetY, this.y + 115 * dtSec);
    } else {
      this.x = GAME_WIDTH / 2 + Math.sin(this.phaseAge * 0.85) * 95;
    }
    this.hull.setPosition(this.x, this.y);

    for (const p of this.parts) {
      const wx = this.x + p.offsetX;
      const wy = this.y + p.offsetY;
      p.sprite.setPosition(wx, wy);

      if (p.flashTimer > 0) {
        p.flashTimer -= dtSec;
        if (p.flashTimer <= 0) {
          p.sprite.clearTint();
        }
      }

      if (p.destroyed) {
        // Destroyed part emits continuous dark wreck smoke
        p.smokeTimer -= dtSec;
        if (p.smokeTimer <= 0) {
          p.smokeTimer = 0.14;
          hooks.onSpawnSmoke(wx, wy, true);
        }
        continue;
      }

      // Damaged smoke
      if (p.hp <= p.maxHp * 0.5) {
        p.smokeTimer -= dtSec;
        if (p.smokeTimer <= 0) {
          p.smokeTimer = 0.22;
          hooks.onSpawnSmoke(wx, wy, false);
        }
      }

      // Active firing pattern only once boss has entered arena
      if (this.y < targetY - 10) continue;
      p.fireTimer -= dtSec;
      if (p.fireTimer <= 0) {
        if (p.pattern === 'fan') {
          p.fireTimer = 2.3;
          const base = Math.PI / 2;
          const speed = 215 * this.bulletSpeedMult;
          for (const off of [-0.36, -0.18, 0, 0.18, 0.36]) {
            hooks.onFireBullet(wx, wy + 16, Math.cos(base + off) * speed, Math.sin(base + off) * speed, TEXTURES.BULLET_ENEMY, 6);
          }
        } else if (p.pattern === 'aimed') {
          p.fireTimer = 1.85;
          const ang = Math.atan2(playerY - wy, playerX - wx);
          const speed = 280 * this.bulletSpeedMult;
          hooks.onFireBullet(wx, wy + 12, Math.cos(ang) * speed, Math.sin(ang) * speed, TEXTURES.BULLET_SNIPER, 5);
        } else {
          // Core ring burst
          p.fireTimer = 2.9;
          const count = 10;
          const speed = 185 * this.bulletSpeedMult;
          const spin = this.phaseAge * 0.7;
          for (let i = 0; i < count; i++) {
            const ang = spin + (Math.PI * 2 * i) / count;
            hooks.onFireBullet(wx, wy, Math.cos(ang) * speed, Math.sin(ang) * speed, TEXTURES.BULLET_ENEMY, 6);
          }
        }
      }
    }
  }

  public deactivate(): void {
    this.active = false;
    this.hull.setVisible(false);
    for (const p of this.parts) {
      p.sprite.setVisible(false);
    }
  }
}
