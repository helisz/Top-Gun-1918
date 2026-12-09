import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT } from '../config/constants';
import { getTextureBaseScale, TEXTURES } from '../visuals/TextureFactory';

/**
 * Sky Force Reloaded classic Hover Rescue mechanic:
 * Player hovers within 68px for 1.2 seconds to hoist allied pilot/life raft.
 */
export class RescuePickup {
  public readonly sprite: Phaser.GameObjects.Image;
  public active = false;
  public x = 0;
  public y = 0;
  public hoistProgress = 0; // 0..1
  public readonly hoistRadius = 68;
  private readonly hoistDuration = 1.2;
  private age = 0;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add
      .image(-100, -100, TEXTURES.RESCUE_PILOT)
      .setScale(getTextureBaseScale(scene, TEXTURES.RESCUE_PILOT))
      .setDepth(DEPTH.PICKUPS)
      .setVisible(false);
  }

  public spawn(x: number, y: number): void {
    this.active = true;
    this.x = x;
    this.y = y;
    this.hoistProgress = 0;
    this.age = 0;
    this.sprite.setPosition(x, y).setVisible(true);
  }

  /** Returns 'rescued' | 'missed' | 'active' */
  public update(
    dtSec: number,
    playerX: number,
    playerY: number,
    playerAlive: boolean,
    hoistDuration = this.hoistDuration
  ): 'rescued' | 'missed' | 'active' {
    if (!this.active) return 'active';
    this.age += dtSec;

    // Gentle parachute drift
    this.y += 46 * dtSec;
    this.x += Math.sin(this.age * 2.4) * 14 * dtSec;
    this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
    this.sprite.setRotation(Math.sin(this.age * 2.4) * 0.14);

    if (playerAlive) {
      const dx = playerX - this.x;
      const dy = playerY - this.y;
      if (dx * dx + dy * dy <= this.hoistRadius * this.hoistRadius) {
        this.hoistProgress = Math.min(1, this.hoistProgress + dtSec / hoistDuration);
        if (this.hoistProgress >= 1) {
          this.deactivate();
          return 'rescued';
        }
      } else {
        this.hoistProgress = Math.max(0, this.hoistProgress - dtSec * 0.6);
      }
    }

    if (this.y > GAME_HEIGHT + 50) {
      this.deactivate();
      return 'missed';
    }
    return 'active';
  }

  public deactivate(): void {
    this.active = false;
    this.hoistProgress = 0;
    this.sprite.setVisible(false);
  }
}
