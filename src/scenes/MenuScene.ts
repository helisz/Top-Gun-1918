import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { createCrispText, setupLogicalCamera } from '../config/render';
import { audioManager } from '../core/AudioManager';
import { saveManager } from '../core/SaveManager';
import { devMenu } from '../debug/DevMenu';
import { TEXTURES } from '../visuals/TextureFactory';

export class MenuScene extends Phaser.Scene {
  private bgTile!: Phaser.GameObjects.TileSprite;
  private heroPlane!: Phaser.GameObjects.Image;

  constructor() {
    super('MenuScene');
  }

  public create(): void {
    setupLogicalCamera(this.cameras.main, true);
    this.bgTile = this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, TEXTURES.TERRAIN_TILE)
      .setTint(0x888374);

    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x16120e, 0.54);

    const title = createCrispText(this, GAME_WIDTH / 2, 185, 'TOP-GUN\n1918', {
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

    title.on('pointerdown', () => devMenu.registerSecretTap());

    createCrispText(this, GAME_WIDTH / 2, 292, '8 大地貌战区  •  5 阶段战役  •  多部件 BOSS', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#ffb703',
      })
      .setOrigin(0.5);

    this.heroPlane = this.add
      .image(GAME_WIDTH / 2, 415, TEXTURES.PLAYER_LEVEL)
      .setScale(1.85);

    // Primary button: Stage Select (Campaign)
    const startBtn = this.add
      .rectangle(GAME_WIDTH / 2, 555, 300, 70, 0xb84a27, 1)
      .setStrokeStyle(3, 0xffd166)
      .setInteractive({ useHandCursor: true });

    createCrispText(this, GAME_WIDTH / 2, 555, '战役出击 · 选关', {
        fontFamily: 'sans-serif',
        fontSize: '25px',
        fontStyle: 'bold',
        color: '#fff8eb',
      })
      .setOrigin(0.5);

    startBtn.on('pointerdown', () => {
      audioManager.unlock();
      audioManager.playSkill();
      this.scene.start('StageSelectScene');
    });

    // Secondary button: Hangar
    const hangarBtn = this.add
      .rectangle(GAME_WIDTH / 2, 646, 300, 58, 0x2f3e4e, 1)
      .setStrokeStyle(2, 0xf4e4c1)
      .setInteractive({ useHandCursor: true });

    createCrispText(this, GAME_WIDTH / 2, 646, `协约国机库  (★ ${saveManager.get().stars})`, {
        fontFamily: 'sans-serif',
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#f4e4c1',
      })
      .setOrigin(0.5);

    hangarBtn.on('pointerdown', () => {
      audioManager.unlock();
      audioManager.playStarPickup();
      this.scene.start('HangarScene', { returnTo: 'MenuScene' });
    });

    createCrispText(this, 
        GAME_WIDTH / 2,
        758,
        '• 单指按住任意位置拖拽（自动开火）\n• 松手触发 0.25x 子弹时间 + 快捷技能\n• 双指点击 / 空格键：释放高爆航弹',
        {
          fontFamily: 'sans-serif',
          fontSize: '14px',
          color: '#dfd5c0',
          align: 'center',
          lineSpacing: 10,
        }
      )
      .setOrigin(0.5);

    const ver = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT - 44, 'v0.2.0  (连点标题或此处 5 次开启/关闭开发者模式)', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#9c927d',
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    ver.on('pointerdown', () => devMenu.registerSecretTap());

    const onResize = (): void => {
      setupLogicalCamera(this.cameras.main, true);
      this.bgTile.setPosition(GAME_WIDTH / 2, GAME_HEIGHT / 2).setSize(GAME_WIDTH, GAME_HEIGHT);
      ver.setY(Math.round(GAME_HEIGHT - 44));
    };
    this.game.events.on('game:viewportResized', onResize);
    this.events.once('shutdown', () => {
      this.game.events.off('game:viewportResized', onResize);
    });
  }

  public update(_time: number, delta: number): void {
    this.bgTile.tilePositionY -= (delta / 1000) * 48;
    this.heroPlane.y = 415 + Math.sin(performance.now() * 0.003) * 8;
  }
}
