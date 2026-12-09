import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT } from '../config/constants';
import { TEXTURES } from '../visuals/TextureFactory';

export type PowerUpKind = 'overdrive' | 'repair' | 'wingman';

export class PowerUpPickup {
  public readonly sprite: Phaser.GameObjects.Image;
  public active = false;
  public kind: PowerUpKind = 'overdrive';
  public x = 0;
  public y = 0;
  private age = 0;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add
      .image(-100, -100, TEXTURES.POWERUP_OVERDRIVE)
      .setDepth(DEPTH.PICKUPS)
      .setVisible(false);
  }

  public spawn(x: number, y: number, kind: PowerUpKind): void {
    this.active = true;
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.age = 0;
    const tex =
      kind === 'overdrive'
        ? TEXTURES.POWERUP_OVERDRIVE
        : kind === 'wingman'
          ? TEXTURES.POWERUP_WINGMAN
          : TEXTURES.POWERUP_REPAIR;
    this.sprite.setTexture(tex).setPosition(x, y).setVisible(true);
  }

  public update(dtSec: number, playerX: number, playerY: number, playerAlive: boolean): PowerUpKind | null {
    if (!this.active) return null;
    this.age += dtSec;
    this.y += 78 * dtSec;
    this.sprite.setPosition(this.x, this.y);
    this.sprite.setScale(0.95 + Math.sin(this.age * 8) * 0.08);

    if (playerAlive) {
      const dx = playerX - this.x;
      const dy = playerY - this.y;
      if (dx * dx + dy * dy <= 34 * 34) {
        const picked = this.kind;
        this.deactivate();
        return picked;
      }
    }

    if (this.y > GAME_HEIGHT + 50) {
      this.deactivate();
    }
    return null;
  }

  public deactivate(): void {
    this.active = false;
    this.sprite.setVisible(false);
  }
}
