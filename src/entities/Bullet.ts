import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { TEXTURES } from '../visuals/TextureFactory';

export class Bullet {
  public readonly sprite: Phaser.GameObjects.Image;
  public active = false;
  public isPlayer = true;
  public x = 0;
  public y = 0;
  public vx = 0;
  public vy = 0;
  public damage = 10;
  public radius = 6;
  public armorPiercing = false;

  constructor(scene: Phaser.Scene, isPlayer: boolean) {
    this.isPlayer = isPlayer;
    this.sprite = scene.add
      .image(-100, -100, isPlayer ? TEXTURES.BULLET_PLAYER : TEXTURES.BULLET_ENEMY)
      .setDepth(isPlayer ? DEPTH.PLAYER_BULLETS : DEPTH.ENEMY_BULLETS)
      .setVisible(false);
  }

  public spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    damage: number,
    textureKey?: string,
    radius = 6,
    armorPiercing = false
  ): void {
    this.active = true;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.damage = damage;
    this.radius = radius;
    this.armorPiercing = armorPiercing;

    if (textureKey && this.sprite.texture.key !== textureKey) {
      this.sprite.setTexture(textureKey);
    }
    this.sprite.setPosition(x, y);
    this.sprite.setRotation(Math.atan2(vy, vx) + Math.PI / 2);
    this.sprite.setVisible(true);
  }

  public update(dtSec: number): void {
    if (!this.active) return;
    this.x += this.vx * dtSec;
    this.y += this.vy * dtSec;
    this.sprite.setPosition(this.x, this.y);

    // Cull off-screen > 60px
    if (this.x < -60 || this.x > GAME_WIDTH + 60 || this.y < -60 || this.y > GAME_HEIGHT + 60) {
      this.deactivate();
    }
  }

  public deactivate(): void {
    this.active = false;
    this.sprite.setVisible(false);
  }
}
