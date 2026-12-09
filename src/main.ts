import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config/constants';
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
  },
  render: {
    powerPreference: 'high-performance',
    pixelArt: true,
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
      game.events.emit('game:togglePause');
    },
    false
  );
});
