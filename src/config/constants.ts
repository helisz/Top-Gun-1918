export const GAME_WIDTH = 540;
export const BASE_GAME_HEIGHT = 960;

/**
 * Responsive logical height:
 * - On tall portrait phones (e.g. 19.5:9 / 20:9 / 21:9), expands height (up to 1280)
 *   to fill 100% of the screen vertically with zero top/bottom black bars.
 * - On standard 9:16, foldable square inner screens, or desktop, stays at 960
 *   so Phaser.Scale.FIT centers the vertical game with left/right black bars.
 */
function computeResponsiveHeight(): number {
  if (typeof window === 'undefined') return BASE_GAME_HEIGHT;
  const w = window.innerWidth || GAME_WIDTH;
  const h = window.innerHeight || BASE_GAME_HEIGHT;
  const aspect = w / Math.max(h, 1);
  if (aspect < GAME_WIDTH / BASE_GAME_HEIGHT) {
    return Math.min(1280, Math.max(BASE_GAME_HEIGHT, Math.round(GAME_WIDTH / aspect)));
  }
  return BASE_GAME_HEIGHT;
}

export const GAME_HEIGHT = computeResponsiveHeight();

/**
 * 6-layer depth stack designed for Dual-Camera isolation (WorldCamera vs ActionCamera)
 * so Phase 5 HD-2D Tilt-Shift PostFX only blurs World layers without hurting bullet clarity.
 */
export const DEPTH = {
  GROUND_TERRAIN: 10,
  GROUND_STRUCTURES: 20,
  GROUND_CRATERS: 25,
  AIR_SHADOWS: 30,
  LOW_CLOUDS: 40,
  GROUND_ENEMIES: 45,
  TELEGRAPHS: 50,
  PICKUPS: 60,
  AIR_ENEMIES: 70,
  PLAYER: 80,
  PLAYER_BULLETS: 85,
  ENEMY_BULLETS: 90,
  VFX_PARTICLES: 95,
  LIGHT_RAYS: 100,
  DEBUG_OVERLAY: 200,
} as const;

export interface RuntimeTuning {
  dragSensitivity: number;
  slowMoScale: number;
  globalTimeScale: number;
  godMode: boolean;
  maxWeapon: boolean;
  showHitboxes: boolean;
  showRigDebug: boolean;
  showPerfHud: boolean;
}

export const tuning: RuntimeTuning = {
  dragSensitivity: 1.15,
  slowMoScale: 0.25,
  globalTimeScale: 1.0,
  godMode: false,
  maxWeapon: false,
  showHitboxes: false,
  showRigDebug: false,
  showPerfHud: true,
};

export interface SafeAreaInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Reads CSS env(safe-area-inset-*) converted into logical 540x960 game pixels. */
export function getSafeAreaInsets(canvas?: HTMLCanvasElement | null): SafeAreaInsets {
  const style = getComputedStyle(document.documentElement);
  const parsePx = (prop: string): number => {
    const val = parseFloat(style.getPropertyValue(prop));
    return Number.isFinite(val) ? val : 0;
  };
  const cssW = canvas?.clientWidth || window.innerWidth || GAME_WIDTH;
  const cssH = canvas?.clientHeight || window.innerHeight || GAME_HEIGHT;
  const scaleX = cssW / GAME_WIDTH;
  const scaleY = cssH / GAME_HEIGHT;
  return {
    top: Math.round(parsePx('--sat') / Math.max(scaleY, 0.01)),
    bottom: Math.round(parsePx('--sab') / Math.max(scaleY, 0.01)),
    left: Math.round(parsePx('--sal') / Math.max(scaleX, 0.01)),
    right: Math.round(parsePx('--sar') / Math.max(scaleX, 0.01)),
  };
}
