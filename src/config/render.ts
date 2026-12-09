import Phaser from 'phaser';
import { GAME_WIDTH, getGameHeight } from './constants';

/**
 * Physical backing-store DPR for the WebGL canvas.
 * Capped at 2 to give true Retina clarity (1080x1920+) without overheating 3x mobile GPUs.
 */
export const RENDER_DPR = Math.min(window.devicePixelRatio || 1, 2);

/**
 * Rasterization resolution for Phaser.GameObjects.Text.
 * Up to 3x so CJK & small HUD labels stay crisp on iPhone Pro / high-DPI Android displays.
 */
export const UI_TEXT_RESOLUTION = Math.min(window.devicePixelRatio || 1, 3);

/**
 * Configures a scene camera so logical coordinates stay strictly [0..540] x [0..getGameHeight()]
 * while rendering into the high-DPR canvas.
 */
export function setupLogicalCamera(
  cam: Phaser.Cameras.Scene2D.Camera,
  roundPixels = true
): Phaser.Cameras.Scene2D.Camera {
  cam.setZoom(RENDER_DPR);
  cam.centerOn(GAME_WIDTH / 2, getGameHeight() / 2);
  cam.roundPixels = roundPixels;
  return cam;
}

/** Converts a Phaser pointer's canvas-space coordinate into logical [0..540] x [0..960]. */
export function toLogicalPoint(pointer: Phaser.Input.Pointer): { x: number; y: number } {
  return {
    x: pointer.x / RENDER_DPR,
    y: pointer.y / RENDER_DPR,
  };
}

/**
 * Creates a crisp, DPR-aware UI Text object:
 * - Integer-snapped coordinates (Math.round) to prevent sub-pixel blur
 * - High-DPR text resolution (up to 3x)
 * - LINEAR texture filter so glyphs remain smooth while pixel-art sprites stay NEAREST
 */
export function createCrispText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string | string[],
  style: Phaser.Types.GameObjects.Text.TextStyle = {}
): Phaser.GameObjects.Text {
  const txt = scene.add.text(Math.round(x), Math.round(y), text, {
    ...style,
    resolution: UI_TEXT_RESOLUTION,
  });
  txt.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return txt;
}

/** Expressive vintage display typeface (Google Fonts Jersey 15) with crisp CJK fallback. */
export const DISPLAY_FONT = '"Jersey 15", "Noto Sans SC", sans-serif';

/** Ensures Jersey 15 and any custom fonts finish loading before UI scenes render text. */
export async function waitForFontsReady(): Promise<void> {
  if (typeof document !== 'undefined' && 'fonts' in document && document.fonts) {
    try {
      const loadJersey = document.fonts.load('400 48px "Jersey 15"');
      const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, 1800));
      await Promise.race([Promise.all([loadJersey, document.fonts.ready]).then(() => undefined), timeout]);
    } catch {
      // Proceed even if offline or font loading fails
    }
  }
}
