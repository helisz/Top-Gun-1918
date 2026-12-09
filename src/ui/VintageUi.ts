import Phaser from 'phaser';
import { createCrispText } from '../config/render';
import { audioManager } from '../core/AudioManager';
import { triggerHaptic } from './SceneTransition';

export type BrassButtonTheme = 'crimson' | 'brass' | 'olive' | 'slate' | 'dark';

const BTN_PALETTES: Record<
  BrassButtonTheme,
  { fill: number; topHi: number; border: number; inner: number; text: string }
> = {
  crimson: { fill: 0x9e3622, topHi: 0xc9543c, border: 0xe6c27a, inner: 0x6b2012, text: '#fff7e6' },
  brass: { fill: 0x8a6523, topHi: 0xb88b37, border: 0xffe099, inner: 0x573e12, text: '#fffaf0' },
  olive: { fill: 0x32523a, topHi: 0x487353, border: 0xa8d5b5, inner: 0x1e3323, text: '#f4fff7' },
  slate: { fill: 0x2c3845, topHi: 0x405063, border: 0xc9b99b, inner: 0x1a222b, text: '#f4e4c1' },
  dark: { fill: 0x24201c, topHi: 0x38322c, border: 0x8c7b60, inner: 0x141210, text: '#dcd3c0' },
};

export interface BrassPanelOptions {
  fill?: number;
  border?: number;
  innerBorder?: number;
  alpha?: number;
  rivets?: boolean;
  shadow?: boolean;
}

/**
 * Draws a riveted 1918 vintage aviation / brass-trimmed military panel.
 * Replaces bare add.rectangle() placeholders with beveled depth, corner rivets & top specular edge.
 */
export function createBrassPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: BrassPanelOptions = {}
): Phaser.GameObjects.Graphics {
  const rx = Math.round(x - w / 2);
  const ry = Math.round(y - h / 2);
  const fill = opts.fill ?? 0x221e1a;
  const border = opts.border ?? 0xc9a35e;
  const innerBorder = opts.innerBorder ?? 0x4f4332;
  const alpha = opts.alpha ?? 0.94;
  const rivets = opts.rivets ?? true;
  const shadow = opts.shadow ?? true;

  const g = scene.add.graphics();

  if (shadow) {
    g.fillStyle(0x000000, 0.42);
    g.fillRoundedRect(rx + 4, ry + 6, w, h, 8);
  }

  // Main body
  g.fillStyle(fill, alpha);
  g.fillRoundedRect(rx, ry, w, h, 8);

  // Subtle top bevel highlight
  g.fillStyle(0xffffff, 0.06);
  g.fillRoundedRect(rx + 2, ry + 2, w - 4, Math.min(22, h * 0.3), 6);

  // Inner recessed trim
  g.lineStyle(1, innerBorder, 0.85);
  g.strokeRoundedRect(rx + 5, ry + 5, w - 10, h - 10, 5);

  // Outer brass bezel
  g.lineStyle(2, border, 0.92);
  g.strokeRoundedRect(rx, ry, w, h, 8);

  // 4 corner brass rivets
  if (rivets && w >= 70 && h >= 44) {
    const pad = 10;
    const pts = [
      [rx + pad, ry + pad],
      [rx + w - pad, ry + pad],
      [rx + pad, ry + h - pad],
      [rx + w - pad, ry + h - pad],
    ];
    for (const [px, py] of pts) {
      g.fillStyle(0x141210, 0.85);
      g.fillCircle(px + 1, py + 1, 2.6);
      g.fillStyle(border, 0.9);
      g.fillCircle(px, py, 2.4);
      g.fillStyle(0xfff4d6, 0.7);
      g.fillCircle(px - 0.7, py - 0.7, 0.9);
    }
  }

  return g;
}

export interface BrassButtonHandle {
  container: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.Text;
  hitArea: Phaser.GameObjects.Rectangle;
}

/**
 * Tactile 1918 vintage brass-rimmed button with beveled highlight, rivets,
 * crisp DPR text, and press-bounce micro-animation.
 */
export function createBrassButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  theme: BrassButtonTheme,
  onClick: () => void,
  fontSize = '18px'
): BrassButtonHandle {
  const pal = BTN_PALETTES[theme];
  const cx = Math.round(x);
  const cy = Math.round(y);
  const container = scene.add.container(cx, cy);

  const g = scene.add.graphics();
  // Drop shadow
  g.fillStyle(0x000000, 0.45);
  g.fillRoundedRect(-w / 2 + 2, -h / 2 + 4, w, h, 7);
  // Base fill
  g.fillStyle(pal.fill, 1);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, 7);
  // Top metallic sheen
  g.fillStyle(pal.topHi, 0.85);
  g.fillRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h * 0.44, 5);
  // Bottom inner shadow
  g.fillStyle(pal.inner, 0.55);
  g.fillRoundedRect(-w / 2 + 2, h / 2 - 7, w - 4, 5, 3);
  // Outer brass bezel
  g.lineStyle(2, pal.border, 0.95);
  g.strokeRoundedRect(-w / 2, -h / 2, w, h, 7);

  if (w >= 110 && h >= 42) {
    const rx = w / 2 - 9;
    const ry = h / 2 - 9;
    for (const [px, py] of [
      [-rx, -ry],
      [rx, -ry],
      [-rx, ry],
      [rx, ry],
    ]) {
      g.fillStyle(pal.border, 0.85);
      g.fillCircle(px, py, 2);
    }
  }

  const label = createCrispText(scene, 0, 0, text, {
    fontFamily: 'sans-serif',
    fontSize,
    fontStyle: 'bold',
    color: pal.text,
    align: 'center',
    stroke: '#141210',
    strokeThickness: 3,
  }).setOrigin(0.5);

  const flash = scene.add
    .rectangle(0, 0, w - 4, h - 4, 0xfff3b0, 0)
    .setOrigin(0.5);

  const hitArea = scene.add
    .rectangle(0, 0, w, h, 0x000000, 0)
    .setInteractive({ useHandCursor: true });

  let lastTapAt = 0;
  hitArea.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
    ev.stopPropagation();
    const now = performance.now();
    if (now - lastTapAt < 180) return;
    lastTapAt = now;

    audioManager.unlock();
    audioManager.playUiClick();
    triggerHaptic(12);

    scene.tweens.killTweensOf(container);
    scene.tweens.killTweensOf(flash);
    container.setScale(0.91);
    flash.setAlpha(0.42);
    scene.tweens.add({
      targets: container,
      scale: 1.0,
      duration: 150,
      ease: 'Back.easeOut',
    });
    scene.tweens.add({
      targets: flash,
      alpha: 0,
      duration: 150,
      ease: 'Quad.easeOut',
    });
    onClick();
  });

  container.add([g, label, flash, hitArea]);
  return { container, label, hitArea };
}

/** Creates a riveted brass pill badge (e.g., star balance or stage tag). */
export function createBrassPill(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  textColor = '#ffd166',
  fontSize = '15px'
): { container: Phaser.GameObjects.Container; label: Phaser.GameObjects.Text } {
  const container = scene.add.container(Math.round(x), Math.round(y));
  const g = scene.add.graphics();
  g.fillStyle(0x16130f, 0.88);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  g.lineStyle(1.5, 0xc9a35e, 0.85);
  g.strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);

  const label = createCrispText(scene, 0, 0, text, {
    fontFamily: 'monospace',
    fontSize,
    fontStyle: 'bold',
    color: textColor,
  }).setOrigin(0.5);

  container.add([g, label]);
  return { container, label };
}
