import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, tuning } from '../config/constants';
import { createCrispText, DISPLAY_FONT, setupLogicalCamera } from '../config/render';
import { audioManager } from '../core/AudioManager';
import { L, toggleLang } from '../core/i18n';
import { saveManager } from '../core/SaveManager';
import { devMenu } from '../debug/DevMenu';
import { enterSceneFade, transitionToScene } from '../ui/SceneTransition';
import { createBrassButton, createBrassPanel, createBrassPill } from '../ui/VintageUi';
import { CLOUD_TEXTURE_KEYS, getTextureBaseScale, TEXTURES } from '../visuals/TextureFactory';

interface ParallaxCloud {
  sprite: Phaser.GameObjects.Image;
  speed: number;
  halfW: number;
  halfH: number;
}

interface FlybyUnit {
  kind: 'ally' | 'enemy' | 'boss';
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  prop?: Phaser.GameObjects.Image;
  propBase: number;
  propOffsetY: number;
  vx: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  baseX: number;
  age: number;
}

export class MenuScene extends Phaser.Scene {
  private bgTile!: Phaser.GameObjects.TileSprite;
  private parallaxClouds: ParallaxCloud[] = [];
  private flybyUnits: FlybyUnit[] = [];
  private flybySpawnTimer = 0;
  private flybyRoundRobin = 0;

  private heroPlane!: Phaser.GameObjects.Image;
  private heroShadow!: Phaser.GameObjects.Image;
  private heroProp!: Phaser.GameObjects.Image;
  private heroPropBase = 1;
  private propAngle = 0;

  constructor() {
    super('MenuScene');
  }

  public create(): void {
    setupLogicalCamera(this.cameras.main, true);
    enterSceneFade(this);

    const tileScale = getTextureBaseScale(this, TEXTURES.TERRAIN_TILE);
    this.bgTile = this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, TEXTURES.TERRAIN_TILE)
      .setTileScale(tileScale)
      .setTint(tileScale < 1 ? 0xd9d2c5 : 0x9a8f7a)
      .setDepth(0);

    // 3-Layer Non-Overlapping Parallax Clouds (5 organic Ghibli shapes, varied fixed alphas)
    this.parallaxClouds = [];
    const availClouds = CLOUD_TEXTURE_KEYS.filter((k) => this.textures.exists(k));
    const cloudPool = availClouds.length > 0 ? availClouds : [TEXTURES.CLOUD];
    const cloudSlots: Array<{ speed: number; scale: number; alpha: number; depth: number; yBand: number }> = [
      { speed: 34, scale: 1.05, alpha: 0.28, depth: 2, yBand: 80 },
      { speed: 38, scale: 1.15, alpha: 0.34, depth: 2, yBand: 420 },
      { speed: 42, scale: 1.0, alpha: 0.3, depth: 2, yBand: 760 },
      { speed: 68, scale: 1.18, alpha: 0.48, depth: 5, yBand: 230 },
      { speed: 76, scale: 1.12, alpha: 0.56, depth: 5, yBand: 590 },
      { speed: 118, scale: 1.24, alpha: 0.22, depth: 18, yBand: 910 },
    ];
    cloudSlots.forEach((slot, idx) => {
      const key = cloudPool[(idx + Math.floor(Math.random() * cloudPool.length)) % cloudPool.length];
      const base = getTextureBaseScale(this, key);
      const s = slot.scale * base;
      const c = this.add
        .image(GAME_WIDTH / 2, slot.yBand, key)
        .setScale(s)
        .setAlpha(slot.alpha)
        .setDepth(slot.depth);
      const entry: ParallaxCloud = {
        sprite: c,
        speed: slot.speed,
        halfW: Math.max(60, c.displayWidth * 0.44),
        halfH: Math.max(40, c.displayHeight * 0.44),
      };
      this.placeCloudNonOverlapping(entry, slot.yBand);
      this.parallaxClouds.push(entry);
    });

    // Live Aerial Flyby Parade (2-3 aircraft cruising simultaneously: Allies, Axis Enemies & Boss Airships)
    this.flybyUnits = [];
    this.flybySpawnTimer = 0.6;
    this.flybyRoundRobin = Math.floor(Math.random() * 3);
    // Pre-populate 3 well-spaced aircraft already cruising across the sky on scene load
    this.spawnFlybyUnit('ally', GAME_HEIGHT * 0.68, 110);
    this.spawnFlybyUnit('enemy', GAME_HEIGHT * 0.28, GAME_WIDTH - 105);
    this.spawnFlybyUnit('boss', GAME_HEIGHT * 0.08, GAME_WIDTH * 0.48);

    // Warm twilight veil + soft feathered diagonal HD-2D God Rays
    const veil = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x16120e, 0.36)
      .setDepth(20);
    const rays = this.add.graphics().setDepth(21);
    const drawSoftShaft = (topL: number, topR: number, botL: number, botR: number) => {
      for (const l of [
        { expand: 42, alpha: 0.014 },
        { expand: 18, alpha: 0.022 },
        { expand: 0, alpha: 0.028 },
      ]) {
        rays.fillStyle(0xffd98a, l.alpha);
        rays.beginPath();
        rays.moveTo(topL - l.expand, -10);
        rays.lineTo(topR + l.expand, -10);
        rays.lineTo(botR + l.expand * 1.2, GAME_HEIGHT + 10);
        rays.lineTo(botL - l.expand * 1.2, GAME_HEIGHT + 10);
        rays.closePath();
        rays.fillPath();
      }
    };
    drawSoftShaft(-30, 120, 240, 390);
    drawSoftShaft(220, 340, GAME_WIDTH - 60, GAME_WIDTH + 90);

    // Top-right Language Switcher Button (Default: English -> tap to switch to Chinese)
    createBrassButton(
      this,
      GAME_WIDTH - 68,
      48,
      104,
      36,
      L('🌐 中文', '🌐 EN'),
      'dark',
      () => {
        toggleLang();
        transitionToScene(this, 'MenuScene', undefined, { fadeMs: 110 });
      },
      '14px'
    ).container.setDepth(30);

    // Vintage brass emblem frame for Title
    createBrassPanel(this, GAME_WIDTH / 2, 195, 420, 188, {
      fill: 0x1d1915,
      border: 0xd4a359,
      alpha: 0.9,
    }).setDepth(30);

    const title = createCrispText(this, GAME_WIDTH / 2, 184, 'TOP-GUN\n1918', {
      fontFamily: DISPLAY_FONT,
      fontSize: '76px',
      color: '#f7e7c6',
      align: 'center',
      stroke: '#241a10',
      strokeThickness: 8,
      lineSpacing: -10,
    })
      .setOrigin(0.5)
      .setDepth(31)
      .setInteractive({ useHandCursor: true });

    title.on('pointerdown', () => devMenu.registerSecretTap());

    createBrassPill(
      this,
      GAME_WIDTH / 2,
      274,
      360,
      28,
      L('1918 HD-2D  •  8 BIOMES  •  5-PHASE CAMPAIGN', '1918 HD-2D  •  8 大地貌  •  5 阶段战役'),
      '#ffd166',
      '12px'
    ).container.setDepth(31);

    // Center Hero Showcase (uses player's currently selected aircraft + properly scaled propeller!)
    const selectedPlaneId = saveManager.get().selectedPlane;
    const heroKey =
      selectedPlaneId === 'spad' && this.textures.exists(TEXTURES.SPAD_LEVEL)
        ? TEXTURES.SPAD_LEVEL
        : selectedPlaneId === 'bristol' && this.textures.exists(TEXTURES.BRISTOL_LEVEL)
          ? TEXTURES.BRISTOL_LEVEL
          : TEXTURES.PLAYER_LEVEL;
    const playerBase = getTextureBaseScale(this, heroKey);
    const shadowBase = getTextureBaseScale(this, TEXTURES.SHADOW_PLANE);
    this.heroPropBase = getTextureBaseScale(this, TEXTURES.PROPELLER) * 1.45;

    this.heroShadow = this.add
      .image(GAME_WIDTH / 2 + 24, 412, TEXTURES.SHADOW_PLANE)
      .setScale(1.45 * shadowBase)
      .setAlpha(0.38)
      .setDepth(28);
    this.heroPlane = this.add
      .image(GAME_WIDTH / 2, 392, heroKey)
      .setScale(1.65 * playerBase)
      .setDepth(29);
    this.heroProp = this.add
      .image(GAME_WIDTH / 2, 355, TEXTURES.PROPELLER)
      .setScale(this.heroPropBase)
      .setDepth(30);

    // Primary Brass Buttons
    createBrassButton(
      this,
      GAME_WIDTH / 2,
      534,
      320,
      68,
      L('CAMPAIGN · SELECT STAGE ▶', '战役出击 · 战区选关 ▶'),
      'crimson',
      () => {
        audioManager.playSkill();
        if (tuning.bgmEnabled) audioManager.setBgmMode('menu');
        transitionToScene(this, 'StageSelectScene');
      },
      '20px'
    ).container.setDepth(32);

    createBrassButton(
      this,
      GAME_WIDTH / 2,
      622,
      320,
      58,
      L(`ALLIED HANGAR  (★ ${saveManager.get().stars})`, `协约国机库  (★ ${saveManager.get().stars})`),
      'slate',
      () => {
        audioManager.playStarPickup();
        if (tuning.bgmEnabled) audioManager.setBgmMode('menu');
        transitionToScene(this, 'HangarScene', { returnTo: 'MenuScene' });
      },
      '18px'
    ).container.setDepth(32);

    // Compact brass control briefing card
    createBrassPanel(this, GAME_WIDTH / 2, 742, 426, 106, {
      fill: 0x1a1713,
      border: 0x7d6b4e,
      alpha: 0.84,
      rivets: false,
    }).setDepth(30);

    createCrispText(
      this,
      GAME_WIDTH / 2,
      742,
      L(
        '• Hold & drag anywhere to steer (auto-fire)\n• Release for 0.25x Slow-Mo + quick Bomb / Shield\n• Two-finger tap / Spacebar: Deploy Aerial Bomb',
        '• 单指按住任意位置拖拽（自动开火）\n• 松手触发 0.25x 子弹时间 + 快捷航弹/护盾\n• 双指点击 / 空格键：立即释放高爆航弹'
      ),
      {
        fontFamily: 'sans-serif',
        fontSize: '13px',
        color: '#dfd5c0',
        align: 'center',
        lineSpacing: 8,
      }
    )
      .setOrigin(0.5)
      .setDepth(31);

    const ver = createCrispText(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT - 38,
      L(
        'v1.0.0 HD-2D  (Tap title or here 5x to toggle Dev Mode)',
        'v1.0.0 HD-2D  (连点标题或此处 5 次开启/关闭开发者模式)'
      ),
      {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#a39780',
      }
    )
      .setOrigin(0.5)
      .setDepth(31)
      .setInteractive({ useHandCursor: true });

    ver.on('pointerdown', () => devMenu.registerSecretTap());

    const onResize = (): void => {
      setupLogicalCamera(this.cameras.main, true);
      this.bgTile.setPosition(GAME_WIDTH / 2, GAME_HEIGHT / 2).setSize(GAME_WIDTH, GAME_HEIGHT);
      veil.setPosition(GAME_WIDTH / 2, GAME_HEIGHT / 2).setSize(GAME_WIDTH, GAME_HEIGHT);
      ver.setY(Math.round(GAME_HEIGHT - 38));
    };
    this.game.events.on('game:viewportResized', onResize);
    this.events.once('shutdown', () => {
      this.game.events.off('game:viewportResized', onResize);
    });
  }

  private spawnFlybyUnit(forcedKind?: 'ally' | 'enemy' | 'boss', forcedY?: number, forcedX?: number): void {
    const hasBoss = this.flybyUnits.some((u) => u.kind === 'boss');
    const cycle: Array<'ally' | 'enemy' | 'boss'> = ['ally', 'enemy', 'boss'];
    let kind: 'ally' | 'enemy' | 'boss' = forcedKind ?? cycle[this.flybyRoundRobin++ % cycle.length];
    if (kind === 'boss' && hasBoss) {
      kind = Math.random() < 0.5 ? 'ally' : 'enemy';
    }

    const pickExisting = (candidates: string[], fallback: string): string => {
      const avail = candidates.filter((k) => this.textures.exists(k));
      return avail.length > 0 ? avail[Math.floor(Math.random() * avail.length)] : fallback;
    };

    const shadowBase = getTextureBaseScale(this, TEXTURES.SHADOW_PLANE);
    const propTexBase = getTextureBaseScale(this, TEXTURES.PROPELLER);

    let key: string;
    let displayMult: number;
    let startY: number;
    let vy: number;
    let depth: number;
    let shadowScale: number;

    if (kind === 'ally') {
      key = pickExisting([TEXTURES.PLAYER_LEVEL, TEXTURES.SPAD_LEVEL, TEXTURES.BRISTOL_LEVEL], TEXTURES.PLAYER_LEVEL);
      displayMult = 0.95 + Math.random() * 0.25;
      startY = forcedY ?? GAME_HEIGHT + 85;
      vy = -(82 + Math.random() * 38);
      depth = 12;
      shadowScale = 0.95 * displayMult * shadowBase;
    } else if (kind === 'enemy') {
      key = pickExisting(
        [TEXTURES.ENEMY_FOKKER, TEXTURES.ENEMY_ALBATROS, TEXTURES.ENEMY_SUPPLY],
        TEXTURES.ENEMY_FOKKER
      );
      displayMult = 0.95 + Math.random() * 0.25;
      startY = forcedY ?? -85;
      vy = 76 + Math.random() * 36;
      depth = 11;
      shadowScale = 0.9 * displayMult * shadowBase;
    } else {
      key = pickExisting(
        [
          TEXTURES.BOSS_HULL,
          TEXTURES.BOSS_HULL_TWIN_ZEPPELIN,
          TEXTURES.BOSS_HULL_FURNACE,
          TEXTURES.BOSS_HULL_SUPER_ZEPPELIN,
        ],
        TEXTURES.BOSS_HULL
      );
      displayMult = 0.48;
      startY = forcedY ?? -160;
      vy = 30 + Math.random() * 14;
      depth = 8;
      shadowScale = 2.6 * shadowBase;
    }

    // Pick an X lane separated from other active flyby units
    let x = forcedX ?? (kind === 'boss' ? 140 + Math.random() * (GAME_WIDTH - 280) : 66 + Math.random() * (GAME_WIDTH - 132));
    if (forcedX === undefined && this.flybyUnits.length > 0) {
      for (let tries = 0; tries < 5; tries++) {
        const cand = kind === 'boss' ? 140 + Math.random() * (GAME_WIDTH - 280) : 66 + Math.random() * (GAME_WIDTH - 132);
        if (this.flybyUnits.every((u) => Math.abs(u.sprite.x - cand) > 95)) {
          x = cand;
          break;
        }
      }
    }

    const baseScale = getTextureBaseScale(this, key);
    const shadow = this.add
      .image(x + 22, startY + 28, TEXTURES.SHADOW_PLANE)
      .setScale(shadowScale)
      .setAlpha(kind === 'boss' ? 0.26 : 0.34)
      .setDepth(depth - 1);

    const sprite = this.add
      .image(x, startY, key)
      .setScale(baseScale * displayMult)
      .setAlpha(kind === 'boss' ? 0.88 : 0.96)
      .setDepth(depth);

    let prop: Phaser.GameObjects.Image | undefined;
    const propBase = propTexBase * displayMult;
    const propOffsetY = kind === 'ally' ? -22 * displayMult : 0;
    if (kind === 'ally') {
      prop = this.add
        .image(x, startY + propOffsetY, TEXTURES.PROPELLER)
        .setScale(propBase)
        .setDepth(depth + 1);
    }

    this.flybyUnits.push({
      kind,
      sprite,
      shadow,
      prop,
      propBase,
      propOffsetY,
      vx: (Math.random() - 0.5) * 14,
      vy,
      swayAmp: kind === 'boss' ? 16 : 22 + Math.random() * 16,
      swayFreq: kind === 'boss' ? 0.55 : 1.1 + Math.random() * 0.5,
      baseX: x,
      age: Math.random() * 3,
    });
  }

  private placeCloudNonOverlapping(target: ParallaxCloud, startY: number): void {
    let bestX = 60 + Math.random() * (GAME_WIDTH - 120);
    let bestY = startY;
    for (let attempt = 0; attempt < 18; attempt++) {
      const candX = 40 + Math.random() * (GAME_WIDTH - 80);
      const candY = startY - Math.floor(attempt / 6) * 95;
      const overlaps = this.parallaxClouds.some((other) => {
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

  public update(_time: number, delta: number): void {
    const dtSec = Math.min(delta / 1000, 0.05);
    this.bgTile.tilePositionY -= dtSec * 44;

    // 3-layer non-overlapping parallax cloud scrolling
    for (const c of this.parallaxClouds) {
      c.sprite.y += dtSec * c.speed;
      if (c.sprite.y > GAME_HEIGHT + c.halfH + 60) {
        this.placeCloudNonOverlapping(c, -(c.halfH + 50));
      }
    }

    // Center hero plane bobbing + properly scaled spinning propeller
    const bob = Math.sin(performance.now() * 0.003) * 7;
    this.heroPlane.y = Math.round(392 + bob);
    this.heroShadow.y = Math.round(412 + bob);
    this.heroProp.y = Math.round(355 + bob);
    this.propAngle += delta * 0.05;
    const spin = 0.35 + Math.abs(Math.sin(this.propAngle)) * 0.72;
    this.heroProp.setScale(spin * this.heroPropBase, this.heroPropBase * 0.85);

    // Update 2-3 simultaneous flyby aircraft (Allied heroes, Axis enemies, Boss airships)
    for (let i = this.flybyUnits.length - 1; i >= 0; i--) {
      const u = this.flybyUnits[i];
      u.age += dtSec;
      u.baseX += u.vx * dtSec;
      const nx = Phaser.Math.Clamp(u.baseX + Math.sin(u.age * u.swayFreq) * u.swayAmp, 44, GAME_WIDTH - 44);
      const ny = u.sprite.y + u.vy * dtSec;
      u.sprite.setPosition(nx, ny);
      u.shadow.setPosition(nx + 22, ny + 28);
      if (u.prop) {
        u.prop.setPosition(nx, ny + u.propOffsetY);
        u.prop.setScale(spin * u.propBase, u.propBase * 0.85);
      }

      const offscreen = u.vy < 0 ? ny < -180 : ny > GAME_HEIGHT + 220;
      if (offscreen) {
        u.sprite.destroy();
        u.shadow.destroy();
        u.prop?.destroy();
        this.flybyUnits.splice(i, 1);
      }
    }

    // Keep 2 to 3 aircraft cruising simultaneously on the title screen
    this.flybySpawnTimer -= dtSec;
    if (this.flybyUnits.length < 2 || (this.flybyUnits.length < 3 && this.flybySpawnTimer <= 0)) {
      this.spawnFlybyUnit();
      this.flybySpawnTimer = 1.4 + Math.random() * 1.4;
    }
  }
}
