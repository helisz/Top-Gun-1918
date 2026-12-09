import Phaser from 'phaser';
import { waitForFontsReady } from '../config/render';
import { generateProceduralTextures } from '../visuals/TextureFactory';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  public create(): void {
    generateProceduralTextures(this);
    void waitForFontsReady().then(() => {
      this.scene.start('MenuScene');
    });
  }
}
