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
  onLaserCharge?: () => void;
  onLaserFire?: () => void;
}

export interface BossLaserBeam {
  offsetX: number;
  halfWidth: number;
}

/**
 * Multi-Part Destructible Boss Framework (Sky Force Reloaded style).
 * Phase 1: 5 independent destructible turrets/engines with cyclical barrages.
 * Phase 2: Once all 5 parts explode, the Boss hull core is exposed (HP = sum of all 5 parts)
 * and switches to a new attack mode featuring telegraphed vertical laser beams + flank volleys.
 */
export class Boss {
  public readonly hull: Phaser.GameObjects.Image;
  public readonly parts: BossPart[] = [];
  public active = false;
  public x = GAME_WIDTH / 2;
  public y = -180;
  public name = 'BOSS';

  // Phase 2 (Exposed Hull Core + Vertical Laser)
  public hullExposed = false;
  public hullHp = 0;
  public hullMaxHp = 0;
  public readonly hullHitRadius = 105;
  public laserState: 'IDLE' | 'CHARGING' | 'FIRING' = 'IDLE';
  public laserProgress = 0;
  public laserBeams: BossLaserBeam[] = [];

  private phaseAge = 0;
  private bulletSpeedMult = 1.0;
  private hullFlashTimer = 0;
  private hullSmokeTimer = 0;
  private hullFireTimer = 1.2;
  private hullFireCycle = 0;
  private laserTimer = 1.8;
  private laserCycle = 0;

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

    this.hullExposed = false;
    this.hullFlashTimer = 0;
    this.hullSmokeTimer = 0;
    this.hullFireTimer = 1.1;
    this.hullFireCycle = 0;
    this.laserState = 'IDLE';
    this.laserTimer = 1.6;
    this.laserProgress = 0;
    this.laserCycle = 0;
    this.laserBeams = [];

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
    let totalPartHp = 0;
    this.parts.forEach((p, idx) => {
      p.maxHp = Math.round(baseHps[idx] * hpMult);
      totalPartHp += p.maxHp;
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

    // Phase 2 exposed hull HP matches total HP of all 5 turrets combined
    this.hullMaxHp = totalPartHp;
    this.hullHp = totalPartHp;
  }

  public getHpRatio(): number {
    if (this.hullExposed) {
      return this.hullMaxHp > 0 ? Math.max(0, this.hullHp) / this.hullMaxHp : 0;
    }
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
  ): { partDestroyed: boolean; phase2Started: boolean; bossDefeated: boolean; ricochet: boolean } {
    if (!this.active || this.hullExposed || part.destroyed) {
      return { partDestroyed: false, phase2Started: false, bossDefeated: false, ricochet: false };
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
        // Transition to Phase 2: Hide wrecked Phase 1 turrets & expose Hull Core + Vertical Laser!
        this.hullExposed = true;
        this.hullHp = this.hullMaxHp;
        this.laserState = 'IDLE';
        this.laserTimer = 1.25;
        this.laserProgress = 0;
        this.laserBeams = [];
        this.hullFireTimer = 1.0;
        for (const pt of this.parts) {
          pt.sprite.setVisible(false);
        }
        return { partDestroyed: true, phase2Started: true, bossDefeated: false, ricochet };
      }
      return { partDestroyed: true, phase2Started: false, bossDefeated: false, ricochet };
    }

    return { partDestroyed: false, phase2Started: false, bossDefeated: false, ricochet };
  }

  public damageHull(damage: number): { bossDefeated: boolean } {
    if (!this.active || !this.hullExposed) {
      return { bossDefeated: false };
    }
    this.hullHp -= damage;
    this.hullFlashTimer = 0.045;
    this.hull.setTintFill(0xffffff);

    if (this.hullHp <= 0) {
      this.hullHp = 0;
      this.deactivate();
      return { bossDefeated: true };
    }
    return { bossDefeated: false };
  }

  public update(dtSec: number, playerX: number, playerY: number, hooks: BossUpdateHooks): void {
    if (!this.active) return;
    this.phaseAge += dtSec;

    if (this.hullFlashTimer > 0) {
      this.hullFlashTimer -= dtSec;
      if (this.hullFlashTimer <= 0) {
        if (this.hullExposed) {
          // Subtle crimson overheat glow on exposed core hull
          this.hull.setTint(0xffd6cc);
        } else {
          this.hull.clearTint();
        }
      }
    }

    let aliveParts = 0;
    for (const pt of this.parts) {
      if (!pt.destroyed) aliveParts++;
    }
    const enraged = this.hullExposed ? this.hullHp < this.hullMaxHp * 0.5 : this.getHpRatio() < 0.5 || aliveParts <= 2;
    const cdMult = enraged ? 0.78 : 1.0;

    // Descend to boss arena position, then sway with heavy dreadnought inertia
    const targetY = this.hullExposed ? 200 : 215;
    if (this.y < targetY) {
      this.y = Math.min(targetY, this.y + 105 * dtSec);
    } else if (this.hullExposed && (this.laserState === 'CHARGING' || this.laserState === 'FIRING')) {
      // Hold steady while charging/firing vertical laser so player can read & dodge the corridor
      this.y = Phaser.Math.Linear(this.y, targetY, Math.min(1, dtSec * 4));
    } else {
      const swayFreq = enraged ? 0.85 : 0.62;
      const swayAmp = this.hullExposed ? 64 : 44;
      this.x = GAME_WIDTH / 2 + Math.sin(this.phaseAge * swayFreq) * swayAmp;
      this.y = targetY + Math.sin(this.phaseAge * 1.15) * 14;
    }
    this.hull.setPosition(this.x, this.y);

    // Sync active/wrecked Phase 1 parts (hidden once Phase 2 begins)
    for (const p of this.parts) {
      if (this.hullExposed) break;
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
        p.smokeTimer -= dtSec;
        if (p.smokeTimer <= 0) {
          p.smokeTimer = 0.16;
          hooks.onSpawnSmoke(wx, wy, true);
        }
        continue;
      }

      if (p.hp <= p.maxHp * 0.5) {
        p.smokeTimer -= dtSec;
        if (p.smokeTimer <= 0) {
          p.smokeTimer = 0.22;
          hooks.onSpawnSmoke(wx, wy, false);
        }
      }

      if (this.y < targetY - 24 || this.hullExposed) continue;

      // Phase 1 multi-shot burst queue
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
            p.fireTimer = 2.35 * cdMult;
            const sweep = Math.sin(this.phaseAge * 1.4) * 0.22;
            const base = Math.PI / 2 + sweep;
            const speed = 215 * this.bulletSpeedMult;
            const offsets = enraged ? [-0.54, -0.36, -0.18, 0, 0.18, 0.36, 0.54] : [-0.42, -0.21, 0, 0.21, 0.42];
            for (const off of offsets) {
              hooks.onFireBullet(wx, wy + 22, Math.cos(base + off) * speed, Math.sin(base + off) * speed, TEXTURES.BULLET_ENEMY, 6);
            }
          } else {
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
            p.fireTimer = 2.1 * cdMult;
            p.burstLeft = enraged ? 4 : 3;
            p.burstGap = 0;
          } else {
            p.fireTimer = 1.95 * cdMult;
            const ang = Math.atan2(playerY - wy, playerX - wx);
            const speed = 265 * this.bulletSpeedMult;
            for (const off of [-0.22, 0, 0.22]) {
              hooks.onFireBullet(wx, wy + 18, Math.cos(ang + off) * speed, Math.sin(ang + off) * speed, TEXTURES.BULLET_SNIPER, 5);
            }
          }
        } else {
          const coreMode = mode % 3;
          if (coreMode === 0) {
            p.fireTimer = 2.8 * cdMult;
            const count = enraged ? 18 : 14;
            const spin = this.phaseAge * 0.75;
            for (let i = 0; i < count; i++) {
              const ang = spin + (Math.PI * 2 * i) / count;
              const speed = (i % 2 === 0 ? 230 : 168) * this.bulletSpeedMult;
              hooks.onFireBullet(wx, wy, Math.cos(ang) * speed, Math.sin(ang) * speed, TEXTURES.BULLET_ENEMY, 6);
            }
          } else if (coreMode === 1) {
            p.fireTimer = 3.1 * cdMult;
            p.burstLeft = enraged ? 6 : 4;
            p.burstGap = 0;
            p.burstAngle = this.phaseAge * 0.9;
          } else {
            p.fireTimer = 2.5 * cdMult;
            const aimAng = Math.atan2(playerY - wy, playerX - wx);
            const salvoCount = enraged ? 7 : 5;
            for (let i = 0; i < salvoCount; i++) {
              const t = i / (salvoCount - 1) - 0.5;
              const ang = aimAng + t * 0.62;
              const speed = (240 - Math.abs(t) * 55) * this.bulletSpeedMult;
              hooks.onFireBullet(wx, wy + 18, Math.cos(ang) * speed, Math.sin(ang) * speed, TEXTURES.BULLET_SNIPER, 6);
            }
          }
        }
      }
    }

    // Phase 2: Exposed Hull Core — Telegraphed Vertical Laser + Flank Barrages
    if (this.hullExposed) {
      if (this.hullHp < this.hullMaxHp * 0.65) {
        this.hullSmokeTimer -= dtSec;
        if (this.hullSmokeTimer <= 0) {
          this.hullSmokeTimer = 0.14;
          hooks.onSpawnSmoke(this.x + (Math.random() - 0.5) * 140, this.y + (Math.random() - 0.5) * 50, true);
        }
      }

      // Vertical Laser State Machine: IDLE -> CHARGING (1.25s telegraph) -> FIRING (1.15s beam)
      this.laserTimer -= dtSec;
      if (this.laserState === 'IDLE') {
        this.laserProgress = 0;
        if (this.laserTimer <= 0) {
          this.laserState = 'CHARGING';
          this.laserTimer = 1.25;
          const twinMode = this.laserCycle % 2 === 1;
          this.laserCycle++;
          this.laserBeams = twinMode
            ? [
                { offsetX: -116, halfWidth: 24 },
                { offsetX: 116, halfWidth: 24 },
              ]
            : [{ offsetX: 0, halfWidth: 34 }];
          hooks.onLaserCharge?.();
        }
      } else if (this.laserState === 'CHARGING') {
        this.laserProgress = Phaser.Math.Clamp(1 - this.laserTimer / 1.25, 0, 1);
        if (this.laserTimer <= 0) {
          this.laserState = 'FIRING';
          this.laserTimer = 1.15;
          this.laserProgress = 1;
          hooks.onLaserFire?.();
        }
      } else if (this.laserState === 'FIRING') {
        this.laserProgress = 1;
        if (this.laserTimer <= 0) {
          this.laserState = 'IDLE';
          this.laserTimer = enraged ? 2.0 : 2.6;
          this.laserProgress = 0;
          this.laserBeams = [];
        }
      }

      // Accompanying Phase 2 hull barrages (alternating wide fan & aimed flank snipers)
      this.hullFireTimer -= dtSec;
      if (this.hullFireTimer <= 0 && this.laserState !== 'FIRING') {
        const mode = this.hullFireCycle++;
        if (mode % 2 === 0) {
          this.hullFireTimer = 1.75 * cdMult;
          const speed = 225 * this.bulletSpeedMult;
          const count = enraged ? 9 : 7;
          for (let i = 0; i < count; i++) {
            const t = i / (count - 1) - 0.5;
            const ang = Math.PI / 2 + t * 1.15;
            hooks.onFireBullet(this.x, this.y + 36, Math.cos(ang) * speed, Math.sin(ang) * speed, TEXTURES.BULLET_ENEMY, 6);
          }
        } else {
          this.hullFireTimer = 1.55 * cdMult;
          const speed = 295 * this.bulletSpeedMult;
          for (const sx of [-124, 124]) {
            const wx = this.x + sx;
            const wy = this.y + 34;
            const ang = Math.atan2(playerY - wy, playerX - wx);
            for (const off of [-0.14, 0.14]) {
              hooks.onFireBullet(wx, wy, Math.cos(ang + off) * speed, Math.sin(ang + off) * speed, TEXTURES.BULLET_SNIPER, 5);
            }
          }
        }
      }
    }
  }

  public deactivate(): void {
    this.active = false;
    this.hullExposed = false;
    this.laserState = 'IDLE';
    this.laserBeams = [];
    this.hull.setVisible(false);
    for (const p of this.parts) {
      p.sprite.setVisible(false);
    }
  }
}
