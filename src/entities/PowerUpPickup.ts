import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT } from '../config/constants';
import { createCrispText, DISPLAY_FONT } from '../config/render';
import { L } from '../core/i18n';
import { getTextureBaseScale, TEXTURES } from '../visuals/TextureFactory';

export type PowerUpKind = 'overdrive' | 'repair' | 'wingman';

const KIND_META: Record<
  PowerUpKind,
  { tex: string; halo: number; labelEn: string; labelZh: string; labelColor: string }
> = {
  overdrive: { tex: TEXTURES.POWERUP_OVERDRIVE, halo: 0xffb703, labelEn: 'OVERDRIVE', labelZh: '过载', labelColor: '#ffd166' },
  repair: { tex: TEXTURES.POWERUP_REPAIR, halo: 0x52b788, labelEn: 'REPAIR', labelZh: '维修', labelColor: '#95d5b2' },
  wingman: { tex: TEXTURES.POWERUP_WINGMAN, halo: 0x4cc9f0, labelEn: 'WINGMAN', labelZh: '僚机', labelColor: '#90e0ef' },
};

export class PowerUpPickup {
  public readonly sprite: Phaser.GameObjects.Image;
  public readonly halo: Phaser.GameObjects.Arc;
  public readonly label: Phaser.GameObjects.Text;
  private readonly sceneRef: Phaser.Scene;
  private baseScale = 1;
  public active = false;
  public kind: PowerUpKind = 'overdrive';
  public x = 0;
  public y = 0;
  private age = 0;

  constructor(scene: Phaser.Scene) {
    this.sceneRef = scene;
    this.halo = scene.add
      .arc(-100, -100, 22, 0, 360, false, 0xffb703, 0.16)
      .setStrokeStyle(2, 0xffb703, 0.8)
      .setDepth(DEPTH.PICKUPS - 1)
      .setVisible(false);

    this.sprite = scene.add
      .image(-100, -100, TEXTURES.POWERUP_OVERDRIVE)
      .setDepth(DEPTH.PICKUPS)
      .setVisible(false);

    this.label = createCrispText(scene, -100, -100, '', {
      fontFamily: DISPLAY_FONT,
      fontSize: '14px',
      color: '#ffd166',
      stroke: '#141210',
      strokeThickness: 3,
    })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.PICKUPS + 1)
      .setVisible(false);
  }

  public spawn(x: number, y: number, kind: PowerUpKind): void {
    this.active = true;
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.age = 0;
    const meta = KIND_META[kind];
    this.baseScale = getTextureBaseScale(this.sceneRef, meta.tex);
    this.halo
      .setFillStyle(meta.halo, 0.16)
      .setStrokeStyle(2, meta.halo, 0.85)
      .setPosition(x, y)
      .setVisible(true);
    this.sprite.setTexture(meta.tex).setScale(this.baseScale).setPosition(x, y).setVisible(true);
    this.label
      .setText(L(meta.labelEn, meta.labelZh))
      .setColor(meta.labelColor)
      .setPosition(Math.round(x), Math.round(y + 18))
      .setVisible(true);
  }

  public update(dtSec: number, playerX: number, playerY: number, playerAlive: boolean): PowerUpKind | null {
    if (!this.active) return null;
    this.age += dtSec;
    this.y += 78 * dtSec;
    const pulse = 0.95 + Math.sin(this.age * 8) * 0.08;
    this.sprite.setPosition(this.x, this.y).setScale(pulse * this.baseScale);
    this.halo.setPosition(this.x, this.y).setScale(1.0 + Math.sin(this.age * 6) * 0.18);
    this.label.setPosition(Math.round(this.x), Math.round(this.y + 19));

    if (playerAlive) {
      const dx = playerX - this.x;
      const dy = playerY - this.y;
      if (dx * dx + dy * dy <= 36 * 36) {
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
    this.halo.setVisible(false);
    this.label.setVisible(false);
  }
}
