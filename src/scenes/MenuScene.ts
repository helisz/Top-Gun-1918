import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { audioManager } from '../core/AudioManager';
import { devMenu } from '../debug/DevMenu';
import { TEXTURES } from '../visuals/TextureFactory';

export class MenuScene extends Phaser.Scene {
  private bgTile!: Phaser.GameObjects.TileSprite;
  private heroPlane!: Phaser.GameObjects.Image;

  constructor() {
    super('MenuScene');
  }

  public create(): void {
    this.bgTile = this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, TEXTURES.TERRAIN_TILE)
      .setTint(0x888374);

    // Subtle twilight amber gradient overlay
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x16120e, 0.52);

    // Title block (also acts as 5-tap secret Dev Mode trigger on mobile)
    const title = this.add
      .text(GAME_WIDTH / 2, 195, 'TOP-GUN\n1918', {
        fontFamily: 'Georgia, serif',
        fontSize: '64px',
        fontStyle: 'bold',
        color: '#f4e4c1',
        align: 'center',
        stroke: '#231b12',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    title.on('pointerdown', () => {
      devMenu.registerSecretTap();
    });

    this.add
      .text(GAME_WIDTH / 2, 305, 'PHASE 0 + 1  •  HAND-FEEL MVP', {
        fontFamily: 'monospace',
        fontSize: '15px',
        color: '#ffb703',
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    // Animated Sopwith Camel preview
    this.heroPlane = this.add
      .image(GAME_WIDTH / 2, 435, TEXTURES.PLAYER_LEVEL)
      .setScale(1.85);

    // Start button (unlocks iOS Safari WebAudio on pointerdown)
    const btnBg = this.add
      .rectangle(GAME_WIDTH / 2, 600, 290, 74, 0xb84a27, 1)
      .setStrokeStyle(3, 0xf4e4c1)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(GAME_WIDTH / 2, 600, 'START SORTIE', {
        fontFamily: 'monospace',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#fff8eb',
      })
      .setOrigin(0.5);

    btnBg.on('pointerdown', () => {
      audioManager.unlock();
      audioManager.playSkill();
      this.scene.start('GameScene');
      this.scene.launch('HudScene');
    });

    // Control hints
    this.add
      .text(
        GAME_WIDTH / 2,
        730,
        '• 单指按住任意位置拖拽（自动开火）\n• 松手触发 0.25x 子弹时间 + 快捷技能\n• 双指点击 / 空格键：释放高爆航弹',
        {
          fontFamily: 'sans-serif',
          fontSize: '15px',
          color: '#dfd5c0',
          align: 'center',
          lineSpacing: 10,
        }
      )
      .setOrigin(0.5);

    const ver = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 44, 'v0.1.0-mvp  (连点标题或此处 5 次开启开发者模式)', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#9c927d',
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    ver.on('pointerdown', () => {
      devMenu.registerSecretTap();
    });
  }

  public update(_time: number, delta: number): void {
    this.bgTile.tilePositionY -= (delta / 1000) * 48;
    this.heroPlane.y = 435 + Math.sin(performance.now() * 0.003) * 8;
  }
}
