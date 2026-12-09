import Phaser from 'phaser';
import { waitForFontsReady } from '../config/render';
import { generateProceduralTextures, TEXTURE_LOGICAL_SIZE } from '../visuals/TextureFactory';

interface AssetManifest {
  filter?: 'linear' | 'nearest';
  hdScale?: number;
  overrides?: string[];
}

/**
 * Progressive HD Asset Loader (supports 4x Ghibli Watercolor PNGs + procedural fallbacks):
 * 1) Fetches ./assets/manifest.json listing any custom PNGs in public/assets/sprites/
 * 2) Loads listed PNGs with LINEAR (for HD hand-painted art) or NEAREST filtering
 * 3) Auto-downsamples oversized 4x sprites onto a 2x Retina-crisp canvas or records tile scale
 *    so hitboxes, sockets, and EntityVisualRig remain 100% aligned with zero code changes!
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  public create(): void {
    void this.bootSequence();
  }

  private async bootSequence(): Promise<void> {
    let overrides: string[] = [];
    let filterMode = Phaser.Textures.FilterMode.LINEAR;

    try {
      const res = await fetch('./assets/manifest.json', { cache: 'no-cache' });
      if (res.ok) {
        const data = (await res.json()) as AssetManifest;
        if (data.filter === 'nearest') {
          filterMode = Phaser.Textures.FilterMode.NEAREST;
        }
        if (Array.isArray(data.overrides)) {
          overrides = data.overrides.filter((k) => typeof k === 'string' && k.length > 0);
        }
      }
    } catch {
      // Offline or no custom manifest — fall back cleanly to procedural textures
    }

    if (overrides.length > 0) {
      await new Promise<void>((resolve) => {
        for (const key of overrides) {
          this.load.image(key, `./assets/sprites/${key}.png`);
        }
        this.load.once('complete', () => {
          for (const key of overrides) {
            if (!this.textures.exists(key)) continue;
            this.normalizeExternalTexture(key, filterMode);
          }
          resolve();
        });
        this.load.once('loaderror', () => {
          // Proceed even if a listed PNG is missing; procedural fallback will cover it
        });
        this.load.start();
      });
    }

    generateProceduralTextures(this);
    await waitForFontsReady();
    this.scene.start('MenuScene');
  }

  /**
   * Ensures external 4x HD PNGs render at their exact logical size without breaking hitboxes or sockets,
   * while preserving smooth LINEAR watercolor brushwork.
   * Terrain tiles (terrain_*) keep their full HD resolution for seamless TileSprite scrolling.
   */
  private normalizeExternalTexture(key: string, filterMode: Phaser.Textures.FilterMode): void {
    const tex = this.textures.get(key);
    tex.setFilter(filterMode);

    if (key.startsWith('terrain_')) {
      return;
    }

    const logical = TEXTURE_LOGICAL_SIZE[key];
    if (!logical) return;

    const src = tex.getSourceImage() as HTMLImageElement | HTMLCanvasElement | null;
    if (!src) return;
    const [targetW, targetH] = logical;
    if (src.width === targetW && src.height === targetH) return;

    // Resample 4x master PNG with high-quality bicubic/browser smoothing onto logical target size
    // so every Image/EntityVisualRig/Boss socket aligns 1:1 with zero gameplay code changes.
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = filterMode === Phaser.Textures.FilterMode.LINEAR;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(src, 0, 0, targetW, targetH);
      this.textures.remove(key);
      const next = this.textures.addCanvas(key, canvas);
      next?.setFilter(filterMode);
    }
  }
}
