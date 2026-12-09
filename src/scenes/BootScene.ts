import Phaser from 'phaser';
import { generateProceduralTextures } from '../visuals/TextureFactory';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  public create(): void {
    generateProceduralTextures(this);
    this.scene.start('MenuScene');
  }
}
