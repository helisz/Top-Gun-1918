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
  cycleIdx: number;
  burstLeft: number;
  burstGap: number;
  burstAngle: number;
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
  public y = -180;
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

    // 2x colossal WWI Boss proportions & 5x base HP
    const partDefs: Array<{
      id: string;
      ox: number;
      oy: number;
      pattern: BossPart['pattern'];
      hp: number;
      hitRadius: number;
    }> = [
      { id: 'L-ENGINE', ox: -168, oy: 10, pattern: 'fan', hp: 1100, hitRadius: 42 },
      { id: 'R-ENGINE', ox: 168, oy: 10, pattern: 'fan', hp: 1100, hitRadius: 42 },
      { id: 'L-TURRET', ox: -82, oy: 48, pattern: 'aimed', hp: 900, hitRadius: 38 },
      { id: 'R-TURRET', ox: 82, oy: 48, pattern: 'aimed', hp: 900, hitRadius: 38 },
      { id: 'CORE', ox: 0, oy: -8, pattern: 'ring', hp: 1600, hitRadius: 48 },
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
        hitRadius: def.hitRadius,
        destroyed: false,
        flashTimer: 0,
        fireTimer: 1.4,
        smokeTimer: 0,
        pattern: def.pattern,
        cycleIdx: 0,
        burstLeft: 0,
        burstGap: 0,
        burstAngle: Math.PI / 2,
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
    this.y = -180;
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

    // 5x Boss HP for genuine multi-phase tactical dismantling
    const baseHps = [1100, 1100, 900, 900, 1600];
    const partBaseScale = getTextureBaseScale(this.sceneRef, TEXTURES.BOSS_PART);
    this.parts.forEach((p, idx) => {
      p.maxHp = Math.round(baseHps[idx] * hpMult);
      p.hp = p.maxHp;
      p.destroyed = false;
      p.flashTimer = 0;
      p.fireTimer = 1.1 + idx * 0.35;
      p.smokeTimer = 0;
      p.cycleIdx = idx % 2;
      p.burstLeft = 0;
      p.burstGap = 0;
      p.burstAngle = Math.PI / 2;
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
      part.burstLeft = 0;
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

    let aliveParts = 0;
    for (const pt of this.parts) {
      if (!pt.destroyed) aliveParts++;
    }
    const enraged = this.getHpRatio() < 0.5 || aliveParts <= 2;
    const cdMult = enraged ? 0.78 : 1.0;

    // Descend to boss arena position, then sway with heavy dreadnought inertia
    const targetY = 215;
    if (this.y < targetY) {
      this.y = Math.min(targetY, this.y + 105 * dtSec);
    } else {
      const swayFreq = enraged ? 0.82 : 0.62;
      this.x = GAME_WIDTH / 2 + Math.sin(this.phaseAge * swayFreq) * 44;
      this.y = targetY + Math.sin(this.phaseAge * 1.15) * 14;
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

      // Active firing patterns only once boss has entered arena
      if (this.y < targetY - 24) continue;

      // Handle active multi-shot burst queue (rapid sniper bursts / counter-rotating spiral pulses)
      if (p.burstLeft > 0) {
        p.burstGap -= dtSec;
        if (p.burstGap <= 0) {
          p.burstLeft--;
          if (p.pattern === 'aimed') {
            p.burstGap = 0.14;
            const ang = Math.atan2(playerY - wy, playerX - wx);
            const speed = (295 + (2 - p.burstLeft) * 18) * this.bulletSpeedMult;
            hooks.onFireBullet(wx, wy + 18, Math.cos(ang) * speed, Math.sin(ang) * speed, TEXTURES.BULLET_SNIPER, 5);
          } else if (p.pattern === 'ring') {
            // Counter-rotating double spiral pulse
            p.burstGap = 0.16;
            const arms = enraged ? 6 : 4;
            const speed = 205 * this.bulletSpeedMult;
            const step = (5 - p.burstLeft) * 0.22;
            for (let i = 0; i < arms; i++) {
              const a1 = p.burstAngle + step + (Math.PI * 2 * i) / arms;
              const a2 = p.burstAngle - step + (Math.PI * 2 * i) / arms;
              hooks.onFireBullet(wx, wy, Math.cos(a1) * speed, Math.sin(a1) * speed, TEXTURES.BULLET_ENEMY, 6);
              hooks.onFireBullet(wx, wy, Math.cos(a2) * (speed * 0.86), Math.sin(a2) * (speed * 0.86), TEXTURES.BULLET_ENEMY, 5);
            }
          }
        }
      }

      p.fireTimer -= dtSec;
      if (p.fireTimer <= 0) {
        const mode = p.cycleIdx;
        p.cycleIdx++;

        if (p.pattern === 'fan') {
          if (mode % 2 === 0) {
            // Pattern A: Sweeping 7-way fan volley
            p.fireTimer = 2.35 * cdMult;
            const sweep = Math.sin(this.phaseAge * 1.4) * 0.22;
            const base = Math.PI / 2 + sweep;
            const speed = 215 * this.bulletSpeedMult;
            const offsets = enraged ? [-0.54, -0.36, -0.18, 0, 0.18, 0.36, 0.54] : [-0.42, -0.21, 0, 0.21, 0.42];
            for (const off of offsets) {
              hooks.onFireBullet(wx, wy + 22, Math.cos(base + off) * speed, Math.sin(base + off) * speed, TEXTURES.BULLET_ENEMY, 6);
            }
          } else {
            // Pattern B: Staggered-speed Flak Curtain (diagonal wall forcing lateral weave)
            p.fireTimer = 2.15 * cdMult;
            const dir = p.offsetX < 0 ? 1 : -1;
            const base = Math.PI / 2 - dir * 0.18;
            for (let i = 0; i < 5; i++) {
              const ang = base + dir * i * 0.11;
              const speed = (175 + i * 24) * this.bulletSpeedMult;
              hooks.onFireBullet(wx, wy + 20, Math.cos(ang) * speed, Math.sin(ang) * speed, TEXTURES.BULLET_ENEMY, 6);
            }
          }
        } else if (p.pattern === 'aimed') {
          if (mode % 2 === 0) {
            // Pattern A: Rapid 3-round aimed sniper burst
            p.fireTimer = 2.1 * cdMult;
            p.burstLeft = enraged ? 4 : 3;
            p.burstGap = 0;
          } else {
            // Pattern B: Cross-fire pincer 3-way aimed spread
            p.fireTimer = 1.95 * cdMult;
            const ang = Math.atan2(playerY - wy, playerX - wx);
            const speed = 265 * this.bulletSpeedMult;
            for (const off of [-0.22, 0, 0.22]) {
              hooks.onFireBullet(wx, wy + 18, Math.cos(ang + off) * speed, Math.sin(ang + off) * speed, TEXTURES.BULLET_SNIPER, 5);
            }
          }
        } else {
          // CORE: 3 cycling signature patterns
          const coreMode = mode % 3;
          if (coreMode === 0) {
            // Pattern A: Concentric Twin-Speed Flower Ring
            p.fireTimer = 2.8 * cdMult;
            const count = enraged ? 18 : 14;
            const spin = this.phaseAge * 0.75;
            for (let i = 0; i < count; i++) {
              const ang = spin + (Math.PI * 2 * i) / count;
              const speed = (i % 2 === 0 ? 230 : 168) * this.bulletSpeedMult;
              hooks.onFireBullet(wx, wy, Math.cos(ang) * speed, Math.sin(ang) * speed, TEXTURES.BULLET_ENEMY, 6);
            }
          } else if (coreMode === 1) {
            // Pattern B: Counter-Rotating Double Spiral (5 rapid pulses)
            p.fireTimer = 3.1 * cdMult;
            p.burstLeft = enraged ? 6 : 4;
            p.burstGap = 0;
            p.burstAngle = this.phaseAge * 0.9;
          } else {
            // Pattern C: Heavy Bombardment Salvo aimed at player's corridor
            p.fireTimer = 2.5 * cdMult;
            const aimAng = Math.atan2(playerY - wy, playerX - wx);
            const salvoCount = enraged ? 7 : 5;
            for (let i = 0; i < salvoCount; i++) {
              const t = (i / (salvoCount - 1)) - 0.5;
              const ang = aimAng + t * 0.62;
              const speed = (240 - Math.abs(t) * 55) * this.bulletSpeedMult;
              hooks.onFireBullet(wx, wy + 18, Math.cos(ang) * speed, Math.sin(ang) * speed, TEXTURES.BULLET_SNIPER, 6);
            }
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
