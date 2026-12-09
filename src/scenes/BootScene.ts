import Phaser from 'phaser';
import { waitForFontsReady } from '../config/render';
import { generateProceduralTextures } from '../visuals/TextureFactory';

interface AssetManifest {
  overrides?: string[];
}

/**
 * Progressive Asset Loader:
 * 1) Fetches ./assets/manifest.json listing any custom hand-drawn pixel PNGs in public/assets/sprites/
 * 2) Loads listed PNGs and enforces FilterMode.NEAREST
 * 3) Calls generateProceduralTextures() which skips any key already loaded -> zero-code incremental replacement!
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
    try {
      const res = await fetch('./assets/manifest.json', { cache: 'no-cache' });
      if (res.ok) {
        const data = (await res.json()) as AssetManifest;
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
            if (this.textures.exists(key)) {
              this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
            }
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
}
