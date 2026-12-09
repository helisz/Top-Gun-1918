import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { getTextureBaseScale, TEXTURES } from '../visuals/TextureFactory';

/**
 * Pooled Star pickup:
 * 1) Bursts outward with damped radial velocity on spawn
 * 2) Accelerates along a magnetic homing curve once inside player magnetRadius
 */
export class StarPickup {
  public readonly sprite: Phaser.GameObjects.Image;
  private readonly baseScale: number;
  public active = false;
  public x = 0;
  public y = 0;
  public vx = 0;
  public vy = 0;
  public value = 1;
  private magnetLocked = false;
  private magnetSpeed = 120;
  private spin = 0;

  constructor(scene: Phaser.Scene) {
    this.baseScale = getTextureBaseScale(scene, TEXTURES.STAR);
    this.sprite = scene.add
      .image(-100, -100, TEXTURES.STAR)
      .setScale(this.baseScale)
      .setDepth(DEPTH.PICKUPS)
      .setVisible(false);
  }

  public spawn(x: number, y: number, value = 1): void {
    this.active = true;
    this.x = x;
    this.y = y;
    this.value = value;
    this.magnetLocked = false;
    this.magnetSpeed = 160;

    const angle = Math.random() * Math.PI * 2;
    const burstSpeed = 70 + Math.random() * 90;
    this.vx = Math.cos(angle) * burstSpeed;
    this.vy = Math.sin(angle) * burstSpeed - 40;
    this.spin = (Math.random() - 0.5) * 6;

    this.sprite.setPosition(x, y).setScale((value > 1 ? 1.25 : 0.95) * this.baseScale).setVisible(true);
  }

  /** Returns true if collected by player */
  public update(dtSec: number, playerX: number, playerY: number, magnetRadius: number): boolean {
    if (!this.active) return false;

    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const distSq = dx * dx + dy * dy;

    if (distSq <= magnetRadius * magnetRadius) {
      this.magnetLocked = true;
    }

    if (this.magnetLocked) {
      const dist = Math.sqrt(distSq) || 1;
      // Accelerating magnetic curve
      this.magnetSpeed = Math.min(820, this.magnetSpeed + 1250 * dtSec);
      const targetVx = (dx / dist) * this.magnetSpeed;
      const targetVy = (dy / dist) * this.magnetSpeed;
      const blend = Math.min(1, dtSec * 14);
      this.vx = Phaser.Math.Linear(this.vx, targetVx, blend);
      this.vy = Phaser.Math.Linear(this.vy, targetVy, blend);
    } else {
      // Damped burst transitioning to gentle downward drift
      this.vx *= Math.pow(0.08, dtSec);
      this.vy = Phaser.Math.Linear(this.vy, 95, Math.min(1, dtSec * 3.5));
    }

    this.x += this.vx * dtSec;
    this.y += this.vy * dtSec;
    this.sprite.setPosition(this.x, this.y);
    this.sprite.rotation += this.spin * dtSec;

    // Generous pickup hitbox (+15% forgiveness)
    if (distSq <= 28 * 28) {
      this.deactivate();
      return true;
    }

    if (this.y > GAME_HEIGHT + 50 || this.x < -60 || this.x > GAME_WIDTH + 60) {
      this.deactivate();
    }
    return false;
  }

  public deactivate(): void {
    this.active = false;
    this.sprite.setVisible(false);
  }
}
