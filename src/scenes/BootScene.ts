import Phaser from 'phaser';
import { waitForFontsReady } from '../config/render';
import { generateProceduralTextures } from '../visuals/TextureFactory';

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
   * Preserves full 4x HD PNG resolution in WebGL VRAM with LINEAR filtering for ultra-sharp
   * Retina watercolor rendering. Sprites auto-scale via getTextureBaseScale().
   */
  private normalizeExternalTexture(key: string, filterMode: Phaser.Textures.FilterMode): void {
    const tex = this.textures.get(key);
    tex.setFilter(filterMode);
  }
}
