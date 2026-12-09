import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, tuning } from '../config/constants';
import { createCrispText, DISPLAY_FONT, setupLogicalCamera } from '../config/render';
import { audioManager } from '../core/AudioManager';
import { L, toggleLang } from '../core/i18n';
import { saveManager } from '../core/SaveManager';
import { devMenu } from '../debug/DevMenu';
import { enterSceneFade, transitionToScene } from '../ui/SceneTransition';
import { createBrassButton, createBrassPanel, createBrassPill } from '../ui/VintageUi';
import { getTextureBaseScale, TEXTURES } from '../visuals/TextureFactory';

export class MenuScene extends Phaser.Scene {
  private bgTile!: Phaser.GameObjects.TileSprite;
  private clouds: Phaser.GameObjects.Image[] = [];
  private heroPlane!: Phaser.GameObjects.Image;
  private heroProp!: Phaser.GameObjects.Image;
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
      .setTint(tileScale < 1 ? 0xd9d2c5 : 0x9a8f7a);

    // Drifting low clouds
    this.clouds = [];
    const cloudBase = getTextureBaseScale(this, TEXTURES.CLOUD);
    for (let i = 0; i < 4; i++) {
      const c = this.add
        .image(Math.random() * GAME_WIDTH, (GAME_HEIGHT / 4) * i, TEXTURES.CLOUD)
        .setScale((1.6 + Math.random() * 0.7) * cloudBase)
        .setAlpha(0.7);
      this.clouds.push(c);
    }

    // Warm twilight veil + diagonal HD-2D God Rays
    const veil = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x16120e, 0.42);
    const rays = this.add.graphics();
    rays.fillStyle(0xffd27d, 0.08);
    rays.fillTriangle(-40, 0, 170, 0, 420, GAME_HEIGHT);
    rays.fillTriangle(210, 0, 360, 0, GAME_WIDTH + 80, GAME_HEIGHT);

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
    );

    // Vintage brass emblem frame for Title
    createBrassPanel(this, GAME_WIDTH / 2, 195, 420, 188, {
      fill: 0x1d1915,
      border: 0xd4a359,
      alpha: 0.9,
    });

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
    );

    // Hero Sopwith Camel with shadow & spinning propeller
    const playerBase = getTextureBaseScale(this, TEXTURES.PLAYER_LEVEL);
    const shadowBase = getTextureBaseScale(this, TEXTURES.SHADOW_PLANE);
    const propBase = getTextureBaseScale(this, TEXTURES.PROPELLER);
    this.add
      .image(GAME_WIDTH / 2 + 24, 412, TEXTURES.SHADOW_PLANE)
      .setScale(1.55 * shadowBase)
      .setAlpha(0.4);
    this.heroPlane = this.add
      .image(GAME_WIDTH / 2, 392, TEXTURES.PLAYER_LEVEL)
      .setScale(1.9 * playerBase);
    this.heroProp = this.add
      .image(GAME_WIDTH / 2, 348, TEXTURES.PROPELLER)
      .setScale(1.9 * propBase);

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
    );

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
    );

    // Compact brass control briefing card
    createBrassPanel(this, GAME_WIDTH / 2, 742, 426, 106, {
      fill: 0x1a1713,
      border: 0x7d6b4e,
      alpha: 0.84,
      rivets: false,
    });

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
    ).setOrigin(0.5);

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

  public update(_time: number, delta: number): void {
    const dtSec = delta / 1000;
    this.bgTile.tilePositionY -= dtSec * 44;
    for (const c of this.clouds) {
      c.y += dtSec * 62;
      if (c.y > GAME_HEIGHT + 90) {
        c.y = -90;
        c.x = Math.random() * GAME_WIDTH;
      }
    }
    const bob = Math.sin(performance.now() * 0.003) * 7;
    this.heroPlane.y = Math.round(392 + bob);
    this.heroProp.y = Math.round(348 + bob);
    this.propAngle += delta * 0.05;
    this.heroProp.setScale(0.7 + Math.abs(Math.sin(this.propAngle)) * 1.2, 1.9);
  }
}
