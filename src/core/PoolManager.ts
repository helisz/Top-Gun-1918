import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT } from '../config/constants';
import { Bullet } from '../entities/Bullet';
import { Enemy, EnemyArchetype, FlightPattern } from '../entities/Enemy';
import { PowerUpKind, PowerUpPickup } from '../entities/PowerUpPickup';
import { RescuePickup } from '../entities/RescuePickup';
import { StarPickup } from '../entities/StarPickup';
import { getTextureBaseScale, TEXTURES } from '../visuals/TextureFactory';

interface PooledVfx {
  sprite: Phaser.GameObjects.Image;
  active: boolean;
  vx: number;
  vy: number;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  startAlpha: number;
}

interface PooledCrater {
  sprite: Phaser.GameObjects.Image;
  active: boolean;
}

export interface PoolStats {
  playerBullets: number;
  enemyBullets: number;
  enemies: number;
  stars: number;
  vfx: number;
}

/**
 * Zero-GC fixed-capacity object pool manager.
 * Pre-allocates all bullets, enemies, stars, VFX particles, and ground craters in create().
 */
export class PoolManager {
  public readonly playerBullets: Bullet[] = [];
  public readonly enemyBullets: Bullet[] = [];
  public readonly enemies: Enemy[] = [];
  public readonly stars: StarPickup[] = [];
  public readonly rescues: RescuePickup[] = [];
  public readonly powerUps: PowerUpPickup[] = [];
  private readonly vfxPool: PooledVfx[] = [];
  private readonly craters: PooledCrater[] = [];
  private readonly sceneRef: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.sceneRef = scene;
    for (let i = 0; i < 120; i++) {
      this.playerBullets.push(new Bullet(scene, true));
    }
    for (let i = 0; i < 280; i++) {
      this.enemyBullets.push(new Bullet(scene, false));
    }
    for (let i = 0; i < 80; i++) {
      this.enemies.push(new Enemy(scene));
    }
    for (let i = 0; i < 90; i++) {
      this.stars.push(new StarPickup(scene));
    }
    for (let i = 0; i < 6; i++) {
      this.rescues.push(new RescuePickup(scene));
    }
    for (let i = 0; i < 6; i++) {
      this.powerUps.push(new PowerUpPickup(scene));
    }
    for (let i = 0; i < 160; i++) {
      const sprite = scene.add
        .image(-100, -100, TEXTURES.PARTICLE_SPARK)
        .setDepth(DEPTH.VFX_PARTICLES)
        .setVisible(false);
      this.vfxPool.push({
        sprite,
        active: false,
        vx: 0,
        vy: 0,
        age: 0,
        life: 0.3,
        startScale: 1,
        endScale: 0,
        startAlpha: 1,
      });
    }
    const craterScale = getTextureBaseScale(scene, TEXTURES.CRATER);
    for (let i = 0; i < 20; i++) {
      const sprite = scene.add
        .image(-100, -100, TEXTURES.CRATER)
        .setScale(craterScale)
        .setAlpha(0.78)
        .setDepth(DEPTH.GROUND_CRATERS)
        .setVisible(false);
      this.craters.push({ sprite, active: false });
    }
  }

  public spawnPlayerBullet(
    x: number,
    y: number,
    vx: number,
    vy: number,
    damage: number,
    armorPiercing = false
  ): void {
    for (let i = 0; i < this.playerBullets.length; i++) {
      const b = this.playerBullets[i];
      if (!b.active) {
        b.spawn(x, y, vx, vy, damage, TEXTURES.BULLET_PLAYER, 7, armorPiercing);
        return;
      }
    }
  }

  public spawnEnemyBullet(
    x: number,
    y: number,
    vx: number,
    vy: number,
    textureKey: string,
    radius = 6
  ): void {
    for (let i = 0; i < this.enemyBullets.length; i++) {
      const b = this.enemyBullets[i];
      if (!b.active) {
        b.spawn(x, y, vx, vy, 20, textureKey, radius, false);
        return;
      }
    }
  }

  public spawnEnemy(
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
  ): Enemy | null {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active) {
        e.spawn(archetype, x, y, formationId, hpMult, bulletSpeedMult, flightPattern, flightPhase, isElite, eliteHpMult);
        return e;
      }
    }
    return null;
  }

  public spawnRescue(x: number, y: number): boolean {
    for (let i = 0; i < this.rescues.length; i++) {
      if (!this.rescues[i].active) {
        this.rescues[i].spawn(x, y);
        return true;
      }
    }
    return false;
  }

  public spawnPowerUp(x: number, y: number, kind: PowerUpKind): void {
    for (let i = 0; i < this.powerUps.length; i++) {
      if (!this.powerUps[i].active) {
        this.powerUps[i].spawn(x, y, kind);
        return;
      }
    }
  }

  public spawnStar(x: number, y: number, value = 1): void {
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      if (!s.active) {
        s.spawn(x, y, value);
        return;
      }
    }
  }

  public spawnCrater(x: number, y: number): void {
    for (let i = 0; i < this.craters.length; i++) {
      const c = this.craters[i];
      if (!c.active) {
        c.active = true;
        c.sprite.setPosition(x, y).setRotation(Math.random() * Math.PI * 2).setVisible(true);
        return;
      }
    }
  }

  private acquireVfx(): PooledVfx | null {
    for (let i = 0; i < this.vfxPool.length; i++) {
      if (!this.vfxPool[i].active) return this.vfxPool[i];
    }
    return null;
  }

  public spawnSpark(x: number, y: number, ricochet: boolean): void {
    const count = ricochet ? 4 : 5;
    const sparkBase = getTextureBaseScale(this.sceneRef, TEXTURES.PARTICLE_SPARK);
    for (let n = 0; n < count; n++) {
      const p = this.acquireVfx();
      if (!p) return;
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 140;
      p.active = true;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.age = 0;
      p.life = 0.16 + Math.random() * 0.1;
      p.startScale = (ricochet ? 0.9 : 1.1) * sparkBase;
      p.endScale = 0.1 * sparkBase;
      p.startAlpha = 1;
      p.sprite
        .setTexture(TEXTURES.PARTICLE_SPARK)
        .setTint(ricochet ? 0xcfd8dc : 0xffb703)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setPosition(x, y)
        .setScale(p.startScale)
        .setAlpha(1)
        .setVisible(true);
    }
  }

  public spawnSmoke(x: number, y: number, dark: boolean, upward = false): void {
    const p = this.acquireVfx();
    if (!p) return;
    const smokeBase = getTextureBaseScale(this.sceneRef, TEXTURES.PARTICLE_SMOKE);
    p.active = true;
    p.vx = (Math.random() - 0.5) * 26;
    p.vy = upward ? -(52 + Math.random() * 44) : 45 + Math.random() * 35;
    p.age = 0;
    p.life = dark ? 0.58 : 0.44;
    p.startScale = 0.45 * smokeBase;
    p.endScale = 1.5 * smokeBase;
    p.startAlpha = dark ? 0.68 : 0.44;
    p.sprite
      .setTexture(TEXTURES.PARTICLE_SMOKE)
      .setTint(dark ? 0x1d1d1d : 0xd9d4c7)
      .setBlendMode(Phaser.BlendModes.NORMAL)
      .setPosition(x, y)
      .setScale(p.startScale)
      .setAlpha(p.startAlpha)
      .setVisible(true);
  }

  /** Spawns small armor/wood debris shards bursting upward when Boss Phase 2 hull is hit. */
  public spawnHullDebris(x: number, y: number): void {
    const colors = [0x4a4238, 0x2b2622, 0xc9a35e];
    const sparkBase = getTextureBaseScale(this.sceneRef, TEXTURES.PARTICLE_SPARK);
    for (let i = 0; i < 3; i++) {
      const p = this.acquireVfx();
      if (!p) return;
      p.active = true;
      p.vx = (Math.random() - 0.5) * 115;
      p.vy = -(115 + Math.random() * 135);
      p.age = 0;
      p.life = 0.3 + Math.random() * 0.16;
      p.startScale = (0.75 + Math.random() * 0.4) * sparkBase;
      p.endScale = 0.2 * sparkBase;
      p.startAlpha = 0.95;
      p.sprite
        .setTexture(TEXTURES.PARTICLE_SPARK)
        .setTint(colors[i % colors.length])
        .setBlendMode(Phaser.BlendModes.NORMAL)
        .setPosition(x + (Math.random() - 0.5) * 10, y + (Math.random() - 0.5) * 8)
        .setScale(p.startScale)
        .setAlpha(0.95)
        .setVisible(true);
    }
  }

  public spawnExplosion(x: number, y: number, large: boolean): void {
    // Additive glow core (cheap HD-2D flash substitute)
    const glowBase = getTextureBaseScale(this.sceneRef, TEXTURES.PARTICLE_GLOW);
    const smokeBase = getTextureBaseScale(this.sceneRef, TEXTURES.PARTICLE_SMOKE);
    const core = this.acquireVfx();
    if (core) {
      core.active = true;
      core.vx = 0;
      core.vy = 0;
      core.age = 0;
      core.life = large ? 0.34 : 0.22;
      core.startScale = (large ? 1.1 : 0.6) * glowBase;
      core.endScale = (large ? 3.2 : 1.9) * glowBase;
      core.startAlpha = 0.95;
      core.sprite
        .setTexture(TEXTURES.PARTICLE_GLOW)
        .setTint(0xff9f1c)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setPosition(x, y)
        .setScale(core.startScale)
        .setAlpha(0.95)
        .setVisible(true);
    }

    // Smoke puffs + sparks
    const puffs = large ? 8 : 4;
    for (let i = 0; i < puffs; i++) {
      const p = this.acquireVfx();
      if (!p) break;
      const angle = (Math.PI * 2 * i) / puffs + Math.random() * 0.4;
      const speed = (large ? 60 : 35) + Math.random() * 65;
      p.active = true;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.age = 0;
      p.life = large ? 0.52 : 0.36;
      p.startScale = (large ? 0.9 : 0.55) * smokeBase;
      p.endScale = (large ? 2.1 : 1.3) * smokeBase;
      p.startAlpha = 0.8;
      p.sprite
        .setTexture(TEXTURES.PARTICLE_SMOKE)
        .setTint(i % 2 === 0 ? 0xff6b35 : 0x2b2826)
        .setBlendMode(Phaser.BlendModes.NORMAL)
        .setPosition(x, y)
        .setScale(p.startScale)
        .setAlpha(0.8)
        .setVisible(true);
    }

    this.spawnSpark(x, y, false);
  }

  public updateVfxAndCraters(dtSec: number, terrainScrollSpeed: number): void {
    for (let i = 0; i < this.vfxPool.length; i++) {
      const p = this.vfxPool[i];
      if (!p.active) continue;
      p.age += dtSec;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.setVisible(false);
        continue;
      }
      const t = p.age / p.life;
      p.sprite.x += p.vx * dtSec;
      p.sprite.y += p.vy * dtSec;
      p.sprite.setScale(Phaser.Math.Linear(p.startScale, p.endScale, t));
      p.sprite.setAlpha(p.startAlpha * (1 - t));
    }

    for (let i = 0; i < this.craters.length; i++) {
      const c = this.craters[i];
      if (!c.active) continue;
      c.sprite.y += terrainScrollSpeed * dtSec;
      if (c.sprite.y > GAME_HEIGHT + 60) {
        c.active = false;
        c.sprite.setVisible(false);
      }
    }
  }

  public clearAllHostiles(): void {
    for (const b of this.enemyBullets) b.deactivate();
    for (const e of this.enemies) {
      if (e.active) {
        this.spawnExplosion(e.x, e.y, e.isGround);
        e.deactivate();
      }
    }
  }

  public clearAll(): void {
    for (const b of this.playerBullets) b.deactivate();
    for (const b of this.enemyBullets) b.deactivate();
    for (const e of this.enemies) e.deactivate();
    for (const s of this.stars) s.deactivate();
    for (const r of this.rescues) r.deactivate();
    for (const p of this.powerUps) p.deactivate();
    for (const p of this.vfxPool) {
      p.active = false;
      p.sprite.setVisible(false);
    }
    for (const c of this.craters) {
      c.active = false;
      c.sprite.setVisible(false);
    }
  }

  public getStats(): PoolStats {
    let pb = 0;
    let eb = 0;
    let en = 0;
    let st = 0;
    let vf = 0;
    for (let i = 0; i < this.playerBullets.length; i++) if (this.playerBullets[i].active) pb++;
    for (let i = 0; i < this.enemyBullets.length; i++) if (this.enemyBullets[i].active) eb++;
    for (let i = 0; i < this.enemies.length; i++) if (this.enemies[i].active) en++;
    for (let i = 0; i < this.stars.length; i++) if (this.stars[i].active) st++;
    for (let i = 0; i < this.vfxPool.length; i++) if (this.vfxPool[i].active) vf++;
    return { playerBullets: pb, enemyBullets: eb, enemies: en, stars: st, vfx: vf };
  }

  public getVfxSprites(): Phaser.GameObjects.Image[] {
    return this.vfxPool.map((v) => v.sprite);
  }

  public getCraterSprites(): Phaser.GameObjects.Image[] {
    return this.craters.map((c) => c.sprite);
  }
}
