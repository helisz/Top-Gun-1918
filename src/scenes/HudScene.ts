import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, getSafeAreaInsets } from '../config/constants';

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  stars: number;
  bombs: number;
  shields: number;
  shieldActive: boolean;
  combo: number;
}

export class HudScene extends Phaser.Scene {
  private hpFill!: Phaser.GameObjects.Rectangle;
  private hpText!: Phaser.GameObjects.Text;
  private starText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private bannerText!: Phaser.GameObjects.Text;

  private lowHpBorder!: Phaser.GameObjects.Rectangle;
  private slowMoOverlay!: Phaser.GameObjects.Rectangle;
  private slowMoSkillGroup!: Phaser.GameObjects.Container;
  private bombLabel!: Phaser.GameObjects.Text;
  private shieldLabel!: Phaser.GameObjects.Text;

  private pauseOverlay!: Phaser.GameObjects.Container;
  private failOverlay!: Phaser.GameObjects.Container;
  private failStarsText!: Phaser.GameObjects.Text;

  private lowHpActive = false;

  constructor() {
    super('HudScene');
  }

  public create(): void {
    const safe = getSafeAreaInsets(this.scale.displayScale.y, this.scale.displayScale.x);
    const topY = safe.top + 16;
    const bottomY = GAME_HEIGHT - safe.bottom - 76;

    // Low-HP pulsing red edge border
    this.lowHpBorder = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH - 8, GAME_HEIGHT - 8)
      .setStrokeStyle(10, 0xd62828, 0.55)
      .setVisible(false);

    // Subtle slow-mo vignette tint
    this.slowMoOverlay = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0b132b, 0.22)
      .setVisible(false);

    // Top-left: HP bar + Star counter
    this.add
      .rectangle(16, topY, 176, 18, 0x1a1714, 0.85)
      .setOrigin(0, 0)
      .setStrokeStyle(1.5, 0xf4e4c1, 0.6);

    this.hpFill = this.add.rectangle(18, topY + 2, 172, 14, 0x52b788, 1).setOrigin(0, 0);

    this.hpText = this.add.text(22, topY + 2, 'HP 100', {
      fontFamily: 'monospace',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#ffffff',
    });

    this.starText = this.add.text(16, topY + 24, '★ 0', {
      fontFamily: 'monospace',
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#ffb703',
      stroke: '#1a1714',
      strokeThickness: 4,
    });

    // Top-right: Pause button (44x44 minimum mobile hit target) + Combo
    const pauseBg = this.add
      .rectangle(GAME_WIDTH - 34, topY + 14, 44, 44, 0x1a1714, 0.72)
      .setStrokeStyle(1.5, 0xf4e4c1, 0.65)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(GAME_WIDTH - 34, topY + 14, '❚❚', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#f4e4c1',
      })
      .setOrigin(0.5);

    pauseBg.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      this.game.events.emit('game:togglePause');
    });

    this.comboText = this.add
      .text(GAME_WIDTH - 68, topY + 8, '', {
        fontFamily: 'monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffd166',
        stroke: '#1a1714',
        strokeThickness: 4,
      })
      .setOrigin(1, 0);

    // Center announcement banner (Formation Clear, etc.)
    this.bannerText = this.add
      .text(GAME_WIDTH / 2, 230, '', {
        fontFamily: 'monospace',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffd166',
        stroke: '#1a1714',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setAlpha(0);

    // Release Slow-Mo quick skill buttons (hidden during active drag to prevent accidental taps)
    this.slowMoSkillGroup = this.add.container(0, 0).setVisible(false);

    const shieldBtn = this.add
      .circle(86, bottomY, 44, 0x1d3557, 0.88)
      .setStrokeStyle(3, 0x90e0ef)
      .setInteractive({ useHandCursor: true });
    this.shieldLabel = this.add
      .text(86, bottomY, 'SHIELD\nx2', {
        fontFamily: 'monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#e0fbfc',
        align: 'center',
      })
      .setOrigin(0.5);
    shieldBtn.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      this.game.events.emit('game:useShield');
    });

    const bombBtn = this.add
      .circle(GAME_WIDTH - 86, bottomY, 44, 0x7f291c, 0.88)
      .setStrokeStyle(3, 0xffb703)
      .setInteractive({ useHandCursor: true });
    this.bombLabel = this.add
      .text(GAME_WIDTH - 86, bottomY, 'BOMB\nx2', {
        fontFamily: 'monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fff3b0',
        align: 'center',
      })
      .setOrigin(0.5);
    bombBtn.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      this.game.events.emit('game:useBomb');
    });

    const slowHint = this.add
      .text(GAME_WIDTH / 2, bottomY, '0.25x BULLET TIME', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#90e0ef',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    this.slowMoSkillGroup.add([shieldBtn, this.shieldLabel, bombBtn, this.bombLabel, slowHint]);

    // Pause / Background Resume Overlay
    this.pauseOverlay = this.add.container(0, 0).setVisible(false);
    const pDim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0d0b09, 0.72)
      .setInteractive();
    const pTitle = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 70, 'PAUSED', {
        fontFamily: 'Georgia, serif',
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#f4e4c1',
      })
      .setOrigin(0.5);
    const pResume = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 10, 230, 58, 0x3b6e4c)
      .setStrokeStyle(2, 0xf4e4c1)
      .setInteractive({ useHandCursor: true });
    const pResumeTxt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 10, 'TAP TO RESUME', {
        fontFamily: 'monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    pResume.on('pointerdown', () => this.game.events.emit('game:togglePause'));

    const pMenu = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 86, 230, 50, 0x3d352e)
      .setStrokeStyle(2, 0xb8ad98)
      .setInteractive({ useHandCursor: true });
    const pMenuTxt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 86, 'MAIN MENU', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#f4e4c1',
      })
      .setOrigin(0.5);
    pMenu.on('pointerdown', () => this.game.events.emit('game:quitToMenu'));

    this.pauseOverlay.add([pDim, pTitle, pResume, pResumeTxt, pMenu, pMenuTxt]);

    // Failure / Instant Retry Overlay
    this.failOverlay = this.add.container(0, 0).setVisible(false);
    const fDim = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x1a0b0b, 0.78)
      .setInteractive();
    const fTitle = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 90, 'AIRCRAFT DOWN', {
        fontFamily: 'Georgia, serif',
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#ff6b6b',
      })
      .setOrigin(0.5);
    this.failStarsText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 36, 'STARS COLLECTED: ★ 0', {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#ffd166',
      })
      .setOrigin(0.5);
    const fRetry = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 30, 260, 62, 0xb84a27)
      .setStrokeStyle(2.5, 0xf4e4c1)
      .setInteractive({ useHandCursor: true });
    const fRetryTxt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 30, 'INSTANT RETRY (无惩罚)', {
        fontFamily: 'monospace',
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    fRetry.on('pointerdown', () => {
      this.failOverlay.setVisible(false);
      this.game.events.emit('game:retry');
    });

    const fMenu = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 108, 260, 50, 0x3d352e)
      .setStrokeStyle(2, 0xb8ad98)
      .setInteractive({ useHandCursor: true });
    const fMenuTxt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 108, 'RETURN TO MENU', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#f4e4c1',
      })
      .setOrigin(0.5);
    fMenu.on('pointerdown', () => this.game.events.emit('game:quitToMenu'));

    this.failOverlay.add([fDim, fTitle, this.failStarsText, fRetry, fRetryTxt, fMenu, fMenuTxt]);

    // Subscribe to GameScene events
    this.game.events.on('hud:update', this.onHudUpdate, this);
    this.game.events.on('hud:slowmo', this.onSlowMo, this);
    this.game.events.on('hud:banner', this.onBanner, this);
    this.game.events.on('hud:pause', this.onPause, this);
    this.game.events.on('hud:gameover', this.onGameOver, this);

    this.events.once('shutdown', () => {
      this.game.events.off('hud:update', this.onHudUpdate, this);
      this.game.events.off('hud:slowmo', this.onSlowMo, this);
      this.game.events.off('hud:banner', this.onBanner, this);
      this.game.events.off('hud:pause', this.onPause, this);
      this.game.events.off('hud:gameover', this.onGameOver, this);
    });
  }

  private onHudUpdate(data: HudSnapshot): void {
    const ratio = Phaser.Math.Clamp(data.hp / Math.max(1, data.maxHp), 0, 1);
    this.hpFill.setDisplaySize(172 * ratio, 14);
    this.hpFill.setFillStyle(ratio > 0.5 ? 0x52b788 : ratio > 0.3 ? 0xe9c46a : 0xe63946);
    this.hpText.setText(`HP ${Math.ceil(data.hp)}`);
    this.starText.setText(`★ ${data.stars}`);
    this.comboText.setText(data.combo > 1 ? `CHAIN x${data.combo}` : '');
    this.bombLabel.setText(`BOMB\nx${data.bombs}`);
    this.shieldLabel.setText(data.shieldActive ? 'SHIELD\nON' : `SHIELD\nx${data.shields}`);
    this.lowHpActive = data.hp > 0 && ratio <= 0.3;
    if (!this.lowHpActive) {
      this.lowHpBorder.setVisible(false);
    }
  }

  private onSlowMo(active: boolean): void {
    if (this.pauseOverlay.visible || this.failOverlay.visible) return;
    this.slowMoOverlay.setVisible(active);
    this.slowMoSkillGroup.setVisible(active);
  }

  private onBanner(message: string): void {
    this.tweens.killTweensOf(this.bannerText);
    this.bannerText.setText(message).setAlpha(1).setY(230);
    this.tweens.add({
      targets: this.bannerText,
      y: 190,
      alpha: 0,
      duration: 1100,
      ease: 'Cubic.easeOut',
    });
  }

  private onPause(paused: boolean): void {
    this.pauseOverlay.setVisible(paused);
    if (paused) {
      this.slowMoOverlay.setVisible(false);
      this.slowMoSkillGroup.setVisible(false);
    }
  }

  private onGameOver(payload: { stars: number }): void {
    this.slowMoOverlay.setVisible(false);
    this.slowMoSkillGroup.setVisible(false);
    this.failStarsText.setText(`STARS COLLECTED: ★ ${payload.stars}`);
    this.failOverlay.setVisible(true);
  }

  public update(): void {
    if (this.lowHpActive) {
      this.lowHpBorder.setVisible(true);
      this.lowHpBorder.setAlpha(0.35 + Math.abs(Math.sin(performance.now() * 0.006)) * 0.45);
    }
  }
}
