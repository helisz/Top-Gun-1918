import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config/constants';
import { devMenu } from './debug/DevMenu';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { MenuScene } from './scenes/MenuScene';

devMenu.init();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#141210',
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    zoom: Math.min(window.devicePixelRatio || 1, 2) > 1 ? 1 : 1,
  },
  render: {
    powerPreference: 'high-performance',
    pixelArt: true,
    transparent: false,
  },
  scene: [BootScene, MenuScene, GameScene, HudScene],
};

const game = new Phaser.Game(config);

// WebGL Context Loss & Restoration Guard (critical on iOS/Android backgrounding)
game.events.once('ready', () => {
  const canvas = game.canvas;
  if (!canvas) return;

  canvas.addEventListener(
    'webglcontextlost',
    (ev) => {
      ev.preventDefault();
      game.events.emit('game:togglePause');
    },
    false
  );

  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      // Textures remain cached in Phaser TextureManager; notify user via pause screen
    },
    false
  );
});
