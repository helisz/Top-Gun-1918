import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, tuning } from '../config/constants';
import { createCrispText, setupLogicalCamera } from '../config/render';
import { audioManager } from '../core/AudioManager';
import { L } from '../core/i18n';
import { InputController } from '../core/InputController';
import { PoolManager } from '../core/PoolManager';
import { activeRun } from '../core/RunState';
import { saveManager } from '../core/SaveManager';
import {
  DIFFICULTY_MULT,
  getDiffLabel,
  getPhaseTitle,
  getStageBossName,
  getStageDef,
  getStageName,
  StageDef,
} from '../data/stages';
import { PLANE_DEFS } from '../data/upgrades';
import { devMenu, MiniGameKind } from '../debug/DevMenu';
import { Boss } from '../entities/Boss';
import { Enemy, EnemyArchetype, FlightPattern } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { enterSceneFade, transitionToScene } from '../ui/SceneTransition';
import { HD2D_POSTFX_KEY, Hd2dWorldPostFx } from '../visuals/Hd2dPostFx';
import { CLOUD_TEXTURE_KEYS, getTextureBaseScale, TEXTURES } from '../visuals/TextureFactory';

interface CombatCloud {
  sprite: Phaser.GameObjects.Image;
  speedMult: number;
  halfW: number;
  halfH: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

interface NukeBlast {
  phase: 'falling' | 'detonating';
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  age: number;
  fallDuration: number;
  blastDuration: number;
  radius: number;
  maxRadius: number;
  smokeAccum: number;
  hitEnemies: Set<Enemy>;
  hitBossParts: Set<string>;
  hitBossHull: boolean;
}

export class GameScene extends Phaser.Scene {
  private worldCam!: Phaser.Cameras.Scene2D.Camera;
  private actionCam!: Phaser.Cameras.Scene2D.Camera;

  private terrain!: Phaser.GameObjects.TileSprite;
  private clouds: CombatCloud[] = [];
  private searchlightGfx!: Phaser.GameObjects.Graphics;
  private ambientMotes: AmbientMote[] = [];

  private hd2dAttached = false;
  private hd2dPipeline: Hd2dWorldPostFx | null = null;
  private worldScrollUv = 0;
  private light2dAttached = false;
  private hd2dAutoDisabled = false;
  private lowFpsTimer = 0;

  private playerLight: Phaser.GameObjects.Light | null = null;
  private accentLight: Phaser.GameObjects.Light | null = null;
  private flashLights: Array<{ light: Phaser.GameObjects.Light; life: number; maxLife: number }> = [];

  private inputCtrl!: InputController;
  private pools!: PoolManager;
  private player!: Player;
  private boss!: Boss;

  private telegraphGfx!: Phaser.GameObjects.Graphics;
  private bombBlastGfx!: Phaser.GameObjects.Graphics;
  private nukeBlasts: NukeBlast[] = [];
  private debugGfx!: Phaser.GameObjects.Graphics;
  private debugLabels: Phaser.GameObjects.Text[] = [];
  private sosArrowText!: Phaser.GameObjects.Text;
  private rescueLabels: Phaser.GameObjects.Text[] = [];
  private hudSyncAccum = 0;

  private stageDef!: StageDef;
  private combo = 0;
  private paused = false;
  private merchantActive = false;
  private merchantUnlocked = false;
  private bossSummonTimer = 7.5;
  private eliteWaveIndices = new Set<number>();
  private supplyWaveIndices = new Set<number>();
  private phaseTransitioning = false;
  private hitstopTimer = 0;

  private wavesSpawned = 0;
  private totalWavesInPhase = 10;
  private waveTimer = 1.0;
  private rescueSpawnedInPhase = false;
  private nextFormationId = 1;
  private formationRemaining = new Map<number, number>();
  private sceneAge = 0;

  // Stage 7 Volcano falling magma rock telegraph state
  private volcanoRockTimer = 2.5;
  private magmaRock: { active: boolean; x: number; y: number; timer: number; radius: number } = {
    active: false,
    x: 0,
    y: 0,
    timer: 0,
    radius: 58,
  };

  private readonly terrainScrollSpeed = 62;
  private terrainTileScale = 1;
  private visibilityHandler!: () => void;

  constructor() {
    super('GameScene');
  }

  public create(): void {
    this.stageDef = getStageDef(activeRun.stageId);
    this.paused = false;
    this.merchantActive = false;
    this.phaseTransitioning = false;
    this.hitstopTimer = 0;
    this.sceneAge = 0;
    this.hd2dAttached = false;
    this.hd2dPipeline = null;
    this.worldScrollUv = 0;
    this.light2dAttached = false;
    this.hd2dAutoDisabled = false;
    this.lowFpsTimer = 0;
    this.playerLight = null;
    this.accentLight = null;
    this.flashLights = [];

    // 1. Dual-Camera Isolation Skeleton (pixel-aligned WorldCamera vs ActionCamera)
    this.worldCam = setupLogicalCamera(this.cameras.main, true);
    this.worldCam.setBackgroundColor(this.stageDef.bgTint);
    this.actionCam = setupLogicalCamera(this.cameras.add(0, 0, this.scale.width, this.scale.height), true);
    enterSceneFade(this, 160, 180);

    // 2. Biome Terrain & Low Parallax Clouds (darkened for strong figure-ground contrast)
    this.terrainTileScale = getTextureBaseScale(this, this.stageDef.terrainKey);
    this.terrain = this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, this.stageDef.terrainKey)
      .setTileScale(this.terrainTileScale)
      .setTint(0x9e9ea6)
      .setDepth(DEPTH.GROUND_TERRAIN);
    this.actionCam.ignore(this.terrain);

    // Initialize Light2D (strict 6-light cap on terrain only) + HD-2D PostFX on worldCam
    if (this.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
      const ambientByBiome: Record<string, number> = {
        ruhr_night: 0x566485,
        city_london: 0x62708c,
        volcano: 0x99796c,
        ocean: 0x869db5,
        desert: 0xa89b84,
        jungle: 0x849982,
        city_marne: 0x9c9284,
        wetland: 0x9e9b8f,
      };
      this.lights.enable().setAmbientColor(ambientByBiome[this.stageDef.biome] ?? 0x949288);
      this.playerLight = this.lights.addLight(GAME_WIDTH / 2, GAME_HEIGHT * 0.78, 200, 0xffd28a, 0.68);
      this.accentLight = this.lights.addLight(
        GAME_WIDTH / 2,
        220,
        240,
        this.stageDef.hasSearchlight ? 0xdbeeff : 0xffaa55,
        this.stageDef.hasSearchlight ? 0.85 : 0.45
      );
      for (let i = 0; i < 4; i++) {
        const l = this.lights.addLight(-500, -500, 190, 0xff8c2b, 0);
        this.flashLights.push({ light: l, life: 0, maxLife: 0.35 });
      }
    }
    this.syncHd2dPipeline();

    this.clouds = [];
    const availClouds = CLOUD_TEXTURE_KEYS.filter((k) => this.textures.exists(k));
    const cloudPool = availClouds.length > 0 ? availClouds : [TEXTURES.CLOUD];
    // Mix of low clouds (below aircraft on worldCam) and high translucent clouds (above aircraft, below bullets on actionCam)
    const combatCloudSpecs: Array<{
      speedMult: number;
      scale: number;
      alpha: number;
      yBand: number;
      aboveAircraft: boolean;
    }> = [
      { speedMult: 1.05, scale: 1.02, alpha: 0.34, yBand: 70, aboveAircraft: false },
      { speedMult: 1.38, scale: 1.12, alpha: 0.24, yBand: 270, aboveAircraft: true },
      { speedMult: 1.18, scale: 1.08, alpha: 0.44, yBand: 490, aboveAircraft: false },
      { speedMult: 1.52, scale: 1.15, alpha: 0.28, yBand: 710, aboveAircraft: true },
      { speedMult: 1.12, scale: 0.98, alpha: 0.38, yBand: 900, aboveAircraft: false },
    ];
    combatCloudSpecs.forEach((spec, idx) => {
      const key = cloudPool[(idx + Math.floor(Math.random() * cloudPool.length)) % cloudPool.length];
      const base = getTextureBaseScale(this, key);
      const c = this.add
        .image(GAME_WIDTH / 2, spec.yBand, key)
        .setDepth(spec.aboveAircraft ? DEPTH.PLAYER + 6 : DEPTH.LOW_CLOUDS)
        .setAlpha(spec.alpha)
        .setScale(spec.scale * base);
      if (spec.aboveAircraft) {
        this.worldCam.ignore(c);
      } else {
        this.actionCam.ignore(c);
      }
      const entry: CombatCloud = {
        sprite: c,
        speedMult: spec.speedMult,
        halfW: Math.max(58, c.displayWidth * 0.44),
        halfH: Math.max(42, c.displayHeight * 0.44),
      };
      this.placeCombatCloudNonOverlapping(entry, spec.yBand);
      this.clouds.push(entry);
    });

    this.searchlightGfx = this.add.graphics().setDepth(DEPTH.LIGHT_RAYS);
    this.actionCam.ignore(this.searchlightGfx);

    // Pre-allocate 18 biome ambient air motes (zero-GC)
    this.ambientMotes = [];
    const isRain =
      this.stageDef.biome === 'ocean' || this.stageDef.biome === 'jungle' || this.stageDef.biome === 'city_london';
    const isEmber = this.stageDef.biome === 'volcano' || this.stageDef.biome === 'ruhr_night';
    for (let i = 0; i < 18; i++) {
      this.ambientMotes.push({
        x: Math.random() * GAME_WIDTH,
        y: Math.random() * GAME_HEIGHT,
        vx: isRain ? -18 - Math.random() * 14 : (Math.random() - 0.5) * (isEmber ? 28 : 16),
        vy: isRain ? 180 + Math.random() * 90 : isEmber ? 35 + Math.random() * 45 : 42 + Math.random() * 32,
        size: isRain ? 10 + Math.random() * 8 : 1.5 + Math.random() * 2.2,
        alpha: 0.25 + Math.random() * 0.45,
      });
    }

    // 3. Pre-allocated Zero-GC Object Pools, Player & Multi-Part Boss
    this.pools = new PoolManager(this);
    this.player = new Player(this);
    this.boss = new Boss(this);

    const save = saveManager.get();
    const planeDef = PLANE_DEFS.find((p) => p.id === save.selectedPlane) ?? PLANE_DEFS[0];
    this.player.applyLoadout(save.upgrades, planeDef, save.aceCards.equipped);
    this.player.bombs += activeRun.bonusBombs;
    this.player.shieldCharges += activeRun.bonusShields;

    // Assign camera isolation once at creation (zero runtime overhead)
    this.worldCam.ignore(this.player.rig.body);
    if (this.player.rig.propeller) this.worldCam.ignore(this.player.rig.propeller);
    this.worldCam.ignore(this.player.shieldRing);
    this.worldCam.ignore(this.player.wingmanLeft);
    this.worldCam.ignore(this.player.wingmanRight);
    if (this.player.rig.shadow) this.actionCam.ignore(this.player.rig.shadow);

    for (const b of this.pools.playerBullets) this.worldCam.ignore(b.sprite);
    for (const b of this.pools.enemyBullets) this.worldCam.ignore(b.sprite);
    for (const s of this.pools.stars) this.worldCam.ignore(s.sprite);
    for (const r of this.pools.rescues) this.worldCam.ignore(r.sprite);
    for (const p of this.pools.powerUps) {
      this.worldCam.ignore(p.sprite);
      this.worldCam.ignore(p.halo);
      this.worldCam.ignore(p.label);
    }
    for (const e of this.pools.enemies) {
      this.worldCam.ignore(e.rig.body);
      if (e.rig.turret) this.worldCam.ignore(e.rig.turret);
      if (e.rig.shadow) this.actionCam.ignore(e.rig.shadow);
    }
    this.worldCam.ignore(this.boss.getActionSprites());
    this.worldCam.ignore(this.pools.getVfxSprites());
    this.actionCam.ignore(this.pools.getCraterSprites());

    // 4. Graphics layers for telegraphs, hoist rings, Rescue SOS indicators, nuclear blasts & DevMenu overlays
    this.telegraphGfx = this.add.graphics().setDepth(DEPTH.TELEGRAPHS);
    this.worldCam.ignore(this.telegraphGfx);

    this.nukeBlasts = [];
    this.bombBlastGfx = this.add.graphics().setDepth(DEPTH.VFX_PARTICLES + 2);
    this.worldCam.ignore(this.bombBlastGfx);

    this.sosArrowText = createCrispText(this, GAME_WIDTH / 2, 74, L('▼ SOS ALLY NEEDS RESCUE', '▼ SOS 友军待救'), {
      fontFamily: 'sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#95d5b2',
      backgroundColor: 'rgba(18, 34, 24, 0.85)',
      padding: { x: 6, y: 3 },
    })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.TELEGRAPHS + 2)
      .setVisible(false);
    this.worldCam.ignore(this.sosArrowText);

    this.rescueLabels = [];
    for (let i = 0; i < 4; i++) {
      const rl = createCrispText(this, -100, -100, 'SOS', {
        fontFamily: 'monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#95d5b2',
        stroke: '#102117',
        strokeThickness: 3,
      })
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.TELEGRAPHS + 2)
        .setVisible(false);
      this.worldCam.ignore(rl);
      this.rescueLabels.push(rl);
    }

    this.debugGfx = this.add.graphics().setDepth(DEPTH.DEBUG_OVERLAY);
    this.worldCam.ignore(this.debugGfx);

    this.debugLabels = [];
    for (let i = 0; i < 20; i++) {
      const lbl = createCrispText(this, -100, -100, '', {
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
        if (!this.paused && !this.merchantActive && this.player.alive) {
          this.game.events.emit('hud:slowmo', isSlowMo);
        }
      },
    });

    // 6. Bind HUD & DevMenu events
    this.game.events.on('game:useBomb', this.triggerMegaBomb, this);
    this.game.events.on('game:useShield', this.triggerShield, this);
    this.game.events.on('game:togglePause', this.togglePause, this);
    this.game.events.on('game:forcePause', this.forcePause, this);
    this.game.events.on('game:retryPhase', this.retryCurrentPhaseNoPenalty, this);
    this.game.events.on('game:advanceWithPenalty', this.advanceWithPenalty, this);
    this.game.events.on('game:merchantBuy', this.handleMerchantBuy, this);
    this.game.events.on('game:merchantDone', this.handleMerchantDone, this);
    this.game.events.on('game:quitToSelect', this.quitToSelect, this);
    this.game.events.on('game:quitToHangar', this.quitToHangar, this);
    this.game.events.on('game:bgmChanged', this.handleBgmChanged, this);
    this.game.events.on('game:viewportResized', this.onViewportResized, this);

    devMenu.bindActions({
      clearScreen: () => this.pools.clearAllHostiles(),
      spawnEnemy: (type) => this.spawnSingleTestEnemy(type),
      spawnRescue: () => {
        this.pools.spawnRescue(100 + Math.random() * (GAME_WIDTH - 200), -30);
      },
      jumpToPhase: (p) => this.devJumpToPhase(p),
      launchMiniGame: (kind) => this.devLaunchMiniGame(kind),
      addStars: (amt) => {
        activeRun.starsCollected += amt;
        this.emitHud();
      },
      fullHeal: () => {
        this.player.hp = this.player.maxHp;
        this.emitHud();
      },
    });

    this.visibilityHandler = () => {
      if (document.hidden && !this.paused && !this.merchantActive && this.player.alive) {
        this.setPaused(true);
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
    window.addEventListener('blur', this.visibilityHandler);

    this.startCurrentPhase();

    this.events.once('shutdown', () => {
      if (this.hd2dAttached) {
        this.worldCam.removePostPipeline(HD2D_POSTFX_KEY);
        this.hd2dAttached = false;
      }
      this.inputCtrl.destroy();
      devMenu.bindActions(null);
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      window.removeEventListener('blur', this.visibilityHandler);
      this.game.events.off('game:useBomb', this.triggerMegaBomb, this);
      this.game.events.off('game:useShield', this.triggerShield, this);
      this.game.events.off('game:togglePause', this.togglePause, this);
      this.game.events.off('game:forcePause', this.forcePause, this);
      this.game.events.off('game:retryPhase', this.retryCurrentPhaseNoPenalty, this);
      this.game.events.off('game:advanceWithPenalty', this.advanceWithPenalty, this);
      this.game.events.off('game:merchantBuy', this.handleMerchantBuy, this);
      this.game.events.off('game:merchantDone', this.handleMerchantDone, this);
      this.game.events.off('game:quitToSelect', this.quitToSelect, this);
      this.game.events.off('game:quitToHangar', this.quitToHangar, this);
      this.game.events.off('game:bgmChanged', this.handleBgmChanged, this);
      this.game.events.off('game:viewportResized', this.onViewportResized, this);
    });
  }

  private handleBgmChanged(enabled: boolean): void {
    if (!enabled) {
      audioManager.setBgmMode('off');
    } else {
      const phaseCfg = this.stageDef.phases[activeRun.currentPhase - 1] ?? this.stageDef.phases[0];
      audioManager.setBgmMode(phaseCfg.kind === 'boss' ? 'boss' : 'combat');
    }
  }

  private findNearestHostile(x: number, y: number, maxRange: number): { x: number; y: number } | null {
    let bestDistSq = maxRange * maxRange;
    let best: { x: number; y: number } | null = null;
    for (const e of this.pools.enemies) {
      if (!e.active || e.invulnerable || e.y < -10) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = { x: e.x, y: e.y };
      }
    }
    if (this.boss.active) {
      if (this.boss.hullExposed) {
        const dx = this.boss.x - x;
        const dy = this.boss.y - y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = { x: this.boss.x, y: this.boss.y };
        }
      } else {
        for (const p of this.boss.parts) {
          if (p.destroyed) continue;
          const pos = this.boss.getPartWorldPos(p);
          const dx = pos.x - x;
          const dy = pos.y - y;
          const dSq = dx * dx + dy * dy;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = pos;
          }
        }
      }
    }
    return best;
  }

  private syncHd2dPipeline(): void {
    const isWebGL = this.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer;
    const shouldAttachPost = isWebGL && tuning.hd2dEnabled && !this.hd2dAutoDisabled;
    if (shouldAttachPost && !this.hd2dAttached) {
      this.worldCam.setPostPipeline(HD2D_POSTFX_KEY);
      const fx = this.worldCam.getPostPipeline(HD2D_POSTFX_KEY);
      const pipeline = Array.isArray(fx) ? fx[0] : fx;
      if (pipeline instanceof Hd2dWorldPostFx) {
        const tintColor = Phaser.Display.Color.HexStringToColor(this.stageDef.accentHex).color;
        pipeline.setBiomeTint(tintColor, this.stageDef.biome);
        pipeline.scrollY = this.worldScrollUv;
        this.hd2dPipeline = pipeline;
      }
      this.hd2dAttached = true;
    } else if (!shouldAttachPost && this.hd2dAttached) {
      this.worldCam.removePostPipeline(HD2D_POSTFX_KEY);
      this.hd2dPipeline = null;
      this.hd2dAttached = false;
    }

    const shouldAttachLight = isWebGL && tuning.light2dEnabled && !this.hd2dAutoDisabled;
    if (shouldAttachLight && !this.light2dAttached) {
      this.terrain.setPipeline('Light2D');
      this.light2dAttached = true;
    } else if (!shouldAttachLight && this.light2dAttached) {
      this.terrain.resetPipeline();
      this.light2dAttached = false;
    }
  }

  private triggerLightFlash(x: number, y: number, radius = 210, color = 0xff8c2b, duration = 0.34): void {
    if (!this.light2dAttached || this.flashLights.length === 0) return;
    let slot = this.flashLights[0];
    for (const f of this.flashLights) {
      if (f.life <= 0) {
        slot = f;
        break;
      }
      if (f.life < slot.life) slot = f;
    }
    slot.life = duration;
    slot.maxLife = duration;
    slot.light.setPosition(x, y).setRadius(radius).setColor(color).setIntensity(2.2);
  }

  private onViewportResized(): void {
    const h = GAME_HEIGHT;
    setupLogicalCamera(this.worldCam, true);
    this.actionCam.setSize(this.scale.width, this.scale.height);
    setupLogicalCamera(this.actionCam, true);
    this.terrain.setPosition(GAME_WIDTH / 2, h / 2).setSize(GAME_WIDTH, h);
  }

  private startCurrentPhase(): void {
    this.pools.clearAll();
    this.boss.deactivate();
    this.player.reset(activeRun.carryHpRatio);
    this.inputCtrl.resetTouch();

    if (activeRun.openingShield || (activeRun.currentPhase === 1 && saveManager.isCardEquipped('ace_mechanic'))) {
      activeRun.openingShield = false;
      this.player.activateShield(true);
    }
    if (activeRun.openingOverdrive) {
      activeRun.openingOverdrive = false;
      this.player.grantOverdrive(8.0);
    }

    const phaseCfg = this.stageDef.phases[activeRun.currentPhase - 1] ?? this.stageDef.phases[0];
    const diff = DIFFICULTY_MULT[activeRun.difficulty] ?? DIFFICULTY_MULT.normal;
    const stageIdx = Math.max(0, this.stageDef.id - 1); // 0 for Stage 1 .. 7 for Stage 8
    this.wavesSpawned = 0;
    this.eliteWaveIndices.clear();
    this.supplyWaveIndices.clear();

    let scheduledElites = 0;
    if (phaseCfg.phase === 1) {
      const normalBase = Math.round(16 * (1 + 0.05 * stageIdx));
      const normalCount = Math.max(1, Math.round(normalBase * diff.enemyCountMult));
      scheduledElites = 1 + stageIdx;
      this.totalWavesInPhase = normalCount + scheduledElites;
    } else if (phaseCfg.phase === 2) {
      const normalBase = Math.round(20 * (1 + 0.08 * stageIdx));
      const normalCount = Math.max(1, Math.round(normalBase * diff.enemyCountMult));
      scheduledElites = 2 + stageIdx;
      this.totalWavesInPhase = normalCount + scheduledElites;
      // 5% of Phase 2 normal waves also spawn a bonus supply transport + power-up
      const supplyCount = Math.max(1, Math.round(normalCount * 0.05));
      for (let s = 1; s <= supplyCount; s++) {
        const idx = Math.max(1, Math.min(this.totalWavesInPhase, Math.round((s * this.totalWavesInPhase) / (supplyCount + 1))));
        this.supplyWaveIndices.add(idx);
      }
    } else if (phaseCfg.phase === 3) {
      const normalBase = Math.round(24 * (1 + 0.15 * stageIdx));
      const normalCount = Math.max(1, Math.round(normalBase * diff.enemyCountMult));
      scheduledElites = 4 + 2 * stageIdx;
      this.totalWavesInPhase = normalCount + scheduledElites;
    } else if (phaseCfg.kind === 'merchant') {
      // Phase 4: 5~8 elite squadrons on Stage 1, +1 per stage (500% HP elites)
      const minE = 5 + stageIdx;
      const maxE = 8 + stageIdx;
      this.totalWavesInPhase = minE + Math.floor(Math.random() * (maxE - minE + 1));
      scheduledElites = this.totalWavesInPhase;
    } else {
      this.totalWavesInPhase = phaseCfg.totalWaves;
    }

    // Evenly distribute scheduled elite squadrons across Phases 1-3
    if (phaseCfg.phase >= 1 && phaseCfg.phase <= 3 && scheduledElites > 0) {
      const step = this.totalWavesInPhase / (scheduledElites + 1);
      for (let i = 1; i <= scheduledElites; i++) {
        let idx = Math.max(2, Math.min(this.totalWavesInPhase, Math.round(i * step)));
        while (this.eliteWaveIndices.has(idx) && idx < this.totalWavesInPhase) idx++;
        this.eliteWaveIndices.add(idx);
      }
    }

    this.waveTimer = 1.0;
    this.rescueSpawnedInPhase = false;
    this.formationRemaining.clear();
    this.phaseTransitioning = false;
    this.merchantActive = false;
    this.merchantUnlocked = false;
    this.bossSummonTimer = 7.5;
    this.volcanoRockTimer = 2.4;
    this.magmaRock.active = false;

    if (tuning.bgmEnabled) {
      audioManager.setBgmMode(phaseCfg.kind === 'boss' ? 'boss' : 'combat');
    } else {
      audioManager.setBgmMode('off');
    }

    const phaseTitle = getPhaseTitle(phaseCfg);
    const diffLabel = getDiffLabel(diff);
    const startSub =
      phaseCfg.kind === 'boss'
        ? L(`${phaseTitle} · Destroy all turrets`, `${phaseTitle} · 摧毁全部部件`)
        : phaseCfg.kind === 'merchant'
          ? L(
              `${phaseTitle} · Defeat ${this.totalWavesInPhase} elite squadrons to unlock shop`,
              `${phaseTitle} · 击败 ${this.totalWavesInPhase} 批精英机群解锁黑市商人`
            )
          : L(
              `${phaseTitle} · ${this.totalWavesInPhase} waves (${scheduledElites} Elite) · ${diffLabel}`,
              `${phaseTitle} · 共 ${this.totalWavesInPhase} 波（含 ${scheduledElites} 批精英）· ${diffLabel}`
            );
    const splashPayload = {
      title:
        phaseCfg.kind === 'boss'
          ? L('BOSS ALERT!', '警报 · 首领来袭！')
          : L(`PHASE ${phaseCfg.phase} START`, `第 ${phaseCfg.phase} 阶段开始`),
      subtitle: startSub,
      tone: (phaseCfg.kind === 'boss' ? 'gameover' : 'start') as 'start' | 'complete' | 'gameover',
      durationMs: phaseCfg.kind === 'boss' ? 1500 : 1200,
    };
    // Slight delay ensures HudScene.create() has registered its 'hud:splash' listener on scene start
    this.time.delayedCall(120, () => {
      if (this.sys?.isActive()) {
        if (phaseCfg.kind === 'boss') {
          audioManager.playTelegraph();
        }
        this.game.events.emit('hud:splash', splashPayload);
      }
    });

    if (phaseCfg.kind === 'boss') {
      const diff = DIFFICULTY_MULT[activeRun.difficulty];
      const stageScale = 1 + (this.stageDef.id - 1) * 0.22;
      const bossTint = Phaser.Display.Color.HexStringToColor(this.stageDef.accentHex).color;
      this.boss.spawn(
        getStageBossName(this.stageDef),
        diff.hpMult * stageScale,
        diff.bulletSpeedMult,
        bossTint,
        this.stageDef.bossHullKey
      );
    }

    this.emitHud();
  }

  private emitMerchantState(): void {
    this.game.events.emit('hud:merchant', {
      totalStars: saveManager.get().stars + activeRun.starsCollected,
      hpRatio: this.player.hp / Math.max(1, this.player.maxHp),
      bombs: this.player.bombs,
      shields: this.player.shieldCharges,
      overdriveBought: activeRun.openingOverdrive,
    });
  }

  private retryCurrentPhaseNoPenalty(): void {
    // Penalty-free retry: restore full HP for this phase and restart cleanly
    activeRun.carryHpRatio = 1.0;
    this.startCurrentPhase();
  }

  private advanceWithPenalty(): void {
    if (activeRun.currentPhase >= 5) {
      this.retryCurrentPhaseNoPenalty();
      return;
    }
    // Penalty: -30% collected stars, 70% HP next phase, forfeits Untouched & 100% Kill medals
    activeRun.starsCollected = Math.floor(activeRun.starsCollected * 0.7);
    activeRun.carryHpRatio = 0.7;
    activeRun.usedPenaltyAdvance = true;
    activeRun.tookDamage = true;

    const from = activeRun.currentPhase;
    const to = Math.min(5, from + 1);
    audioManager.setSlowMoFilter(false);
    transitionToScene(this, 'PhaseMapScene', { fromPhase: from, toPhase: to, penaltyApplied: true }, { stopHud: true });
  }

  private handleMerchantBuy(payload: { id: string; cost: number }): void {
    if (payload.id === 'repair' && this.player.hp >= this.player.maxHp) {
      return;
    }
    if (payload.id === 'overdrive' && activeRun.openingOverdrive) {
      return;
    }
    const totalAvail = saveManager.get().stars + activeRun.starsCollected;
    if (totalAvail < payload.cost) {
      audioManager.playUiDeny();
      this.game.events.emit('hud:banner', L('Not enough stars!', '星星不足！无法购买'));
      return;
    }
    // Spend from run stars first, then bank
    if (activeRun.starsCollected >= payload.cost) {
      activeRun.starsCollected -= payload.cost;
    } else {
      const rem = payload.cost - activeRun.starsCollected;
      activeRun.starsCollected = 0;
      saveManager.spendStars(rem);
    }

    audioManager.playSkill();
    if (payload.id === 'repair') {
      activeRun.carryHpRatio = 1.0;
      this.player.hp = this.player.maxHp;
      this.game.events.emit('hud:banner', L('Purchased: Emergency Full Repair ✓', '已购入：紧急满血维修 ✓'));
    } else if (payload.id === 'shield') {
      activeRun.bonusShields++;
      this.player.shieldCharges++;
      activeRun.openingShield = true;
      this.game.events.emit(
        'hud:banner',
        L(
          `Purchased: Deflector Shield +1 (Now ×${this.player.shieldCharges})`,
          `已购入：偏转护盾 +1 (现有×${this.player.shieldCharges})`
        )
      );
    } else if (payload.id === 'bomb') {
      activeRun.bonusBombs++;
      this.player.bombs++;
      this.game.events.emit(
        'hud:banner',
        L(
          `Purchased: Aerial Bomb +1 (Now ×${this.player.bombs})`,
          `已购入：高爆航弹 +1 (现有×${this.player.bombs})`
        )
      );
    } else if (payload.id === 'overdrive') {
      activeRun.openingOverdrive = true;
      this.game.events.emit('hud:banner', L('Purchased: Boss Overdrive Ammo ✓', '已购入：首领战开局过载弹药 ✓'));
    }

    this.emitHud();
    this.emitMerchantState();
  }

  private handleMerchantDone(): void {
    this.merchantActive = false;
    this.transitionToNextPhase(false);
  }

  private transitionToNextPhase(showCompletedSplash = true): void {
    if (this.phaseTransitioning) return;
    this.phaseTransitioning = true;
    activeRun.carryHpRatio = Phaser.Math.Clamp(this.player.hp / this.player.maxHp, 0.25, 1.0);

    const from = activeRun.currentPhase;
    const to = from + 1;
    audioManager.setSlowMoFilter(false);

    if (showCompletedSplash) {
      audioManager.playSkill();
      this.game.events.emit('hud:splash', {
        title: L(`PHASE ${from} COMPLETED!`, `第 ${from} 阶段完成！`),
        subtitle: L('All hostiles cleared · Advancing to next sector', '全部敌军已肃清 · 准备推进下一战区'),
        tone: 'complete',
        durationMs: 1300,
      });
      this.time.delayedCall(1650, () => {
        transitionToScene(this, 'PhaseMapScene', { fromPhase: from, toPhase: to }, { stopHud: true });
      });
    } else {
      transitionToScene(this, 'PhaseMapScene', { fromPhase: from, toPhase: to }, { stopHud: true });
    }
  }

  private completeStageVictory(): void {
    if (this.phaseTransitioning) return;
    this.phaseTransitioning = true;
    audioManager.setSlowMoFilter(false);

    // If landing mini-game is scheduled after Phase 5, run it first then come back to settle
    const diff = DIFFICULTY_MULT[activeRun.difficulty];
    const luckyMult = saveManager.isCardEquipped('lucky_star') ? 1.2 : 1.0;
    const finalStars = Math.round(activeRun.starsCollected * diff.starMult * activeRun.bonusStarMult * luckyMult);
    saveManager.addStars(finalStars);

    const unlockedCardName = saveManager.grantRandomUnownedCard();

    const killRatio = activeRun.enemiesSpawned > 0 ? activeRun.enemiesKilled / activeRun.enemiesSpawned : 1;
    const rescuedAll = activeRun.rescuesSpawned === 0 || activeRun.rescuesSaved >= activeRun.rescuesSpawned;
    const medals: [boolean, boolean, boolean, boolean] = [
      killRatio >= 0.7,
      !activeRun.usedPenaltyAdvance && killRatio >= 0.98,
      rescuedAll,
      !activeRun.usedPenaltyAdvance && !activeRun.tookDamage,
    ];
    saveManager.recordMedals(activeRun.stageId, activeRun.difficulty, medals);

    if (tuning.miniGamesEnabled && activeRun.scheduledMiniGames.after_5) {
      const kind = activeRun.scheduledMiniGames.after_5;
      delete activeRun.scheduledMiniGames.after_5;
      transitionToScene(this, 'MiniGameScene', { kind, nextScene: 'StageSelectScene' }, { stopHud: true });
      return;
    }

    this.game.events.emit('hud:victory', {
      stageName: L(
        `STAGE ${this.stageDef.id} · ${getStageName(this.stageDef)}`,
        `第 ${this.stageDef.id} 战区 · ${getStageName(this.stageDef)}`
      ),
      starsEarned: finalStars,
      medals,
      unlockedCardName,
    });
  }

  private devJumpToPhase(phase: number): void {
    activeRun.currentPhase = Phaser.Math.Clamp(phase, 1, 5);
    this.startCurrentPhase();
  }

  private devLaunchMiniGame(kind: MiniGameKind): void {
    audioManager.setSlowMoFilter(false);
    transitionToScene(this, 'MiniGameScene', { kind, nextScene: 'GameScene' }, { stopHud: true });
  }

  private quitToSelect(): void {
    this.bankPartialStarsOnExit();
    this.setPaused(false);
    audioManager.setSlowMoFilter(false);
    audioManager.setBgmMode(tuning.bgmEnabled ? 'menu' : 'off');
    transitionToScene(this, 'StageSelectScene', undefined, { stopHud: true });
  }

  private quitToHangar(): void {
    this.bankPartialStarsOnExit();
    this.setPaused(false);
    audioManager.setSlowMoFilter(false);
    audioManager.setBgmMode(tuning.bgmEnabled ? 'menu' : 'off');
    transitionToScene(this, 'HangarScene', { returnTo: 'StageSelectScene' }, { stopHud: true });
  }

  private bankPartialStarsOnExit(): void {
    if (!this.player.alive && activeRun.starsCollected > 0) {
      saveManager.addStars(Math.floor(activeRun.starsCollected * 0.5));
      activeRun.starsCollected = 0;
    }
  }

  private togglePause(): void {
    if (!this.player.alive || this.merchantActive) return;
    this.setPaused(!this.paused);
  }

  private forcePause(): void {
    if (!this.player.alive || this.merchantActive || this.paused) return;
    this.setPaused(true);
  }

  private setPaused(paused: boolean): void {
    this.paused = paused;
    this.inputCtrl.resetTouch();
    audioManager.setMuted(paused);
    this.game.events.emit('hud:pause', paused);
  }

  private triggerShield(): void {
    if (this.paused || this.merchantActive || !this.player.alive) return;
    if (this.player.activateShield()) {
      this.emitHud();
    }
  }

  private triggerMegaBomb(): void {
    if (this.paused || this.merchantActive || !this.player.alive) return;
    if (!this.player.consumeBomb()) return;

    const startX = this.player.x;
    const startY = this.player.y - 26;
    const targetX = Phaser.Math.Clamp(this.player.x, 76, GAME_WIDTH - 76);
    const targetY = Phaser.Math.Clamp(this.player.y - 165, 190, GAME_HEIGHT - 220);

    this.nukeBlasts.push({
      phase: 'falling',
      startX,
      startY,
      targetX,
      targetY,
      age: 0,
      fallDuration: 0.42,
      blastDuration: 3.0,
      radius: 0,
      maxRadius: 820,
      smokeAccum: 0,
      hitEnemies: new Set<Enemy>(),
      hitBossParts: new Set<string>(),
      hitBossHull: false,
    });

    audioManager.playBombDrop();
    this.emitHud();
  }

  private updateNukeBlasts(dtSec: number): void {
    this.bombBlastGfx.clear();
    if (this.nukeBlasts.length === 0) return;

    const bombLvl = saveManager.get().upgrades.megaBomb;
    const enemyDmg = 220 + bombLvl * 35;
    const bossPartDmg = 135 + bombLvl * 20;
    const bossHullDmg = 300 + bombLvl * 45;

    for (let i = this.nukeBlasts.length - 1; i >= 0; i--) {
      const b = this.nukeBlasts[i];
      b.age += dtSec;

      if (b.phase === 'falling') {
        const t = Phaser.Math.Clamp(b.age / b.fallDuration, 0, 1);
        const arcT = 1 - (1 - t) * (1 - t);
        const cx = Phaser.Math.Linear(b.startX, b.targetX, t);
        const cy = Phaser.Math.Linear(b.startY, b.targetY, arcT);
        const scale = Phaser.Math.Linear(1.5, 0.46, t);

        // Converging ground shadow & tightening drop reticle
        const shX = cx + (1 - t) * 26;
        const shY = cy + (1 - t) * 32;
        this.bombBlastGfx.fillStyle(0x000000, 0.22 + t * 0.32);
        this.bombBlastGfx.fillEllipse(shX, shY, 20 * scale, 10 * scale);

        const retR = Phaser.Math.Linear(48, 12, t);
        this.bombBlastGfx.lineStyle(2, 0xffd166, 0.25 + t * 0.55);
        this.bombBlastGfx.strokeCircle(b.targetX, b.targetY, retR);

        // Falling WWI aerial bomb body (shrinking as it plummets toward the ground)
        this.bombBlastGfx.fillStyle(0x2b2d30, 1);
        this.bombBlastGfx.fillEllipse(cx, cy, 13 * scale, 26 * scale);
        this.bombBlastGfx.fillStyle(0xd62828, 1);
        this.bombBlastGfx.fillRect(cx - 5 * scale, cy - 10 * scale, 10 * scale, 5 * scale);
        this.bombBlastGfx.fillStyle(0xffd166, 1);
        this.bombBlastGfx.fillTriangle(
          cx - 4 * scale,
          cy - 11 * scale,
          cx + 4 * scale,
          cy - 11 * scale,
          cx,
          cy - 18 * scale
        );
        // Tail fins
        this.bombBlastGfx.fillStyle(0xb5b8bd, 0.95);
        this.bombBlastGfx.fillRect(cx - 8 * scale, cy + 8 * scale, 16 * scale, 4 * scale);

        if (b.age >= b.fallDuration) {
          b.phase = 'detonating';
          b.age = 0;
          b.radius = 28;
          audioManager.playNukeDetonation();
          this.hitstopTimer = 0.055;
          this.actionCam.shake(760, 0.024);
          this.worldCam.shake(760, 0.024);
          this.triggerLightFlash(b.targetX, b.targetY, 640, 0xfff3c4, 1.45);
          if (
            this.stageDef.biome === 'city_marne' ||
            this.stageDef.biome === 'city_london' ||
            this.stageDef.biome === 'volcano'
          ) {
            this.pools.spawnCrater(b.targetX, b.targetY);
          }
        }
        continue;
      }

      // Phase 2: 3.0s Top-Down Aerial Nuclear Detonation
      const p = Phaser.Math.Clamp(b.age / b.blastDuration, 0, 1);
      const expandP = Math.min(1, b.age / 1.45);
      b.radius = 28 + (b.maxRadius - 28) * (1 - Math.pow(1 - expandP, 2.2));
      const cx = b.targetX;
      const cy = b.targetY;

      // 2a. Expanding shockwave front destroys enemy bullets, enemies, and Boss parts as it sweeps over them
      if (b.age < 2.2) {
        const rSq = b.radius * b.radius;
        for (const eb of this.pools.enemyBullets) {
          if (!eb.active) continue;
          const dx = eb.x - cx;
          const dy = eb.y - cy;
          if (dx * dx + dy * dy <= rSq) {
            this.pools.spawnSpark(eb.x, eb.y, false);
            eb.deactivate();
          }
        }

        let anyHudChange = false;
        for (const e of this.pools.enemies) {
          if (!e.active || b.hitEnemies.has(e)) continue;
          const dx = e.x - cx;
          const dy = e.y - cy;
          const hitR = b.radius + e.hitRadius;
          if (dx * dx + dy * dy <= hitR * hitR) {
            b.hitEnemies.add(e);
            const res = e.takeDamage(enemyDmg, true);
            this.pools.spawnSpark(e.x, e.y, false);
            if (res.killed) {
              this.handleEnemyKilled(e.x, e.y, e.isGround, e.starDrop, e.formationId, e.archetype);
            } else {
              this.pools.spawnExplosion(e.x, e.y, false);
            }
            anyHudChange = true;
          }
        }

        if (this.boss.active) {
          if (this.boss.hullExposed) {
            if (!b.hitBossHull) {
              const dx = this.boss.x - cx;
              const dy = this.boss.y - cy;
              const hitR = b.radius + this.boss.hullHitRadius;
              if (dx * dx + dy * dy <= hitR * hitR) {
                b.hitBossHull = true;
                const res = this.boss.damageHull(bossHullDmg, this.boss.x, this.boss.y);
                this.pools.spawnExplosion(this.boss.x, this.boss.y, true);
                for (let k = 0; k < 4; k++) {
                  this.pools.spawnHullDebris(
                    this.boss.x + (Math.random() - 0.5) * 120,
                    this.boss.y + (Math.random() - 0.5) * 50
                  );
                }
                if (res.bossDefeated) {
                  this.handleBossDefeated();
                }
                anyHudChange = true;
              }
            }
          } else {
            for (const part of this.boss.parts) {
              if (part.destroyed || b.hitBossParts.has(part.id)) continue;
              const pos = this.boss.getPartWorldPos(part);
              const dx = pos.x - cx;
              const dy = pos.y - cy;
              const hitR = b.radius + part.hitRadius;
              if (dx * dx + dy * dy <= hitR * hitR) {
                b.hitBossParts.add(part.id);
                const res = this.boss.damagePart(part, bossPartDmg, true);
                this.pools.spawnExplosion(pos.x, pos.y, true);
                anyHudChange = true;
                if (res.phase2Started) {
                  this.handleBossPhase2Started();
                  break;
                }
                if (res.bossDefeated) {
                  this.handleBossDefeated();
                  break;
                }
              }
            }
          }
        }
        if (anyHudChange) this.emitHud();
      }

      // 2b. Spawn trailing watercolor smoke plumes around the mushroom cap rim
      b.smokeAccum += dtSec;
      const coreR = 36 + 198 * (1 - Math.pow(1 - p, 2.3));
      if (b.smokeAccum >= 0.085 && p < 0.78) {
        b.smokeAccum = 0;
        for (let k = 0; k < 2; k++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = coreR * (0.72 + Math.random() * 0.35);
          this.pools.spawnSmoke(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, p > 0.35, true);
        }
      }

      // 2c. Render Top-Down Nuclear Blast Visuals (3.0s)
      const fadeOut = p > 0.62 ? 1 - (p - 0.62) / 0.38 : 1;

      // (1) Outer Supersonic Mach Shockwave Ring (0.0s -> 1.85s)
      if (b.age < 1.85) {
        const ringAlpha = Math.max(0, 1 - b.age / 1.85);
        // Translucent thermal pressure halo behind shock front
        this.bombBlastGfx.lineStyle(Math.max(4, 34 * ringAlpha), 0xfff3d1, 0.22 * ringAlpha);
        this.bombBlastGfx.strokeCircle(cx, cy, Math.max(8, b.radius - 14));
        // Razor-bright incandescent outer shock rim
        this.bombBlastGfx.lineStyle(Math.max(2, 9 * ringAlpha), 0xffffff, 0.92 * ringAlpha);
        this.bombBlastGfx.strokeCircle(cx, cy, b.radius);
        // Secondary fiery trailing shock ring
        if (b.age > 0.14) {
          const r2 = b.radius * 0.68;
          this.bombBlastGfx.lineStyle(Math.max(2, 10 * ringAlpha), 0xff8c24, 0.55 * ringAlpha);
          this.bombBlastGfx.strokeCircle(cx, cy, r2);
        }
      }

      // (2) Outer Billowing Dark Ash / Smoke Skirt (top-down mushroom rim)
      if (p > 0.16) {
        const skirtAlpha = Math.min(1, (p - 0.16) / 0.24) * 0.72 * fadeOut;
        const lobes = 10;
        for (let l = 0; l < lobes; l++) {
          const ang = (l / lobes) * Math.PI * 2 + b.age * 0.25;
          const wobble = Math.sin(b.age * 3.1 + l * 1.7) * 10;
          const lx = cx + Math.cos(ang) * (coreR * 0.84 + wobble);
          const ly = cy + Math.sin(ang) * (coreR * 0.84 + wobble);
          const lr = coreR * (0.44 + 0.08 * Math.sin(l * 2.3 + b.age * 2));
          this.bombBlastGfx.fillStyle(0x231b18, skirtAlpha);
          this.bombBlastGfx.fillCircle(lx, ly, lr);
          // Ember-lit inner rim
          this.bombBlastGfx.fillStyle(0x9d2a12, skirtAlpha * 0.55);
          this.bombBlastGfx.fillCircle(lx * 0.9 + cx * 0.1, ly * 0.9 + cy * 0.1, lr * 0.72);
        }
      }

      // (3) Churning Incandescent Mushroom Cloud Crown (white-gold -> fiery orange -> crimson ember)
      const crownColor =
        p < 0.22 ? 0xfff4bd : p < 0.48 ? 0xff9f1c : p < 0.72 ? 0xe85d04 : 0x9d1717;
      const crownAlpha = (p < 0.55 ? 0.88 : 0.88 * fadeOut);
      const fireLobes = 8;
      for (let l = 0; l < fireLobes; l++) {
        const ang = (l / fireLobes) * Math.PI * 2 - b.age * 0.35;
        const dist = coreR * (0.42 + 0.1 * Math.sin(b.age * 4 + l * 1.9));
        const lx = cx + Math.cos(ang) * dist;
        const ly = cy + Math.sin(ang) * dist;
        this.bombBlastGfx.fillStyle(crownColor, crownAlpha * 0.75);
        this.bombBlastGfx.fillCircle(lx, ly, coreR * 0.46);
      }

      // (4) Blinding White-Hot Plasma Core Eye (top-down center of nuke)
      const hotAlpha = Math.max(0, 1 - p * 1.15);
      if (hotAlpha > 0.02) {
        this.bombBlastGfx.fillStyle(0xffd166, hotAlpha * 0.85);
        this.bombBlastGfx.fillCircle(cx, cy, coreR * 0.62);
        this.bombBlastGfx.fillStyle(0xffffff, hotAlpha * 0.96);
        this.bombBlastGfx.fillCircle(cx, cy, coreR * 0.42);
      } else {
        // Cooling ember fissures inside the mushroom cap (1.8s -> 3.0s)
        this.bombBlastGfx.fillStyle(0xff6b1a, 0.38 * fadeOut);
        this.bombBlastGfx.fillCircle(cx, cy, coreR * 0.36);
      }

      // (5) Blinding Initial Nuclear Flash illuminating the entire battlefield (0.0s -> 0.58s)
      if (b.age < 0.58) {
        const flashP = b.age / 0.58;
        const flashAlpha = flashP < 0.12 ? (flashP / 0.12) * 0.78 : (1 - (flashP - 0.12) / 0.88) * 0.78;
        this.bombBlastGfx.fillStyle(0xfffbe6, Math.max(0, flashAlpha));
        this.bombBlastGfx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      }

      if (b.age >= b.blastDuration) {
        this.nukeBlasts.splice(i, 1);
      }
    }
  }

  private spawnSingleTestEnemy(type: EnemyArchetype): void {
    const diff = DIFFICULTY_MULT[activeRun.difficulty];
    const x = 90 + Math.random() * (GAME_WIDTH - 180);
    if (type === 'fokker') {
      const fid = this.nextFormationId++;
      this.formationRemaining.set(fid, 5);
      for (let i = 0; i < 5; i++) {
        if (this.pools.spawnEnemy('fokker', Phaser.Math.Clamp(x + (i - 2) * 52, 60, GAME_WIDTH - 60), -30 - i * 44, fid, diff.hpMult, diff.bulletSpeedMult)) {
          activeRun.enemiesSpawned++;
        }
      }
    } else if (this.pools.spawnEnemy(type, x, -40, 0, diff.hpMult, diff.bulletSpeedMult)) {
      activeRun.enemiesSpawned++;
    }
  }

  private spawnEnemyTracked(
    type: EnemyArchetype,
    x: number,
    y: number,
    fid: number,
    hpMult: number,
    bulletSpeedMult: number,
    flightPattern: FlightPattern = 'sine',
    flightPhase = 0,
    isElite = false,
    eliteHpMult = 3.0
  ): void {
    const cx =
      flightPattern === 'sweep_r' || flightPattern === 'sweep_l'
        ? Phaser.Math.Clamp(x, -40, GAME_WIDTH + 40)
        : Phaser.Math.Clamp(x, 42, GAME_WIDTH - 42);
    if (this.pools.spawnEnemy(type, cx, y, fid, hpMult, bulletSpeedMult, flightPattern, flightPhase, isElite, eliteHpMult)) {
      activeRun.enemiesSpawned++;
    }
  }

  private spawnFokkerFormation(
    shape: 'v' | 'diag_l' | 'diag_r' | 'pincer',
    count: number,
    hpMult: number,
    spdMult: number
  ): void {
    // Rotate each base shape across rich classic WWI / Sky Force aerial formations
    const variants: Record<
      'v' | 'diag_l' | 'diag_r' | 'pincer',
      Array<'v' | 'inv_v' | 'diamond' | 'line' | 'double_col' | 'snake_s' | 'cross_x' | 'pincer' | 'diag_l' | 'diag_r'>
    > = {
      v: ['v', 'diamond', 'inv_v', 'line'],
      diag_l: ['diag_l', 'snake_s', 'cross_x'],
      diag_r: ['diag_r', 'snake_s', 'cross_x'],
      pincer: ['pincer', 'double_col', 'cross_x', 'inv_v'],
    };
    const pool = variants[shape];
    const picked = pool[(this.wavesSpawned + this.nextFormationId) % pool.length];

    const fid = this.nextFormationId++;
    const actualCount = picked === 'diamond' ? Math.max(5, count) : picked === 'cross_x' ? Math.max(4, count) : count;
    this.formationRemaining.set(fid, actualCount);
    const center = 140 + Math.random() * (GAME_WIDTH - 280);

    for (let i = 0; i < actualCount; i++) {
      let x = center;
      let y = -30 - i * 42;
      let pattern: FlightPattern = 'straight';
      let phase = 0;

      if (picked === 'v') {
        // Classic V-wedge arrowhead
        const offset = i - Math.floor(actualCount / 2);
        x = center + offset * 52;
        y = -32 - Math.abs(offset) * 40;
        pattern = 'straight';
      } else if (picked === 'inv_v') {
        // Inverted-V enveloping arc
        const offset = i - Math.floor(actualCount / 2);
        const maxOff = Math.ceil(actualCount / 2);
        x = center + offset * 54;
        y = -32 - (maxOff - Math.abs(offset)) * 38;
        pattern = 'sine';
        phase = offset * 0.25;
      } else if (picked === 'diamond') {
        // Tight 5-plane Diamond Escort (extra planes trail in rear tail)
        const slots: Array<[number, number]> = [
          [0, -28],
          [-56, -74],
          [56, -74],
          [0, -120],
          [0, -74],
        ];
        const slot = slots[i] ?? [(i % 2 === 0 ? -48 : 48), -160 - (i - 5) * 42];
        x = center + slot[0];
        y = slot[1];
        pattern = 'straight';
      } else if (picked === 'line') {
        // Horizontal Line-Abreast Wall sweeping straight down
        const span = Math.min(GAME_WIDTH - 120, (actualCount - 1) * 76);
        const startX = GAME_WIDTH / 2 - span / 2;
        x = actualCount > 1 ? startX + (span * i) / (actualCount - 1) : GAME_WIDTH / 2;
        y = -36;
        pattern = 'straight';
      } else if (picked === 'double_col') {
        // Twin Parallel Assault Columns (left & right corridors)
        const leftSide = i % 2 === 0;
        const rank = Math.floor(i / 2);
        x = leftSide ? 120 : GAME_WIDTH - 120;
        y = -32 - rank * 56;
        pattern = 'sine';
        phase = leftSide ? 0 : Math.PI;
      } else if (picked === 'snake_s') {
        // Single-file Ribbon Snake weaving across the whole sky
        x = GAME_WIDTH / 2;
        y = -28 - i * 48;
        pattern = 'snake_s';
        phase = i * 0.42;
      } else if (picked === 'cross_x') {
        // Crossing X-Dive: left wing sweeps right while right wing sweeps left
        const fromLeft = i % 2 === 0;
        const rank = Math.floor(i / 2);
        x = fromLeft ? 48 - rank * 18 : GAME_WIDTH - 48 + rank * 18;
        y = -30 - rank * 54;
        pattern = fromLeft ? 'sweep_r' : 'sweep_l';
      } else if (picked === 'diag_l') {
        // Left-to-Right Echelon Sweep
        x = 58 + i * 56;
        y = -30 - i * 40;
        pattern = 'sweep_r';
      } else if (picked === 'diag_r') {
        // Right-to-Left Echelon Sweep
        x = GAME_WIDTH - 58 - i * 56;
        y = -30 - i * 40;
        pattern = 'sweep_l';
      } else {
        // Pincer Converging Wings (dive inward toward center, then flare out)
        const leftSide = i % 2 === 0;
        const rank = Math.floor(i / 2);
        x = leftSide ? 68 + rank * 26 : GAME_WIDTH - 68 - rank * 26;
        y = -30 - rank * 50;
        pattern = 'converge';
      }

      this.spawnEnemyTracked('fokker', x, y, fid, hpMult, spdMult, pattern, phase);
    }
  }

  private updatePhaseWaves(dtSec: number): void {
    const phaseCfg = this.stageDef.phases[activeRun.currentPhase - 1];
    if (!phaseCfg) return;

    const diff = DIFFICULTY_MULT[activeRun.difficulty];

    // Phase 5 Boss: periodically summon 2~3 escort fighters from the top flanks
    if (phaseCfg.kind === 'boss') {
      if (this.boss.active && this.player.alive) {
        this.bossSummonTimer -= dtSec;
        if (this.bossSummonTimer <= 0) {
          this.bossSummonTimer = this.boss.hullExposed ? 7.2 : 9.2;
          const activeEscorts = this.pools.enemies.filter((e) => e.active).length;
          if (activeEscorts < 5) {
            const count = 2 + (Math.random() < 0.45 ? 1 : 0);
            const fid = this.nextFormationId++;
            this.formationRemaining.set(fid, count);
            for (let i = 0; i < count; i++) {
              const fromLeft = i % 2 === 0;
              const sx = fromLeft ? 74 + i * 32 : GAME_WIDTH - 74 - i * 32;
              const sy = -36 - i * 44;
              const arch: EnemyArchetype = i === 0 && Math.random() < 0.4 ? 'albatros' : 'fokker';
              this.spawnEnemyTracked(
                arch,
                sx,
                sy,
                fid,
                diff.hpMult * 0.9,
                diff.bulletSpeedMult,
                fromLeft ? 'sweep_r' : 'sweep_l',
                i * 0.4
              );
            }
          }
        }
      }
      return;
    }

    // Phase 4: Must defeat 5~8 (+1/stage) Elite squadrons (1~3 enlarged 500% HP elites per wave) before Merchant unlocks!
    if (phaseCfg.kind === 'merchant') {
      if (this.merchantUnlocked) return;
      if (this.wavesSpawned < this.totalWavesInPhase) {
        this.waveTimer -= dtSec;
        if (this.waveTimer <= 0) {
          this.wavesSpawned++;
          this.spawnEliteSquadron(diff.hpMult, diff.bulletSpeedMult, 5.0);
          this.waveTimer = 3.2;
          this.emitHud();
        }
      } else {
        const anyActive = this.pools.enemies.some((e) => e.active);
        if (!anyActive) {
          this.merchantUnlocked = true;
          this.merchantActive = true;
          audioManager.playSkill();
          this.game.events.emit(
            'hud:banner',
            L('ELITE GUARD CLEARED! Field Merchant arrived!', '精英护卫全灭！战地黑市商人抵达！')
          );
          this.time.delayedCall(650, () => {
            if (this.sys?.isActive()) {
              this.emitMerchantState();
            }
          });
        }
      }
      return;
    }

    const isPhase3 = activeRun.currentPhase >= 3;

    // Spawn 1 rescue pilot mid-way through Phases 1-3
    if (!this.rescueSpawnedInPhase && this.wavesSpawned >= Math.floor(this.totalWavesInPhase * 0.45)) {
      this.rescueSpawnedInPhase = true;
      if (this.pools.spawnRescue(110 + Math.random() * (GAME_WIDTH - 220), -30)) {
        activeRun.rescuesSpawned++;
      }
    }

    if (this.wavesSpawned < this.totalWavesInPhase) {
      this.waveTimer -= dtSec;
      if (this.waveTimer <= 0) {
        this.wavesSpawned++;
        if (this.eliteWaveIndices.has(this.wavesSpawned)) {
          // Interspersed Elite Squadron (1~3 enlarged 300% HP elites)
          this.spawnEliteSquadron(diff.hpMult, diff.bulletSpeedMult, 3.0);
          this.waveTimer = 2.6;
        } else {
          // Normal combat wave (including Phase 2, which now runs full combat + 5% supply transports)
          this.spawnBiomeWave(this.stageDef.biome, this.wavesSpawned, isPhase3, diff.hpMult, diff.bulletSpeedMult);
          // Tighter 1.6s~1.9s cadence so 16-49 wave phases stay intense and snappy
          this.waveTimer = 1.6 + Math.random() * 0.3;
          if (diff.enemyCountMult > 1) {
            this.waveTimer /= Math.sqrt(diff.enemyCountMult);
          }
          // Phase 2: 5% of waves also include a bonus Supply Transport Plane + tactical power-up
          if (this.supplyWaveIndices.has(this.wavesSpawned)) {
            const sx = 120 + Math.random() * (GAME_WIDTH - 240);
            this.spawnEnemyTracked('supply', sx, -42, 0, 1.0, 1.0);
            const pKinds: Array<'overdrive' | 'repair' | 'wingman'> = ['overdrive', 'repair', 'wingman'];
            this.pools.spawnPowerUp(
              120 + Math.random() * (GAME_WIDTH - 240),
              -28,
              pKinds[this.wavesSpawned % pKinds.length]
            );
          }
        }
        this.emitHud();
      }
    } else {
      // Strict completion: ALL spawned enemies must be destroyed/cleared before Phase Completed!
      const anyActive = this.pools.enemies.some((e) => e.active);
      if (!anyActive) {
        this.transitionToNextPhase(true);
      }
    }
  }

  private spawnEliteSquadron(hpMult: number, bulletSpeedMult: number, eliteHpMult: number): void {
    const eliteCount = 1 + Math.floor(Math.random() * 3); // 1~3 elites per squadron
    const fid = this.nextFormationId++;
    this.formationRemaining.set(fid, eliteCount);
    const span = Math.min(320, (eliteCount - 1) * 145);
    const startX = GAME_WIDTH / 2 - span / 2;
    for (let i = 0; i < eliteCount; i++) {
      const ex =
        eliteCount === 1 ? 120 + Math.random() * (GAME_WIDTH - 240) : startX + (span * i) / (eliteCount - 1);
      const ey = -48 - (i % 2) * 34;
      const arch: EnemyArchetype = Math.random() < 0.5 ? 'albatros' : 'fokker';
      const pattern: FlightPattern =
        eliteCount === 1 ? 'sine' : i === 0 ? 'sweep_r' : i === 2 ? 'sweep_l' : 'converge';
      this.spawnEnemyTracked(arch, ex, ey, fid, hpMult, bulletSpeedMult, pattern, i * 0.6, true, eliteHpMult);
    }
  }

  private spawnBiomeWave(
    biome: StageDef['biome'],
    w: number,
    isPhase3: boolean,
    hpMult: number,
    spdMult: number
  ): void {
    // Progressive enemy count escalation: later phases & later waves bring noticeably larger formations
    const lateWaveBonus = w >= Math.floor(this.totalWavesInPhase * 0.6) ? 1 : 0;
    const extra = (isPhase3 ? 2 : 0) + lateWaveBonus;
    const mod = w % 4;

    if (biome === 'wetland') {
      // Flanders Trenches: V-wing Fokkers + staggered trench Flak 88s + Albatros snipers
      if (mod === 1) {
        this.spawnFokkerFormation('v', 5 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('flak', 95, -45, 0, hpMult, spdMult);
      } else if (mod === 2) {
        this.spawnFokkerFormation('diag_l', 4 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH - 110, -40, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH - 190, -95, 0, hpMult, spdMult);
      } else if (mod === 3) {
        this.spawnEnemyTracked('flak', 110, -40, 0, hpMult, spdMult);
        this.spawnEnemyTracked('flak', GAME_WIDTH - 110, -95, 0, hpMult, spdMult);
        this.spawnFokkerFormation('pincer', 4 + extra * 2, hpMult, spdMult);
      } else {
        this.spawnFokkerFormation('diag_r', 5 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', 120, -45, 0, hpMult, spdMult);
        this.spawnEnemyTracked('flak', GAME_WIDTH / 2, -65, 0, hpMult, spdMult);
      }
      this.waveTimer = isPhase3 ? 2.5 : 2.8;
    } else if (biome === 'ocean') {
      // Strait of Dover: U-Boot wolfpacks + naval Destroyer convoys + coastal patrols
      if (mod === 1) {
        this.spawnEnemyTracked('destroyer', 120, -50, 0, hpMult, spdMult);
        this.spawnEnemyTracked('destroyer', GAME_WIDTH - 120, -110, 0, hpMult, spdMult);
        this.spawnFokkerFormation('v', 4 + extra, hpMult, spdMult);
      } else if (mod === 2) {
        this.spawnEnemyTracked('uboot', 150, -45, 0, hpMult, spdMult);
        this.spawnEnemyTracked('uboot', GAME_WIDTH - 150, -105, 0, hpMult, spdMult);
        if (isPhase3) this.spawnEnemyTracked('uboot', GAME_WIDTH / 2, -165, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH / 2, -40, 0, hpMult, spdMult);
      } else if (mod === 3) {
        this.spawnFokkerFormation('pincer', 6 + extra * 2, hpMult, spdMult);
        this.spawnEnemyTracked('destroyer', GAME_WIDTH / 2, -55, 0, hpMult, spdMult);
      } else {
        this.spawnEnemyTracked('albatros', 110, -40, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH - 110, -40, 0, hpMult, spdMult);
        this.spawnEnemyTracked('uboot', 120 + Math.random() * (GAME_WIDTH - 240), -55, 0, hpMult, spdMult);
        this.spawnFokkerFormation('diag_l', 4 + extra, hpMult, spdMult);
      }
      this.waveTimer = isPhase3 ? 2.6 : 2.9;
    } else if (biome === 'city_marne') {
      // Marne Historic City: Barrage balloon fields + Armored Train + flanking snipers
      if (mod === 1) {
        for (let c = 0; c < 3 + extra; c++) {
          this.spawnEnemyTracked('train_car', GAME_WIDTH / 2, -45 - c * 68, 0, hpMult, spdMult);
        }
        this.spawnFokkerFormation('pincer', 4, hpMult, spdMult);
      } else if (mod === 2) {
        this.spawnEnemyTracked('balloon', 100, -35, 0, hpMult, spdMult);
        this.spawnEnemyTracked('balloon', GAME_WIDTH / 2, -85, 0, hpMult, spdMult);
        this.spawnEnemyTracked('balloon', GAME_WIDTH - 100, -45, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', 140, -50, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH - 140, -100, 0, hpMult, spdMult);
      } else if (mod === 3) {
        this.spawnFokkerFormation('v', 5 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('flak', 85, -45, 0, hpMult, spdMult);
        this.spawnEnemyTracked('flak', GAME_WIDTH - 85, -90, 0, hpMult, spdMult);
      } else {
        this.spawnFokkerFormation('diag_r', 5 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('balloon', 160, -45, 0, hpMult, spdMult);
        this.spawnEnemyTracked('balloon', GAME_WIDTH - 160, -95, 0, hpMult, spdMult);
      }
      this.waveTimer = isPhase3 ? 2.5 : 2.8;
    } else if (biome === 'jungle') {
      // East African Jungle: River gunboats + rapid diagonal Fokker ambushes + hidden Flaks
      if (mod === 1) {
        this.spawnFokkerFormation('diag_l', 5 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('destroyer', GAME_WIDTH * 0.48, -55, 0, hpMult, spdMult);
      } else if (mod === 2) {
        this.spawnFokkerFormation('diag_r', 5 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('flak', 95, -45, 0, hpMult, spdMult);
        this.spawnEnemyTracked('flak', GAME_WIDTH - 95, -95, 0, hpMult, spdMult);
      } else if (mod === 3) {
        this.spawnEnemyTracked('uboot', GAME_WIDTH * 0.45, -50, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', 100, -40, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH - 100, -75, 0, hpMult, spdMult);
        this.spawnFokkerFormation('pincer', 4 + extra * 2, hpMult, spdMult);
      } else {
        this.spawnFokkerFormation('v', 6 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('destroyer', GAME_WIDTH * 0.54, -55, 0, hpMult, spdMult);
      }
      this.waveTimer = isPhase3 ? 2.4 : 2.7;
    } else if (biome === 'desert') {
      // Mesopotamian Desert: Long 4-car Armored Trains + high-speed sniper pairs + desert pincers
      if (mod === 1) {
        for (let c = 0; c < 4 + extra; c++) {
          this.spawnEnemyTracked('train_car', GAME_WIDTH / 2, -45 - c * 68, 0, hpMult, spdMult);
        }
        this.spawnEnemyTracked('albatros', 95, -55, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH - 95, -55, 0, hpMult, spdMult);
      } else if (mod === 2) {
        this.spawnFokkerFormation('pincer', 6 + extra * 2, hpMult, spdMult);
        this.spawnEnemyTracked('flak', 110, -45, 0, hpMult, spdMult);
      } else if (mod === 3) {
        this.spawnFokkerFormation('diag_l', 5 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('flak', GAME_WIDTH - 110, -55, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH / 2, -45, 0, hpMult, spdMult);
      } else {
        this.spawnFokkerFormation('v', 6 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', 120, -45, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH - 120, -90, 0, hpMult, spdMult);
      }
      this.waveTimer = isPhase3 ? 2.4 : 2.7;
    } else if (biome === 'city_london') {
      // Foggy London Night: Dense 4-balloon walls + searchlight Flak batteries + sniper trios
      if (mod === 1) {
        for (let i = 0; i < 4; i++) {
          this.spawnEnemyTracked('balloon', 80 + i * 126, -35 - (i % 2) * 55, 0, hpMult, spdMult);
        }
        this.spawnFokkerFormation('v', 4 + extra, hpMult, spdMult);
      } else if (mod === 2) {
        this.spawnEnemyTracked('albatros', 100, -40, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH / 2, -75, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH - 100, -40, 0, hpMult, spdMult);
        this.spawnEnemyTracked('flak', 135, -50, 0, hpMult, spdMult);
      } else if (mod === 3) {
        this.spawnFokkerFormation('pincer', 6 + extra * 2, hpMult, spdMult);
        this.spawnEnemyTracked('flak', GAME_WIDTH - 135, -50, 0, hpMult, spdMult);
        this.spawnEnemyTracked('balloon', GAME_WIDTH / 2, -60, 0, hpMult, spdMult);
      } else {
        this.spawnFokkerFormation('diag_r', 5 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('flak', 95, -45, 0, hpMult, spdMult);
        this.spawnEnemyTracked('flak', GAME_WIDTH - 95, -100, 0, hpMult, spdMult);
      }
      this.waveTimer = isPhase3 ? 2.5 : 2.8;
    } else if (biome === 'volcano') {
      // Apennine Volcano: Twin-flank swarms + heavy ridge Flaks + elite Albatros squadrons
      if (mod === 1) {
        this.spawnFokkerFormation('pincer', 6 + extra * 2, hpMult, spdMult);
        this.spawnEnemyTracked('flak', 85, -45, 0, hpMult, spdMult);
        this.spawnEnemyTracked('flak', GAME_WIDTH - 85, -45, 0, hpMult, spdMult);
      } else if (mod === 2) {
        this.spawnFokkerFormation('diag_l', 5 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', 130, -40, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH - 130, -80, 0, hpMult, spdMult);
      } else if (mod === 3) {
        this.spawnFokkerFormation('v', 7 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('flak', GAME_WIDTH / 2, -55, 0, hpMult, spdMult);
      } else {
        this.spawnFokkerFormation('diag_r', 5 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH / 2, -45, 0, hpMult, spdMult);
        this.spawnEnemyTracked('flak', 110, -70, 0, hpMult, spdMult);
        this.spawnEnemyTracked('flak', GAME_WIDTH - 110, -70, 0, hpMult, spdMult);
      }
      this.waveTimer = isPhase3 ? 2.3 : 2.6;
    } else {
      // Ruhr Night Industrial Fortress: Everything at peak density!
      if (mod === 1) {
        for (let c = 0; c < 4 + extra; c++) {
          this.spawnEnemyTracked('train_car', GAME_WIDTH / 2, -45 - c * 68, 0, hpMult, spdMult);
        }
        this.spawnFokkerFormation('pincer', 6, hpMult, spdMult);
      } else if (mod === 2) {
        this.spawnEnemyTracked('flak', 85, -45, 0, hpMult, spdMult);
        this.spawnEnemyTracked('flak', GAME_WIDTH / 2, -85, 0, hpMult, spdMult);
        this.spawnEnemyTracked('flak', GAME_WIDTH - 85, -45, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', 140, -45, 0, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH - 140, -45, 0, hpMult, spdMult);
      } else if (mod === 3) {
        this.spawnFokkerFormation('v', 7 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('balloon', 110, -50, 0, hpMult, spdMult);
        this.spawnEnemyTracked('balloon', GAME_WIDTH - 110, -50, 0, hpMult, spdMult);
      } else {
        this.spawnFokkerFormation('diag_l', 4 + extra, hpMult, spdMult);
        this.spawnFokkerFormation('diag_r', 4 + extra, hpMult, spdMult);
        this.spawnEnemyTracked('albatros', GAME_WIDTH / 2, -45, 0, hpMult, spdMult);
      }
      this.waveTimer = isPhase3 ? 2.2 : 2.5;
    }
  }

  private handleEnemyKilled(
    x: number,
    y: number,
    isGround: boolean,
    starDrop: number,
    formationId: number,
    archetype?: EnemyArchetype
  ): void {
    activeRun.enemiesKilled++;
    this.pools.spawnExplosion(x, y, isGround);
    this.triggerLightFlash(x, y, isGround ? 260 : 190, 0xff8c2b, isGround ? 0.42 : 0.28);
    audioManager.playExplosion(isGround);

    if (isGround) {
      const biome = this.stageDef.biome;
      const isNavalUnit = archetype === 'destroyer' || archetype === 'uboot';
      if (
        !isNavalUnit &&
        (biome === 'city_marne' || biome === 'city_london' || biome === 'volcano' || biome === 'ruhr_night')
      ) {
        this.pools.spawnCrater(x, y);
      }
      this.hitstopTimer = 0.03;
      this.actionCam.shake(150, 0.008);
      this.worldCam.shake(150, 0.008);
    }

    for (let i = 0; i < starDrop; i++) {
      this.pools.spawnStar(x, y, 1);
    }

    // Occasional tactical power-up drop (Overdrive / Repair / Allied Wingmen)
    if (Math.random() < 0.09) {
      const roll = Math.random();
      const kind = roll < 0.4 ? 'overdrive' : roll < 0.72 ? 'repair' : 'wingman';
      this.pools.spawnPowerUp(x, y, kind);
    }

    if (formationId > 0) {
      const left = (this.formationRemaining.get(formationId) ?? 1) - 1;
      if (left <= 0) {
        this.formationRemaining.delete(formationId);
        this.combo++;
        const bonusCount = saveManager.isCardEquipped('combo_king') ? 7 : 5;
        for (let i = 0; i < bonusCount; i++) {
          this.pools.spawnStar(x, y, 2);
        }
        this.game.events.emit('hud:banner', L(`FORMATION CLEARED! +${bonusCount} ★`, `编队全灭！+${bonusCount} ★`));
      } else {
        this.formationRemaining.set(formationId, left);
      }
    }
    this.emitHud();
  }

  private handleBossPhase2Started(): void {
    this.hitstopTimer = 0.08;
    this.actionCam.shake(380, 0.02);
    this.worldCam.shake(380, 0.02);
    audioManager.playExplosion(true);

    for (const b of this.pools.enemyBullets) b.deactivate();
    for (let i = 0; i < 6; i++) {
      const ex = this.boss.x + (Math.random() - 0.5) * 260;
      const ey = this.boss.y + (Math.random() - 0.5) * 90;
      this.pools.spawnExplosion(ex, ey, true);
      this.triggerLightFlash(ex, ey, 280, 0xff6b35, 0.55);
    }

    this.game.events.emit('hud:splash', {
      title: L('CORE EXPOSED!', '警告 · 核心暴露！'),
      subtitle: L('All 5 turrets destroyed · Vertical laser engaged!', '5座炮台全毁 · 首领切换垂直激光模式！'),
      tone: 'gameover',
      durationMs: 1300,
    });
    this.emitHud();
  }

  private handleBossDefeated(): void {
    this.hitstopTimer = 0.09;
    this.actionCam.shake(480, 0.024);
    this.worldCam.shake(480, 0.024);
    audioManager.playExplosion(true);

    for (let i = 0; i < 24; i++) {
      this.pools.spawnStar(this.boss.x + (Math.random() - 0.5) * 320, this.boss.y + (Math.random() - 0.5) * 140, 2);
    }
    for (let i = 0; i < 10; i++) {
      const ex = this.boss.x + (Math.random() - 0.5) * 340;
      const ey = this.boss.y + (Math.random() - 0.5) * 130;
      this.pools.spawnExplosion(ex, ey, true);
      this.triggerLightFlash(ex, ey, 320, 0xffaa33, 0.65);
    }
    for (const b of this.pools.enemyBullets) b.deactivate();

    this.game.events.emit('hud:splash', {
      title: L('BOSS DEFEATED!', '首领击毁！'),
      subtitle: L('Sector secured · Victory!', '首领已击毁 · 战区全面肃清！'),
      tone: 'complete',
      durationMs: 1450,
    });
    this.time.delayedCall(1750, () => this.completeStageVictory());
  }

  private emitHud(): void {
    const bossPartsTotal = this.boss.active ? this.boss.parts.length : 0;
    const bossPartsAlive = this.boss.active ? this.boss.parts.filter((p) => !p.destroyed).length : 0;

    let phaseStatusText = L(`PHASE ${activeRun.currentPhase} / 5`, `第 ${activeRun.currentPhase} / 5 阶段`);
    if (this.totalWavesInPhase > 0 && activeRun.currentPhase !== 5) {
      if (this.wavesSpawned < this.totalWavesInPhase) {
        phaseStatusText = L(
          `P${activeRun.currentPhase} · Wave ${Math.max(1, this.wavesSpawned)}/${this.totalWavesInPhase}`,
          `P${activeRun.currentPhase} · 波次 ${Math.max(1, this.wavesSpawned)}/${this.totalWavesInPhase}`
        );
      } else {
        const remaining = this.pools.enemies.filter((e) => e.active).length;
        phaseStatusText =
          remaining > 0
            ? L(`P${activeRun.currentPhase} · ${remaining} Left`, `P${activeRun.currentPhase} · 剩余 ${remaining} 敌`)
            : L(`P${activeRun.currentPhase} · CLEAR!`, `P${activeRun.currentPhase} · 清空!`);
      }
    }

    const bossHpVals = this.boss.active ? this.boss.getHpValues() : null;
    this.game.events.emit('hud:update', {
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      stars: activeRun.starsCollected,
      bombs: this.player.bombs,
      shields: this.player.shieldCharges,
      shieldActive: this.player.shieldTimer > 0,
      shieldTimer: this.player.shieldTimer,
      shieldMax: this.player.shieldDuration,
      overdriveActive: this.player.overdriveTimer > 0,
      overdriveTimer: this.player.overdriveTimer,
      overdriveMax: 6.0,
      wingmanTimer: this.player.wingmanTimer,
      wingmanMax: 10.0,
      combo: this.combo,
      phase: activeRun.currentPhase,
      phaseStatusText,
      bossName: this.boss.active
        ? this.boss.hullExposed
          ? L(`${this.boss.name} · CORE`, `${this.boss.name} · 核心本体`)
          : this.boss.name
        : undefined,
      bossHp: bossHpVals?.cur,
      bossMaxHp: bossHpVals?.max,
      bossHpRatio: this.boss.active ? this.boss.getHpRatio() : undefined,
      bossPartsAlive,
      bossPartsTotal,
      bossPhase2: this.boss.active && this.boss.hullExposed,
    });
  }

  private spawnFloatingLabel(x: number, y: number, text: string, color = '#ffd166'): void {
    const lbl = createCrispText(this, Math.round(x), Math.round(y), text, {
      fontFamily: 'sans-serif',
      fontSize: '14px',
      fontStyle: 'bold',
      color,
      stroke: '#141210',
      strokeThickness: 4,
    })
      .setOrigin(0.5)
      .setDepth(DEPTH.TELEGRAPHS + 3);
    this.worldCam.ignore(lbl);
    this.tweens.add({
      targets: lbl,
      y: Math.round(y - 46),
      alpha: 0,
      duration: 950,
      ease: 'Cubic.easeOut',
      onComplete: () => lbl.destroy(),
    });
  }

  private placeCombatCloudNonOverlapping(target: CombatCloud, startY: number): void {
    let bestX = 50 + Math.random() * (GAME_WIDTH - 100);
    let bestY = startY;
    for (let attempt = 0; attempt < 18; attempt++) {
      const candX = 40 + Math.random() * (GAME_WIDTH - 80);
      const candY = startY - Math.floor(attempt / 6) * 95;
      const overlaps = this.clouds.some((other) => {
        if (other === target) return false;
        const minDx = target.halfW + other.halfW + 14;
        const minDy = target.halfH + other.halfH + 14;
        return Math.abs(candX - other.sprite.x) < minDx && Math.abs(candY - other.sprite.y) < minDy;
      });
      if (!overlaps) {
        bestX = candX;
        bestY = candY;
        break;
      }
      bestY = candY;
    }
    target.sprite.setPosition(bestX, bestY);
  }

  public update(_time: number, rawDeltaMs: number): void {
    const rawDtSec = Math.min(rawDeltaMs / 1000, 0.05);
    const frozen = this.paused || this.merchantActive;
    const timeScale = frozen ? 0 : this.inputCtrl.updateTimeScale(rawDtSec);
    devMenu.updatePerf(
      this.game.loop.actualFps,
      rawDeltaMs,
      this.pools.getStats(),
      timeScale,
      this.scale.width,
      this.scale.height
    );

    if (frozen) return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDtSec;
      return;
    }

    const dtSec = rawDtSec * timeScale;
    this.sceneAge += dtSec;

    // 0. HD-2D PostFX live toggle + <46 FPS 2s auto-degrade guardrail
    if (this.sceneAge > 2.5 && this.hd2dAttached) {
      if (this.game.loop.actualFps < 46) {
        this.lowFpsTimer += rawDtSec;
        if (this.lowFpsTimer >= 2.0) {
          this.hd2dAutoDisabled = true;
          this.lowFpsTimer = 0;
        }
      } else {
        this.lowFpsTimer = Math.max(0, this.lowFpsTimer - rawDtSec);
      }
    }
    this.syncHd2dPipeline();

    // 1. Scroll Biome Terrain & Low Clouds + HD-2D God Rays, Searchlights & Ambient Air Motes
    // Divide by terrainTileScale because Phaser TileSprite.tilePositionY is in unscaled texture px
    this.terrain.tilePositionY -= (this.terrainScrollSpeed / this.terrainTileScale) * dtSec;
    this.worldScrollUv = (this.worldScrollUv + (this.terrainScrollSpeed / GAME_HEIGHT) * dtSec) % 64.0;
    if (this.hd2dPipeline) {
      this.hd2dPipeline.scrollY = this.worldScrollUv;
    }
    for (const c of this.clouds) {
      c.sprite.y += this.terrainScrollSpeed * c.speedMult * dtSec;
      if (c.sprite.y > GAME_HEIGHT + c.halfH + 60) {
        this.placeCombatCloudNonOverlapping(c, -(c.halfH + 55));
      }
    }

    this.searchlightGfx.clear();
    if (tuning.hd2dEnabled && !this.hd2dAutoDisabled) {
      // Soft multi-layered feathered diagonal sunlit God Rays (or cool moonlight shafts on night maps)
      const rayColor = this.stageDef.hasSearchlight
        ? 0xa5c9ff
        : this.stageDef.biome === 'ocean'
          ? 0xd6ecff
          : 0xffe4a0;
      const baseAlpha = this.stageDef.hasSearchlight ? 0.015 : 0.018;
      const drift = Math.sin(this.sceneAge * 0.35) * 26;
      const drawSoftShaft = (topL: number, topR: number, botL: number, botR: number) => {
        const layers: Array<{ expand: number; alphaMult: number }> = [
          { expand: 46, alphaMult: 0.45 },
          { expand: 20, alphaMult: 0.72 },
          { expand: 0, alphaMult: 1.0 },
        ];
        for (const l of layers) {
          this.searchlightGfx.fillStyle(rayColor, baseAlpha * l.alphaMult);
          this.searchlightGfx.beginPath();
          this.searchlightGfx.moveTo(topL - l.expand, -10);
          this.searchlightGfx.lineTo(topR + l.expand, -10);
          this.searchlightGfx.lineTo(botR + l.expand * 1.3, GAME_HEIGHT + 10);
          this.searchlightGfx.lineTo(botL - l.expand * 1.3, GAME_HEIGHT + 10);
          this.searchlightGfx.closePath();
          this.searchlightGfx.fillPath();
        }
      };
      drawSoftShaft(-30 + drift, 85 + drift, GAME_WIDTH * 0.36 + drift, GAME_WIDTH * 0.56 + drift);
      drawSoftShaft(210 - drift, 315 - drift, GAME_WIDTH * 0.84 - drift, GAME_WIDTH + 75 - drift);
    }

    if (this.stageDef.hasSearchlight) {
      const lx = GAME_WIDTH / 2 + Math.sin(this.sceneAge * 0.9) * 210;
      this.searchlightGfx.fillStyle(0xf8f9fa, 0.11);
      this.searchlightGfx.fillTriangle(40, GAME_HEIGHT, lx - 45, 0, lx + 45, 0);
      const rx = GAME_WIDTH / 2 + Math.cos(this.sceneAge * 0.7) * 200;
      this.searchlightGfx.fillTriangle(GAME_WIDTH - 40, GAME_HEIGHT, rx - 40, 0, rx + 40, 0);
    }

    // Biome ambient air particles (rain streaks / volcanic embers / sunlit dust)
    const isRain =
      this.stageDef.biome === 'ocean' || this.stageDef.biome === 'jungle' || this.stageDef.biome === 'city_london';
    const isEmber = this.stageDef.biome === 'volcano' || this.stageDef.biome === 'ruhr_night';
    const moteColor = isEmber ? 0xff7b29 : isRain ? 0xc8e6ff : 0xfff0c2;
    for (let i = 0; i < this.ambientMotes.length; i++) {
      const m = this.ambientMotes[i];
      m.x += m.vx * dtSec;
      m.y += m.vy * dtSec;
      if (m.y > GAME_HEIGHT + 14) {
        m.y = -14;
        m.x = Math.random() * GAME_WIDTH;
      }
      if (m.x < -14) m.x = GAME_WIDTH + 14;
      if (m.x > GAME_WIDTH + 14) m.x = -14;

      if (isRain) {
        this.searchlightGfx.lineStyle(1, moteColor, m.alpha * 0.55);
        this.searchlightGfx.lineBetween(m.x, m.y, m.x - 2, m.y + m.size);
      } else {
        this.searchlightGfx.fillStyle(moteColor, m.alpha * 0.65);
        this.searchlightGfx.fillCircle(m.x, m.y, m.size);
      }
    }

    // Update Light2D dynamic point-light pool (strict 6-light cap on terrain)
    if (this.light2dAttached) {
      if (this.playerLight) {
        const firingBoost = this.inputCtrl.isFiring() ? 0.35 : 0;
        this.playerLight
          .setPosition(this.player.x, this.player.y - 16)
          .setIntensity(this.player.alive ? 0.95 + firingBoost : 0);
      }
      if (this.accentLight) {
        if (this.boss.active) {
          this.accentLight.setPosition(this.boss.x, this.boss.y).setColor(0xff6b35).setIntensity(1.35);
        } else if (this.stageDef.hasSearchlight) {
          const sx = GAME_WIDTH / 2 + Math.sin(this.sceneAge * 0.9) * 190;
          this.accentLight.setPosition(sx, GAME_HEIGHT * 0.42).setColor(0xdbeeff).setIntensity(1.3);
        } else {
          this.accentLight.setIntensity(0.45);
        }
      }
      for (const f of this.flashLights) {
        if (f.life > 0) {
          f.life = Math.max(0, f.life - rawDtSec);
          f.light.setIntensity((f.life / f.maxLife) * 2.2);
        }
      }
    }

    // 2. Player Update (with subtle Desert crosswind if biome hasCrosswind)
    if (this.player.alive) {
      const move = this.inputCtrl.consumeMovement(rawDtSec, this.player.x, this.player.y);
      const windX = this.stageDef.hasCrosswind ? Math.sin(this.sceneAge * 0.8) * 18 * dtSec : 0;
      const clampedX = Phaser.Math.Clamp(move.x + windX, 28, GAME_WIDTH - 28);

      this.player.update(
        dtSec,
        rawDtSec,
        clampedX,
        move.y,
        move.vx,
        this.inputCtrl.isFiring(),
        (bx, by, bvx, bvy, dmg, ap) => this.pools.spawnPlayerBullet(bx, by, bvx, bvy, dmg, ap),
        (sx, sy, dark) => this.pools.spawnSmoke(sx, sy, dark),
        (px, py, maxR) => this.findNearestHostile(px, py, maxR)
      );
      this.updatePhaseWaves(dtSec);
    }

    // 3. Update Bullets
    for (const b of this.pools.playerBullets) b.update(dtSec);
    for (const b of this.pools.enemyBullets) b.update(dtSec);

    // 4. Update Enemies & Multi-Part Boss + Telegraphs
    this.telegraphGfx.clear();
    for (const e of this.pools.enemies) {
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

    if (this.boss.active) {
      this.boss.update(dtSec, this.player.x, this.player.y, {
        onFireBullet: (bx, by, bvx, bvy, tex, r) => this.pools.spawnEnemyBullet(bx, by, bvx, bvy, tex, r),
        onSpawnSmoke: (sx, sy, dark, upward) => this.pools.spawnSmoke(sx, sy, dark, Boolean(upward)),
        onLaserCharge: () => {
          audioManager.playTelegraph();
        },
        onLaserFire: () => {
          audioManager.playExplosion(true);
          this.actionCam.shake(260, 0.012);
          this.worldCam.shake(260, 0.012);
        },
      });

      // Render Phase 2 Vertical Laser Telegraph (CHARGING) and Active Plasma Beam (FIRING)
      if (this.boss.hullExposed && this.boss.laserState !== 'IDLE') {
        const startY = this.boss.y + 42;
        const beamLen = GAME_HEIGHT - startY;
        for (const beam of this.boss.laserBeams) {
          const bx = this.boss.x + beam.offsetX;
          if (this.boss.laserState === 'CHARGING') {
            const p = this.boss.laserProgress;
            const pulse = 0.5 + 0.5 * Math.sin(this.sceneAge * 26);
            // Danger lane translucent fill
            this.telegraphGfx.fillStyle(0xff2e43, 0.08 + p * 0.16 + pulse * 0.06);
            this.telegraphGfx.fillRect(bx - beam.halfWidth, startY, beam.halfWidth * 2, beamLen);
            // Outer warning rails
            this.telegraphGfx.lineStyle(2, 0xff4d6d, 0.55 + p * 0.4);
            this.telegraphGfx.lineBetween(bx - beam.halfWidth, startY, bx - beam.halfWidth, GAME_HEIGHT);
            this.telegraphGfx.lineBetween(bx + beam.halfWidth, startY, bx + beam.halfWidth, GAME_HEIGHT);
            // Converging inner focus rails
            const innerW = Math.max(2, beam.halfWidth * (1 - p));
            this.telegraphGfx.lineStyle(2, 0xffe169, 0.75 + pulse * 0.25);
            this.telegraphGfx.lineBetween(bx - innerW, startY, bx - innerW, GAME_HEIGHT);
            this.telegraphGfx.lineBetween(bx + innerW, startY, bx + innerW, GAME_HEIGHT);
            // Growing charge orb at muzzle
            this.telegraphGfx.fillStyle(0xffd166, 0.5 + p * 0.45);
            this.telegraphGfx.fillCircle(bx, startY, 10 + p * 22);
            this.telegraphGfx.fillStyle(0xffffff, 0.85);
            this.telegraphGfx.fillCircle(bx, startY, 5 + p * 10);
          } else if (this.boss.laserState === 'FIRING') {
            const flicker = 0.88 + 0.12 * Math.sin(this.sceneAge * 55);
            const hw = beam.halfWidth * flicker;
            // Multi-layer vertical plasma laser
            this.telegraphGfx.fillStyle(0xff2e43, 0.35);
            this.telegraphGfx.fillRect(bx - hw * 1.35, startY, hw * 2.7, beamLen);
            this.telegraphGfx.fillStyle(0xffb703, 0.68);
            this.telegraphGfx.fillRect(bx - hw * 0.88, startY, hw * 1.76, beamLen);
            this.telegraphGfx.fillStyle(0xffffff, 0.96);
            this.telegraphGfx.fillRect(bx - hw * 0.42, startY, hw * 0.84, beamLen);
            // Muzzle flare
            this.telegraphGfx.fillStyle(0xfff3b0, 0.9);
            this.telegraphGfx.fillCircle(bx, startY, hw * 1.15);

            // Player hit check inside vertical laser corridor
            if (
              this.player.alive &&
              this.player.y > startY - 10 &&
              Math.abs(this.player.x - bx) <= beam.halfWidth * 0.9 + this.player.coreRadius
            ) {
              this.damagePlayer(28);
            }
          }
        }
      }
    }

    // 5. Collisions: Player Bullets vs Enemies & Boss Parts / Exposed Hull
    for (const b of this.pools.playerBullets) {
      if (!b.active) continue;
      let consumed = false;

      for (const e of this.pools.enemies) {
        if (!e.active || e.invulnerable) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const r = b.radius + e.hitRadius;
        if (dx * dx + dy * dy <= r * r) {
          const res = e.takeDamage(b.damage, b.armorPiercing);
          if (!res.ignored) {
            this.pools.spawnSpark(b.x, b.y, res.wasHeavyRicochet);
            audioManager.playHit(res.wasHeavyRicochet);
            b.deactivate();
            consumed = true;
            if (res.killed) {
              this.handleEnemyKilled(e.x, e.y, e.isGround, e.starDrop, e.formationId, e.archetype);
            }
            break;
          }
        }
      }

      if (!consumed && this.boss.active) {
        if (this.boss.hullExposed) {
          // Phase 2: Direct hits on the exposed Boss hull core (localized smoke + upward debris)
          const dx = b.x - this.boss.x;
          const dy = b.y - this.boss.y;
          const r = b.radius + this.boss.hullHitRadius;
          if (dx * dx + dy * dy <= r * r) {
            const res = this.boss.damageHull(b.damage, b.x, b.y);
            this.pools.spawnSpark(b.x, b.y, false);
            this.pools.spawnHullDebris(b.x, b.y);
            audioManager.playHit(false);
            b.deactivate();
            if (res.bossDefeated) {
              this.handleBossDefeated();
            }
            this.emitHud();
          }
        } else {
          for (const p of this.boss.parts) {
            if (p.destroyed) continue;
            const pos = this.boss.getPartWorldPos(p);
            const dx = b.x - pos.x;
            const dy = b.y - pos.y;
            const r = b.radius + p.hitRadius;
            if (dx * dx + dy * dy <= r * r) {
              const res = this.boss.damagePart(p, b.damage, b.armorPiercing);
              this.pools.spawnSpark(b.x, b.y, res.ricochet);
              audioManager.playHit(res.ricochet);
              b.deactivate();
              if (res.partDestroyed) {
                this.pools.spawnExplosion(pos.x, pos.y, true);
                audioManager.playExplosion(true);
                this.hitstopTimer = 0.035;
                this.actionCam.shake(180, 0.01);
                for (let k = 0; k < 5; k++) this.pools.spawnStar(pos.x, pos.y, 1);
                this.game.events.emit('hud:banner', L(`${p.id} DESTROYED!`, `炮台已摧毁！`));
              }
              if (res.phase2Started) {
                this.handleBossPhase2Started();
              } else if (res.bossDefeated) {
                this.handleBossDefeated();
              }
              this.emitHud();
              break;
            }
          }
        }
      }
    }

    // 6. Collisions: Enemy Bullets & Air Enemies vs Player
    if (this.player.alive) {
      for (const b of this.pools.enemyBullets) {
        if (!b.active) continue;
        const dx = b.x - this.player.x;
        const dy = b.y - this.player.y;
        const r = b.radius + this.player.coreRadius;
        if (dx * dx + dy * dy <= r * r) {
          b.deactivate();
          this.damagePlayer(22);
        }
      }

      for (const e of this.pools.enemies) {
        if (!e.active || e.isGround) continue;
        const dx = e.x - this.player.x;
        const dy = e.y - this.player.y;
        const r = e.hitRadius * 0.7 + this.player.coreRadius;
        if (dx * dx + dy * dy <= r * r) {
          this.damagePlayer(30);
        }
      }
    }

    // 6.5 Volcano Falling Magma Rock Hazard (Stage 7)
    if (this.stageDef.hasVolcanoRocks && this.player.alive) {
      if (!this.magmaRock.active) {
        this.volcanoRockTimer -= dtSec;
        if (this.volcanoRockTimer <= 0) {
          this.magmaRock.active = true;
          this.magmaRock.x = Phaser.Math.Clamp(this.player.x + (Math.random() - 0.5) * 90, 65, GAME_WIDTH - 65);
          this.magmaRock.y = Phaser.Math.Clamp(this.player.y + (Math.random() - 0.5) * 90, 140, GAME_HEIGHT - 120);
          this.magmaRock.timer = 1.05;
          audioManager.playTelegraph();
        }
      } else {
        this.magmaRock.timer -= dtSec;
        const prog = 1 - Math.max(0, this.magmaRock.timer / 1.05);
        this.telegraphGfx.lineStyle(2.5, 0xff6b35, 0.85);
        this.telegraphGfx.strokeCircle(this.magmaRock.x, this.magmaRock.y, this.magmaRock.radius);
        this.telegraphGfx.fillStyle(0xd9480f, 0.16 + prog * 0.24);
        this.telegraphGfx.fillCircle(this.magmaRock.x, this.magmaRock.y, this.magmaRock.radius * prog);
        if (this.magmaRock.timer <= 0) {
          this.magmaRock.active = false;
          this.volcanoRockTimer = 2.9;
          this.pools.spawnExplosion(this.magmaRock.x, this.magmaRock.y, true);
          this.pools.spawnCrater(this.magmaRock.x, this.magmaRock.y);
          audioManager.playExplosion(true);
          this.actionCam.shake(180, 0.01);
          const dx = this.player.x - this.magmaRock.x;
          const dy = this.player.y - this.magmaRock.y;
          if (dx * dx + dy * dy <= (this.magmaRock.radius + this.player.coreRadius) ** 2) {
            this.damagePlayer(26);
          }
        }
      }
    }

    // 7. Update Rescue Pilots (pulsing radar ring + SOS arrow + percentage label + floating popup)
    const hoistDuration = saveManager.isCardEquipped('sky_medic') ? 0.7 : 1.2;
    let rescueLabelIdx = 0;
    let incomingSosX: number | null = null;
    for (const r of this.pools.rescues) {
      if (!r.active) continue;
      const status = r.update(dtSec, this.player.x, this.player.y, this.player.alive, hoistDuration);
      if (status === 'rescued') {
        activeRun.rescuesSaved++;
        activeRun.starsCollected += 25;
        this.player.heal(20);
        audioManager.playSkill();
        this.spawnFloatingLabel(this.player.x, this.player.y - 26, '+25 ★  +20 HP', '#95d5b2');
        this.game.events.emit('hud:banner', L('ALLY RESCUED! +25 ★  +20 HP', '友军营救成功！+25 ★  +20 HP'));
        this.emitHud();
      } else if (r.active) {
        if (r.y < 150 && incomingSosX === null) {
          incomingSosX = r.x;
        }
        // Double pulsing radar ring
        const pulseWave = (this.sceneAge * 1.4) % 1;
        this.telegraphGfx.lineStyle(1.5, 0x52b788, 0.52);
        this.telegraphGfx.strokeCircle(r.x, r.y, r.hoistRadius);
        this.telegraphGfx.lineStyle(1.5, 0x95d5b2, (1 - pulseWave) * 0.65);
        this.telegraphGfx.strokeCircle(r.x, r.y, 18 + pulseWave * (r.hoistRadius - 14));

        if (r.hoistProgress > 0) {
          this.telegraphGfx.fillStyle(0x52b788, 0.16);
          this.telegraphGfx.fillCircle(r.x, r.y, r.hoistRadius);
          this.telegraphGfx.lineStyle(4.5, 0x74c69d, 0.98);
          this.telegraphGfx.beginPath();
          this.telegraphGfx.arc(
            r.x,
            r.y,
            32,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * r.hoistProgress,
            false
          );
          this.telegraphGfx.strokePath();
        }

        const lbl = this.rescueLabels[rescueLabelIdx++];
        if (lbl) {
          const pct = Math.round(r.hoistProgress * 100);
          lbl
            .setPosition(Math.round(r.x), Math.round(r.y - 24))
            .setText(r.hoistProgress > 0 ? L(`HOIST ${pct}%`, `营救 ${pct}%`) : 'SOS')
            .setColor(r.hoistProgress > 0 ? '#ffd166' : '#95d5b2')
            .setVisible(true);
        }
      }
    }
    for (let i = rescueLabelIdx; i < this.rescueLabels.length; i++) {
      this.rescueLabels[i].setVisible(false);
    }
    if (incomingSosX !== null) {
      const blink = Math.floor(this.sceneAge * 6) % 2 === 0 ? 1 : 0.45;
      this.sosArrowText
        .setPosition(Math.round(Phaser.Math.Clamp(incomingSosX, 74, GAME_WIDTH - 74)), 76)
        .setAlpha(blink)
        .setVisible(true);
    } else {
      this.sosArrowText.setVisible(false);
    }

    // 8. Update Power-Up Drops
    for (const p of this.pools.powerUps) {
      if (!p.active) continue;
      const picked = p.update(dtSec, this.player.x, this.player.y, this.player.alive);
      if (picked === 'overdrive') {
        this.player.grantOverdrive(6.0);
        this.spawnFloatingLabel(this.player.x, this.player.y - 26, L('⚡ OVERDRIVE 6s', '⚡ 过载射速 6s'), '#ffd166');
        this.game.events.emit('hud:banner', L('⚡ OVERDRIVE ACTIVE! (6s)', '⚡ 过载射速激活！(6s)'));
        this.emitHud();
      } else if (picked === 'repair') {
        this.player.heal(Math.round(this.player.maxHp * 0.25));
        audioManager.playStarPickup();
        this.spawnFloatingLabel(
          this.player.x,
          this.player.y - 26,
          L('🔧 REPAIR +25% HP', '🔧 紧急维修 +25% HP'),
          '#95d5b2'
        );
        this.game.events.emit('hud:banner', L('🔧 EMERGENCY REPAIR +25% HP', '🔧 紧急维修 +25% HP'));
        this.emitHud();
      } else if (picked === 'wingman') {
        this.player.grantWingmen(10.0);
        this.spawnFloatingLabel(this.player.x, this.player.y - 26, L('✈ WINGMEN 10s', '✈ 僚机支援 10s'), '#90e0ef');
        this.game.events.emit('hud:banner', L('✈ ALLIED WINGMEN INBOUND! (10s)', '✈ 协约国僚机编队支援！(10s)'));
        this.emitHud();
      }
    }

    // Periodic 10Hz HUD sync when active buff countdowns or final enemy cleanup are active
    if (
      this.player.shieldTimer > 0 ||
      this.player.overdriveTimer > 0 ||
      this.player.wingmanTimer > 0 ||
      (this.totalWavesInPhase > 0 && this.wavesSpawned >= this.totalWavesInPhase && !this.phaseTransitioning)
    ) {
      this.hudSyncAccum += rawDtSec;
      if (this.hudSyncAccum >= 0.1) {
        this.hudSyncAccum = 0;
        this.emitHud();
      }
    } else if (this.hudSyncAccum > 0) {
      this.hudSyncAccum = 0;
      this.emitHud();
    }

    // 9. Update Magnetic Stars
    let starsGained = 0;
    for (const s of this.pools.stars) {
      if (!s.active) continue;
      if (s.update(dtSec, this.player.x, this.player.y, this.player.magnetRadius)) {
        starsGained += s.value;
        audioManager.playStarPickup();
      }
    }
    if (starsGained > 0) {
      activeRun.starsCollected += starsGained;
      this.emitHud();
    }

    // 9.5 Update Dropping Aerial Bombs & Expanding 3s Nuclear Blasts
    this.updateNukeBlasts(dtSec);

    // 10. Update Pooled VFX & Craters + Debug Overlays
    this.pools.updateVfxAndCraters(dtSec, this.terrainScrollSpeed);
    this.renderDebugOverlays();
  }

  private damagePlayer(amount: number): void {
    const diff = DIFFICULTY_MULT[activeRun.difficulty] ?? DIFFICULTY_MULT.normal;
    const scaledAmount = Math.max(1, Math.round(amount * diff.playerDamageMult));
    const hurt = this.player.takeDamage(scaledAmount);
    if (hurt) {
      activeRun.tookDamage = true;
      this.combo = 0;
      this.actionCam.shake(180, 0.012);
      this.worldCam.shake(180, 0.012);
      if (!this.player.alive) {
        this.pools.spawnExplosion(this.player.x, this.player.y, true);
        this.triggerLightFlash(this.player.x, this.player.y, 320, 0xff4d2e, 0.6);
        audioManager.setSlowMoFilter(false);
        this.game.events.emit('hud:splash', {
          title: L('GAME OVER', '战机坠毁'),
          subtitle: L('Aircraft down · Returning to debriefing', '战机坠毁 · 正在返回战术复盘'),
          tone: 'gameover',
          durationMs: 950,
        });
        this.time.delayedCall(1100, () => {
          this.game.events.emit('hud:gameover', {
            stars: activeRun.starsCollected,
            phase: activeRun.currentPhase,
          });
        });
      }
    }
    this.emitHud();
  }

  private renderDebugOverlays(): void {
    this.debugGfx.clear();
    let labelIdx = 0;

    if (tuning.showHitboxes) {
      if (this.player.alive) {
        this.debugGfx.lineStyle(2, 0x00ff88, 1);
        this.debugGfx.strokeRect(
          this.player.x - this.player.coreRadius,
          this.player.y - this.player.coreRadius,
          this.player.coreRadius * 2,
          this.player.coreRadius * 2
        );
        this.debugGfx.lineStyle(1, 0xffd166, 0.55);
        this.debugGfx.strokeCircle(this.player.x, this.player.y, this.player.magnetRadius);
      }

      this.debugGfx.lineStyle(1.5, 0xff4d4d, 0.85);
      for (const e of this.pools.enemies) {
        if (e.active) this.debugGfx.strokeCircle(e.x, e.y, e.hitRadius);
      }
      if (this.boss.active) {
        for (const p of this.boss.parts) {
          if (p.destroyed) continue;
          const pos = this.boss.getPartWorldPos(p);
          this.debugGfx.strokeCircle(pos.x, pos.y, p.hitRadius);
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

      for (const e of this.pools.enemies) {
        if (!e.active || labelIdx >= this.debugLabels.length) continue;
        const lbl = this.debugLabels[labelIdx++];
        lbl.setPosition(e.x, e.y - 26).setText(`${e.archetype.toUpperCase()} [${e.rig.getStateLabel()}] ${Math.ceil(e.hp)}`).setVisible(true);
      }
    }

    for (let i = labelIdx; i < this.debugLabels.length; i++) {
      this.debugLabels[i].setVisible(false);
    }
  }
}
