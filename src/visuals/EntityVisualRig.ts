import Phaser from 'phaser';
import { getTextureBaseScale } from './TextureFactory';

export interface SocketOffset {
  x: number;
  y: number;
}

export interface RigSockets {
  muzzles: SocketOffset[];
  exhausts: SocketOffset[];
  light?: SocketOffset;
}

export interface EntityRigConfig {
  x: number;
  y: number;
  bodyTexture: string;
  bodyDepth: number;
  shadowTexture?: string;
  shadowDepth?: number;
  shadowOffset?: { x: number; y: number };
  propellerTexture?: string;
  propellerOffset?: { x: number; y: number };
  turretTexture?: string;
  turretOffset?: { x: number; y: number };
  /** Reserved for Phase 5 HD-2D Light2D normal map attachment */
  normalMapKey?: string;
  sockets: RigSockets;
}

/**
 * Asset-ready visual rig contract.
 * Decouples gameplay entities from rendering so 4x HD watercolor sprites,
 * normal maps, or Spine rigs can be swapped in with zero gameplay logic changes.
 */
export class EntityVisualRig {
  public readonly body: Phaser.GameObjects.Image;
  public readonly shadow?: Phaser.GameObjects.Image;
  public readonly propeller?: Phaser.GameObjects.Image;
  public readonly turret?: Phaser.GameObjects.Image;
  public readonly sockets: RigSockets;
  public readonly normalMapKey?: string;

  private readonly sceneRef: Phaser.Scene;
  private readonly shadowOffset: { x: number; y: number };
  private readonly propellerOffset: { x: number; y: number };
  private readonly turretOffset: { x: number; y: number };
  private bodyBaseScale = 1;
  private shadowBaseScale = 1;
  private propBaseScale = 1;
  private scaleMult = 1;

  private hitFlashTimer = 0;
  private isFlashing = false;
  private propAngle = 0;
  private stateLabel = 'IDLE';

  constructor(scene: Phaser.Scene, config: EntityRigConfig) {
    this.sceneRef = scene;
    this.sockets = config.sockets;
    this.normalMapKey = config.normalMapKey;
    this.shadowOffset = config.shadowOffset ?? { x: 18, y: 24 };
    this.propellerOffset = config.propellerOffset ?? { x: 0, y: -23 };
    this.turretOffset = config.turretOffset ?? { x: 0, y: 0 };

    if (config.shadowTexture) {
      this.shadowBaseScale = getTextureBaseScale(scene, config.shadowTexture);
      this.shadow = scene.add
        .image(config.x + this.shadowOffset.x, config.y + this.shadowOffset.y, config.shadowTexture)
        .setDepth(config.shadowDepth ?? config.bodyDepth - 30)
        .setScale(this.shadowBaseScale)
        .setAlpha(0.45);
    }

    this.bodyBaseScale = getTextureBaseScale(scene, config.bodyTexture);
    this.body = scene.add
      .image(config.x, config.y, config.bodyTexture)
      .setScale(this.bodyBaseScale)
      .setDepth(config.bodyDepth);

    if (config.propellerTexture) {
      this.propBaseScale = getTextureBaseScale(scene, config.propellerTexture);
      this.propeller = scene.add
        .image(config.x + this.propellerOffset.x, config.y + this.propellerOffset.y, config.propellerTexture)
        .setScale(this.propBaseScale)
        .setDepth(config.bodyDepth + 1);
    }

    if (config.turretTexture) {
      this.turret = scene.add
        .image(config.x + this.turretOffset.x, config.y + this.turretOffset.y, config.turretTexture)
        .setScale(getTextureBaseScale(scene, config.turretTexture))
        .setDepth(config.bodyDepth + 1);
    }
  }

  public setStateLabel(label: string): void {
    this.stateLabel = label;
  }

  public getStateLabel(): string {
    return this.stateLabel;
  }

  public setScaleMult(mult: number): void {
    this.scaleMult = mult;
    this.body.setScale(this.bodyBaseScale * this.scaleMult);
  }

  public setTexture(key: string): void {
    this.bodyBaseScale = getTextureBaseScale(this.sceneRef, key);
    if (this.body.texture.key !== key) {
      this.body.setTexture(key);
    }
    this.body.setScale(this.bodyBaseScale * this.scaleMult);
  }

  /** Smooth procedural banking (wing foreshortening + roll tilt) for airborne enemies. */
  public setBankVisual(vx: number): void {
    const compress = 1 - Math.min(0.24, Math.abs(vx) / 560);
    const tiltRad = Phaser.Math.Clamp(-vx * 0.0011, -0.22, 0.22);
    this.body.setScale(this.bodyBaseScale * this.scaleMult * compress, this.bodyBaseScale * this.scaleMult);
    this.body.setRotation(tiltRad);
    if (this.shadow) {
      this.shadow.setRotation(tiltRad);
    }
  }

  public setPosition(x: number, y: number, altitudeScale = 1): void {
    const rx = Math.round(x);
    const ry = Math.round(y);
    this.body.setPosition(rx, ry);
    if (this.shadow) {
      this.shadow.setPosition(
        Math.round(rx + this.shadowOffset.x * altitudeScale),
        Math.round(ry + this.shadowOffset.y * altitudeScale)
      );
      this.shadow.setScale((0.75 + 0.15 * (2 - altitudeScale)) * this.shadowBaseScale * this.scaleMult);
    }
    if (this.propeller) {
      this.propeller.setPosition(Math.round(rx + this.propellerOffset.x), Math.round(ry + this.propellerOffset.y));
    }
    if (this.turret) {
      this.turret.setPosition(Math.round(rx + this.turretOffset.x), Math.round(ry + this.turretOffset.y));
    }
  }

  public setVisible(visible: boolean): void {
    this.body.setVisible(visible);
    this.shadow?.setVisible(visible);
    this.propeller?.setVisible(visible);
    this.turret?.setVisible(visible);
  }

  public setAlpha(alpha: number): void {
    this.body.setAlpha(alpha);
    this.propeller?.setAlpha(alpha);
    this.turret?.setAlpha(alpha);
    if (this.shadow) {
      this.shadow.setAlpha(alpha * 0.45);
    }
  }

  /** Uniform 40ms hit flash; heavyArmor flashes muted steel-grey instead of pure white. */
  public triggerHitFlash(durationMs = 40, heavyArmor = false): void {
    this.hitFlashTimer = durationMs;
    this.isFlashing = true;
    const tint = heavyArmor ? 0xb8c0c8 : 0xffffff;
    this.body.setTintFill(tint);
    this.turret?.setTintFill(tint);
  }

  public getWorldSocket(socket: SocketOffset): { x: number; y: number } {
    return {
      x: this.body.x + socket.x,
      y: this.body.y + socket.y,
    };
  }

  public update(dtMs: number): void {
    if (this.propeller && this.propeller.visible) {
      this.propAngle += dtMs * 0.045;
      this.propeller.setScale(
        (0.35 + Math.abs(Math.sin(this.propAngle)) * 0.72) * this.propBaseScale,
        this.propBaseScale * 0.85
      );
    }

    if (this.isFlashing) {
      this.hitFlashTimer -= dtMs;
      if (this.hitFlashTimer <= 0) {
        this.isFlashing = false;
        this.body.clearTint();
        this.turret?.clearTint();
      }
    }
  }

  public destroy(): void {
    this.body.destroy();
    this.shadow?.destroy();
    this.propeller?.destroy();
    this.turret?.destroy();
  }
}
