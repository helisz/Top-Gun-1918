import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, tuning } from '../config/constants';
import { audioManager } from '../core/AudioManager';
import { InputController } from '../core/InputController';
import { PoolManager } from '../core/PoolManager';
import { devMenu } from '../debug/DevMenu';
import { EnemyArchetype } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { TEXTURES } from '../visuals/TextureFactory';

export class GameScene extends Phaser.Scene {
  private worldCam!: Phaser.Cameras.Scene2D.Camera;
  private actionCam!: Phaser.Cameras.Scene2D.Camera;

  private terrain!: Phaser.GameObjects.TileSprite;
  private clouds: Phaser.GameObjects.Image[] = [];

  private inputCtrl!: InputController;
  private pools!: PoolManager;
  private player!: Player;

  private telegraphGfx!: Phaser.GameObjects.Graphics;
  private debugGfx!: Phaser.GameObjects.Graphics;
  private debugLabels: Phaser.GameObjects.Text[] = [];

  private stars = 0;
  private combo = 0;
  private paused = false;
  private hitstopTimer = 0;

  private waveTimer = 1.0;
  private waveIndex = 0;
  private nextFormationId = 1;
  private formationRemaining = new Map<number, number>();

  private readonly terrainScrollSpeed = 62;
  private visibilityHandler!: () => void;

  constructor() {
    super('GameScene');
  }

  public create(): void {
    // 1. Dual-Camera Isolation Skeleton (Phase 5 HD-2D Tilt-Shift will attach to worldCam only)
    this.worldCam = this.cameras.main;
    this.worldCam.setBackgroundColor('#2b2b20');
    this.actionCam = this.cameras.add(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // 2. World Layer objects (Terrain + Low Clouds)
    this.terrain = this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, TEXTURES.TERRAIN_TILE)
      .setDepth(DEPTH.GROUND_TERRAIN);
    this.actionCam.ignore(this.terrain);

    this.clouds = [];
    for (let i = 0; i < 4; i++) {
      const c = this.add
        .image(Math.random() * GAME_WIDTH, (GAME_HEIGHT / 4) * i, TEXTURES.CLOUD)
        .setDepth(DEPTH.LOW_CLOUDS)
        .setScale(1.4 + Math.random() * 0.9);
      this.clouds.push(c);
      this.actionCam.ignore(c);
    }

    // 3. Pre-allocated Zero-GC Object Pools & Player
    this.pools = new PoolManager(this);
    this.player = new Player(this);

    // Assign camera isolation once at creation (zero runtime cost)
    this.worldCam.ignore(this.player.rig.body);
    if (this.player.rig.propeller) this.worldCam.ignore(this.player.rig.propeller);
    this.worldCam.ignore(this.player.shieldRing);
    if (this.player.rig.shadow) this.actionCam.ignore(this.player.rig.shadow);

    for (const b of this.pools.playerBullets) this.worldCam.ignore(b.sprite);
    for (const b of this.pools.enemyBullets) this.worldCam.ignore(b.sprite);
    for (const s of this.pools.stars) this.worldCam.ignore(s.sprite);
    for (const e of this.pools.enemies) {
      this.worldCam.ignore(e.rig.body);
      if (e.rig.turret) this.worldCam.ignore(e.rig.turret);
      if (e.rig.shadow) this.actionCam.ignore(e.rig.shadow);
    }
    this.worldCam.ignore(this.pools.getVfxSprites());
    this.actionCam.ignore(this.pools.getCraterSprites());

    // 4. Graphics layers for enemy telegraphs & DevMenu hitbox/rig overlays
    this.telegraphGfx = this.add.graphics().setDepth(DEPTH.TELEGRAPHS);
    this.worldCam.ignore(this.telegraphGfx);

    this.debugGfx = this.add.graphics().setDepth(DEPTH.DEBUG_OVERLAY);
    this.worldCam.ignore(this.debugGfx);

    this.debugLabels = [];
    for (let i = 0; i < 20; i++) {
      const lbl = this.add
        .text(-100, -100, '', {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#00ff88',
          backgroundColor: 'rgba(0,0,0,0.65)',
        })
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.DEBUG_OVERLAY + 1)
        .setVisible(false);
      this.worldCam.ignore(lbl);
      this.debugLabels.push(lbl);
    }

    // 5. Touch & Slow-Mo Input Controller
    this.inputCtrl = new InputController(this, {
      onTwoFingerSkill: () => this.triggerMegaBomb(),
      onSlowMoChange: (isSlowMo) => {
        if (!this.paused && this.player.alive) {
          this.game.events.emit('hud:slowmo', isSlowMo);
        }
      },
    });

    // 6. Bind HUD & DevMenu actions
    this.game.events.on('game:useBomb', this.triggerMegaBomb, this);
    this.game.events.on('game:useShield', this.triggerShield, this);
    this.game.events.on('game:togglePause', this.togglePause, this);
    this.game.events.on('game:retry', this.restartSortie, this);
    this.game.events.on('game:quitToMenu', this.quitToMenu, this);

    devMenu.bindActions({
      clearScreen: () => this.pools.clearAllHostiles(),
      spawnEnemy: (type) => this.spawnSingleTestEnemy(type),
      addStars: (amt) => {
        this.stars += amt;
        this.emitHud();
      },
      fullHeal: () => {
        this.player.hp = this.player.maxHp;
        this.emitHud();
      },
    });

    // 7. Auto-pause when switching tabs / locking phone screen
    this.visibilityHandler = () => {
      if (document.hidden && !this.paused && this.player.alive) {
        this.setPaused(true);
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
    window.addEventListener('blur', this.visibilityHandler);

    this.restartSortie();

    this.events.once('shutdown', () => {
      this.inputCtrl.destroy();
      devMenu.bindActions(null);
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      window.removeEventListener('blur', this.visibilityHandler);
      this.game.events.off('game:useBomb', this.triggerMegaBomb, this);
      this.game.events.off('game:useShield', this.triggerShield, this);
      this.game.events.off('game:togglePause', this.togglePause, this);
      this.game.events.off('game:retry', this.restartSortie, this);
      this.game.events.off('game:quitToMenu', this.quitToMenu, this);
    });
  }

  private restartSortie(): void {
    this.pools.clearAll();
    this.player.reset();
    this.inputCtrl.resetTouch();
    this.stars = 0;
    this.combo = 0;
    this.waveTimer = 0.8;
    this.waveIndex = 0;
    this.formationRemaining.clear();
    this.hitstopTimer = 0;
    this.setPaused(false);
    this.emitHud();
  }

  private quitToMenu(): void {
    this.setPaused(false);
    audioManager.setSlowMoFilter(false);
    this.scene.stop('HudScene');
    this.scene.start('MenuScene');
  }

  private togglePause(): void {
    if (!this.player.alive) return;
    this.setPaused(!this.paused);
  }

  private setPaused(paused: boolean): void {
    this.paused = paused;
    this.inputCtrl.resetTouch();
    audioManager.setMuted(paused);
    this.game.events.emit('hud:pause', paused);
  }

  private triggerShield(): void {
    if (this.paused || !this.player.alive) return;
    if (this.player.activateShield()) {
      this.emitHud();
    }
  }

  private triggerMegaBomb(): void {
    if (this.paused || !this.player.alive) return;
    if (!this.player.consumeBomb()) return;

    this.actionCam.shake(260, 0.016);
    this.worldCam.shake(260, 0.016);
    this.hitstopTimer = 0.045;

    // Clear all enemy bullets + deal massive damage to all active enemies
    for (const b of this.pools.enemyBullets) {
      if (b.active) {
        this.pools.spawnSpark(b.x, b.y, false);
        b.deactivate();
      }
    }
    for (const e of this.pools.enemies) {
      if (!e.active) continue;
      const res = e.takeDamage(160, true);
      if (res.killed) {
        this.handleEnemyKilled(e.x, e.y, e.isGround, e.starDrop, e.formationId);
      }
    }
    this.emitHud();
  }

  private spawnSingleTestEnemy(type: EnemyArchetype): void {
    const x = 90 + Math.random() * (GAME_WIDTH - 180);
    if (type === 'fokker') {
      const fid = this.nextFormationId++;
      this.formationRemaining.set(fid, 5);
      for (let i = 0; i < 5; i++) {
        this.pools.spawnEnemy('fokker', Phaser.Math.Clamp(x + (i - 2) * 52, 60, GAME_WIDTH - 60), -30 - i * 44, fid);
      }
    } else {
      this.pools.spawnEnemy(type, x, -40, 0);
    }
  }

  private updateWaves(dtSec: number): void {
    this.waveTimer -= dtSec;
    if (this.waveTimer > 0) return;

    const pattern = this.waveIndex % 3;
    this.waveIndex++;

    if (pattern === 0) {
      // 5-plane Fokker Dr.I formation
      const fid = this.nextFormationId++;
      this.formationRemaining.set(fid, 5);
      const center = 120 + Math.random() * (GAME_WIDTH - 240);
      for (let i = 0; i < 5; i++) {
        this.pools.spawnEnemy('fokker', center + (i - 2) * 42, -30 - i * 48, fid);
      }
      this.waveTimer = 4.2;
    } else if (pattern === 1) {
      // Albatros D.Va Sniper pair + Ground Flak 88mm
      this.pools.spawnEnemy('albatros', 130, -40);
      this.pools.spawnEnemy('albatros', GAME_WIDTH - 130, -90);
      this.pools.spawnEnemy('flak', GAME_WIDTH / 2 + (Math.random() - 0.5) * 160, -45);
      this.waveTimer = 5.2;
    } else {
      // Mixed ground Flak + Fokker flankers
      this.pools.spawnEnemy('flak', 110, -40);
      this.pools.spawnEnemy('flak', GAME_WIDTH - 110, -120);
      const fid = this.nextFormationId++;
      this.formationRemaining.set(fid, 4);
      for (let i = 0; i < 4; i++) {
        this.pools.spawnEnemy('fokker', GAME_WIDTH / 2 + (i - 1.5) * 56, -40 - i * 42, fid);
      }
      this.waveTimer = 4.8;
    }
  }

  private handleEnemyKilled(x: number, y: number, isGround: boolean, starDrop: number, formationId: number): void {
    this.pools.spawnExplosion(x, y, isGround);
    audioManager.playExplosion(isGround);

    if (isGround) {
      this.pools.spawnCrater(x, y);
      // 30ms hitstop + micro-shake for heavy/ground destruction
      this.hitstopTimer = 0.03;
      this.actionCam.shake(150, 0.008);
      this.worldCam.shake(150, 0.008);
    }

    for (let i = 0; i < starDrop; i++) {
      this.pools.spawnStar(x, y, 1);
    }

    // Track formation clear combo
    if (formationId > 0) {
      const left = (this.formationRemaining.get(formationId) ?? 1) - 1;
      if (left <= 0) {
        this.formationRemaining.delete(formationId);
        this.combo++;
        for (let i = 0; i < 5; i++) {
          this.pools.spawnStar(x, y, 2);
        }
        this.game.events.emit('hud:banner', `FORMATION CLEAR! +5 ★`);
      } else {
        this.formationRemaining.set(formationId, left);
      }
    }
    this.emitHud();
  }

  private emitHud(): void {
    this.game.events.emit('hud:update', {
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      stars: this.stars,
      bombs: this.player.bombs,
      shields: this.player.shieldCharges,
      shieldActive: this.player.shieldTimer > 0,
      combo: this.combo,
    });
  }

  public update(_time: number, rawDeltaMs: number): void {
    const rawDtSec = Math.min(rawDeltaMs / 1000, 0.05);

    // Update Perf HUD even when paused
    const timeScale = this.paused ? 0 : this.inputCtrl.updateTimeScale(rawDtSec);
    devMenu.updatePerf(this.game.loop.actualFps, rawDeltaMs, this.pools.getStats(), timeScale);

    if (this.paused) return;

    // Micro hitstop freeze frame
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDtSec;
      return;
    }

    const dtSec = rawDtSec * timeScale;

    // 1. Scroll World Layers (Terrain + Parallax Low Clouds)
    this.terrain.tilePositionY -= this.terrainScrollSpeed * dtSec;
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.y += this.terrainScrollSpeed * 1.35 * dtSec;
      if (c.y > GAME_HEIGHT + 90) {
        c.y = -90;
        c.x = Math.random() * GAME_WIDTH;
      }
    }

    // 2. Player Movement & Auto-Fire (movement uses rawDtSec for snappy 1:1 drag even in slow-mo!)
    if (this.player.alive) {
      const move = this.inputCtrl.consumeMovement(rawDtSec, this.player.x, this.player.y);
      this.player.update(
        dtSec,
        rawDtSec,
        move.x,
        move.y,
        move.vx,
        this.inputCtrl.isFiring(),
        (bx, by, bvx, bvy, dmg, ap) => this.pools.spawnPlayerBullet(bx, by, bvx, bvy, dmg, ap),
        (sx, sy, dark) => this.pools.spawnSmoke(sx, sy, dark)
      );
      this.updateWaves(dtSec);
    }

    // 3. Update Bullets
    for (let i = 0; i < this.pools.playerBullets.length; i++) {
      this.pools.playerBullets[i].update(dtSec);
    }
    for (let i = 0; i < this.pools.enemyBullets.length; i++) {
      this.pools.enemyBullets[i].update(dtSec);
    }

    // 4. Update Enemies & Render Telegraphs (Sniper Laser + Flak AOE Circle)
    this.telegraphGfx.clear();
    for (let i = 0; i < this.pools.enemies.length; i++) {
      const e = this.pools.enemies[i];
      if (!e.active) continue;

      e.update(dtSec, this.player.x, this.player.y, {
        onFireBullet: (bx, by, bvx, bvy, tex, r) => this.pools.spawnEnemyBullet(bx, by, bvx, bvy, tex, r),
        onSpawnSmoke: (sx, sy, dark) => this.pools.spawnSmoke(sx, sy, dark),
        onFlakDetonate: (fx, fy, fr) => {
          this.pools.spawnExplosion(fx, fy, true);
          audioManager.playExplosion(false);
          if (this.player.alive) {
            const dx = this.player.x - fx;
            const dy = this.player.y - fy;
            if (dx * dx + dy * dy <= (fr + this.player.coreRadius) * (fr + this.player.coreRadius)) {
              this.damagePlayer(28);
            }
          }
        },
      });

      // Draw active telegraph indicators
      if (e.active && (e.state === 'TELEGRAPH_AIM' || e.state === 'LOCKED')) {
        if (e.archetype === 'albatros') {
          const isLocked = e.state === 'LOCKED';
          this.telegraphGfx.lineStyle(isLocked ? 3 : 1.5, isLocked ? 0xff1e78 : 0xff4d6d, isLocked ? 0.95 : 0.65);
          this.telegraphGfx.beginPath();
          this.telegraphGfx.moveTo(e.x, e.y + 18);
          this.telegraphGfx.lineTo(e.targetX, e.targetY);
          this.telegraphGfx.strokePath();
        } else if (e.archetype === 'flak') {
          const outerR = e.flakRadius;
          const innerR = outerR * (1 - e.telegraphProgress);
          this.telegraphGfx.lineStyle(2, 0xff4d4d, 0.8);
          this.telegraphGfx.strokeCircle(e.targetX, e.targetY, outerR);
          this.telegraphGfx.fillStyle(0xff3b2f, 0.14 + e.telegraphProgress * 0.18);
          this.telegraphGfx.fillCircle(e.targetX, e.targetY, outerR);
          this.telegraphGfx.lineStyle(2, 0xffe169, 0.9);
          this.telegraphGfx.strokeCircle(e.targetX, e.targetY, Math.max(4, innerR));
        }
      }
    }

    // 5. Collisions: Player Bullets vs Enemies
    for (let i = 0; i < this.pools.playerBullets.length; i++) {
      const b = this.pools.playerBullets[i];
      if (!b.active) continue;

      for (let j = 0; j < this.pools.enemies.length; j++) {
        const e = this.pools.enemies[j];
        if (!e.active) continue;

        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const r = b.radius + e.hitRadius;
        if (dx * dx + dy * dy <= r * r) {
          const res = e.takeDamage(b.damage, b.armorPiercing);
          this.pools.spawnSpark(b.x, b.y, res.wasHeavyRicochet);
          audioManager.playHit(res.wasHeavyRicochet);
          b.deactivate();

          if (res.killed) {
            this.handleEnemyKilled(e.x, e.y, e.isGround, e.starDrop, e.formationId);
          }
          break;
        }
      }
    }

    // 6. Collisions: Enemy Bullets & Air Enemies vs Player 10x10 Core Hitbox
    if (this.player.alive) {
      for (let i = 0; i < this.pools.enemyBullets.length; i++) {
        const b = this.pools.enemyBullets[i];
        if (!b.active) continue;
        const dx = b.x - this.player.x;
        const dy = b.y - this.player.y;
        const r = b.radius + this.player.coreRadius;
        if (dx * dx + dy * dy <= r * r) {
          b.deactivate();
          this.damagePlayer(22);
        }
      }

      for (let i = 0; i < this.pools.enemies.length; i++) {
        const e = this.pools.enemies[i];
        if (!e.active || e.isGround) continue;
        const dx = e.x - this.player.x;
        const dy = e.y - this.player.y;
        const r = e.hitRadius * 0.7 + this.player.coreRadius;
        if (dx * dx + dy * dy <= r * r) {
          this.damagePlayer(30);
        }
      }
    }

    // 7. Update Magnetic Star Pickups
    let starsGained = 0;
    for (let i = 0; i < this.pools.stars.length; i++) {
      const s = this.pools.stars[i];
      if (!s.active) continue;
      if (s.update(dtSec, this.player.x, this.player.y, this.player.magnetRadius)) {
        starsGained += s.value;
        audioManager.playStarPickup();
      }
    }
    if (starsGained > 0) {
      this.stars += starsGained;
      this.emitHud();
    }

    // 8. Update Pooled VFX & Craters
    this.pools.updateVfxAndCraters(dtSec, this.terrainScrollSpeed);

    // 9. DevMenu Hitbox & Rig State Overlay
    this.renderDebugOverlays();
  }

  private damagePlayer(amount: number): void {
    const hurt = this.player.takeDamage(amount);
    if (hurt) {
      this.combo = 0;
      this.actionCam.shake(180, 0.012);
      this.worldCam.shake(180, 0.012);
      if (!this.player.alive) {
        this.pools.spawnExplosion(this.player.x, this.player.y, true);
        audioManager.setSlowMoFilter(false);
        this.game.events.emit('hud:gameover', { stars: this.stars });
      }
    }
    this.emitHud();
  }

  private renderDebugOverlays(): void {
    this.debugGfx.clear();
    let labelIdx = 0;

    if (tuning.showHitboxes) {
      if (this.player.alive) {
        // Green 10x10 core hitbox
        this.debugGfx.lineStyle(2, 0x00ff88, 1);
        this.debugGfx.strokeRect(
          this.player.x - this.player.coreRadius,
          this.player.y - this.player.coreRadius,
          this.player.coreRadius * 2,
          this.player.coreRadius * 2
        );
        // Yellow magnet radius
        this.debugGfx.lineStyle(1, 0xffd166, 0.55);
        this.debugGfx.strokeCircle(this.player.x, this.player.y, this.player.magnetRadius);
      }

      // Red enemy hitboxes
      this.debugGfx.lineStyle(1.5, 0xff4d4d, 0.85);
      for (let i = 0; i < this.pools.enemies.length; i++) {
        const e = this.pools.enemies[i];
        if (e.active) {
          this.debugGfx.strokeCircle(e.x, e.y, e.hitRadius);
        }
      }
    }

    if (tuning.showRigDebug) {
      if (this.player.alive) {
        this.debugGfx.fillStyle(0x00e5ff, 1);
        for (const m of this.player.rig.sockets.muzzles) {
          const p = this.player.rig.getWorldSocket(m);
          this.debugGfx.fillCircle(p.x, p.y, 2.5);
        }
        const lbl = this.debugLabels[labelIdx++];
        if (lbl) {
          lbl.setPosition(this.player.x, this.player.y - 34).setText(this.player.rig.getStateLabel()).setVisible(true);
        }
      }

      for (let i = 0; i < this.pools.enemies.length && labelIdx < this.debugLabels.length; i++) {
        const e = this.pools.enemies[i];
        if (!e.active) continue;
        const lbl = this.debugLabels[labelIdx++];
        lbl
          .setPosition(e.x, e.y - 26)
          .setText(`${e.archetype.toUpperCase()} [${e.rig.getStateLabel()}] ${Math.ceil(e.hp)}`)
          .setVisible(true);
      }
    }

    for (let i = labelIdx; i < this.debugLabels.length; i++) {
      this.debugLabels[i].setVisible(false);
    }
  }
}
