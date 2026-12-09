export const GAME_WIDTH = 540;
export const BASE_GAME_HEIGHT = 960;

/**
 * Dynamic logical height:
 * - On tall portrait phones (19.5:9 / 20:9 / 21:9 / 22:9), expands height (up to 1440)
 *   to match the exact visualViewport aspect ratio -> zero top/bottom black bars.
 * - On standard 9:16, foldable square inner screens, or desktop, locks to 960
 *   so the vertical game stays centered with clean left/right black bars.
 */
function computeResponsiveHeight(): number {
  if (typeof window === 'undefined') return BASE_GAME_HEIGHT;
  const container = typeof document !== 'undefined' ? document.getElementById('game-container') : null;
  const vv = window.visualViewport;
  const w = container?.clientWidth || vv?.width || window.innerWidth || GAME_WIDTH;
  const h = container?.clientHeight || vv?.height || window.innerHeight || BASE_GAME_HEIGHT;
  const aspect = w / Math.max(h, 1);
  if (aspect < GAME_WIDTH / BASE_GAME_HEIGHT) {
    return Math.min(1440, Math.max(BASE_GAME_HEIGHT, Math.round(GAME_WIDTH / aspect)));
  }
  return BASE_GAME_HEIGHT;
}

export let GAME_HEIGHT = computeResponsiveHeight();

export function getGameHeight(): number {
  return GAME_HEIGHT;
}

/** Recalculates logical height when Chrome/Safari address bar collapses or foldable unfolds. */
export function syncResponsiveHeight(): boolean {
  const next = computeResponsiveHeight();
  if (Math.abs(next - GAME_HEIGHT) >= 2) {
    GAME_HEIGHT = next;
    return true;
  }
  return false;
}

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
  hd2dEnabled: boolean;
  light2dEnabled: boolean;
  bgmEnabled: boolean;
  miniGamesEnabled: boolean;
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
  hd2dEnabled: true,
  light2dEnabled: true,
  bgmEnabled: true,
  miniGamesEnabled: true,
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
