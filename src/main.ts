import Phaser from 'phaser';
import { GAME_WIDTH, getGameHeight, syncResponsiveHeight, tuning } from './config/constants';
import { RENDER_DPR } from './config/render';
import { syncDomLocale } from './core/i18n';
import { devMenu } from './debug/DevMenu';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { HangarScene } from './scenes/HangarScene';
import { HudScene } from './scenes/HudScene';
import { MenuScene } from './scenes/MenuScene';
import { MiniGameScene } from './scenes/MiniGameScene';
import { PhaseMapScene } from './scenes/PhaseMapScene';
import { StageSelectScene } from './scenes/StageSelectScene';
import { HD2D_POSTFX_KEY, Hd2dWorldPostFx } from './visuals/Hd2dPostFx';

devMenu.init();
syncDomLocale();

try {
  const savedBgm = localStorage.getItem('topgun1918_bgm');
  if (savedBgm === '0') tuning.bgmEnabled = false;
  else if (savedBgm === '1') tuning.bgmEnabled = true;
} catch {
  // ignore storage errors
}

if ('serviceWorker' in navigator) {
  let swReloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (swReloading) return;
    swReloading = true;
    window.location.reload();
  });
}

function syncCssViewportHeight(): void {
  const vh = window.visualViewport?.height || window.innerHeight;
  if (vh > 0) {
    document.documentElement.style.setProperty('--vvh', `${Math.round(vh)}px`);
  }
}

syncCssViewportHeight();
syncResponsiveHeight();

const backingWidth = Math.round(GAME_WIDTH * RENDER_DPR);
const backingHeight = Math.round(getGameHeight() * RENDER_DPR);

/**
 * Hybrid Crisp-UI + Sharp-Pixel-Art + Dynamic Full-Bleed Phaser 3 config:
 * - Logical width stays 540; logical height dynamically expands (960..1440) on tall phones
 *   to match visualViewport aspect ratio -> zero top/bottom black bars even as Chrome/Safari
 *   address bar collapses or expands.
 * - autoCenter is NO_CENTER so CSS flexbox centers cleanly without Phaser inline margin conflicts.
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
    autoCenter: Phaser.Scale.NO_CENTER,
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
  if (game.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
    game.renderer.pipelines.addPostPipeline(HD2D_POSTFX_KEY, Hd2dWorldPostFx);
  }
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

  // Dynamically resize backing canvas when Chrome/Safari address bar toggles or foldable unfolds
  const onViewportChange = (): void => {
    syncCssViewportHeight();
    const heightChanged = syncResponsiveHeight();
    if (heightChanged) {
      const nextW = Math.round(GAME_WIDTH * RENDER_DPR);
      const nextH = Math.round(getGameHeight() * RENDER_DPR);
      // MUST use setGameSize (not resize) in Scale.FIT so displaySize updates its aspectRatio!
      game.scale.setGameSize(nextW, nextH);
      game.events.emit('game:viewportResized', { width: GAME_WIDTH, height: getGameHeight() });
    } else {
      game.scale.refresh();
    }

    const blockedLandscape = window.matchMedia(
      '(pointer: coarse) and (min-aspect-ratio: 4/3) and (max-height: 540px)'
    ).matches;
    if (blockedLandscape) {
      game.events.emit('game:forcePause');
    }
  };

  window.addEventListener('resize', onViewportChange);
  window.addEventListener('orientationchange', onViewportChange);
  window.visualViewport?.addEventListener('resize', onViewportChange);

  // Run once after initial mobile layout settles (handles Chrome initial address bar measure)
  window.setTimeout(onViewportChange, 150);
});
