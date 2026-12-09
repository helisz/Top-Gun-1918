import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config/constants';
import { RENDER_DPR } from './config/render';
import { devMenu } from './debug/DevMenu';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { HangarScene } from './scenes/HangarScene';
import { HudScene } from './scenes/HudScene';
import { MenuScene } from './scenes/MenuScene';
import { MiniGameScene } from './scenes/MiniGameScene';
import { PhaseMapScene } from './scenes/PhaseMapScene';
import { StageSelectScene } from './scenes/StageSelectScene';

devMenu.init();

const backingWidth = Math.round(GAME_WIDTH * RENDER_DPR);
const backingHeight = Math.round(GAME_HEIGHT * RENDER_DPR);

/**
 * Hybrid Crisp-UI + Sharp-Pixel-Art Phaser 3 configuration:
 * - Backing canvas scales by RENDER_DPR (up to 2x = 1080x1920) while each scene camera
 *   zooms by RENDER_DPR so logical coordinates stay 540x960.
 * - pixelArt is false globally so UI Text textures can use LINEAR filtering at up to 3x resolution;
 *   every game-world pixel texture explicitly uses FilterMode.NEAREST in TextureFactory.
 */
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: backingWidth,
  height: backingHeight,
  backgroundColor: '#141210',
  pixelArt: false,
  antialias: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: backingWidth,
    height: backingHeight,
  },
  render: {
    powerPreference: 'high-performance',
    pixelArt: false,
    antialias: true,
    roundPixels: true,
    transparent: false,
  },
  scene: [
    BootScene,
    MenuScene,
    StageSelectScene,
    HangarScene,
    PhaseMapScene,
    MiniGameScene,
    GameScene,
    HudScene,
  ],
};

const game = new Phaser.Game(config);

game.events.once('ready', () => {
  const canvas = game.canvas;
  if (!canvas) return;

  canvas.addEventListener(
    'webglcontextlost',
    (ev) => {
      ev.preventDefault();
      game.events.emit('game:forcePause');
    },
    false
  );

  // Smoothly re-fit when folding/unfolding foldable screens or resizing
  const onViewportChange = (): void => {
    game.scale.refresh();
    const blockedLandscape = window.matchMedia(
      '(pointer: coarse) and (min-aspect-ratio: 4/3) and (max-height: 540px)'
    ).matches;
    if (blockedLandscape) {
      game.events.emit('game:forcePause');
    }
  };
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('orientationchange', onViewportChange);
});
