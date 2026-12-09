import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, getSafeAreaInsets } from '../config/constants';
import { createCrispText, setupLogicalCamera } from '../config/render';
import { audioManager } from '../core/AudioManager';

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  stars: number;
  bombs: number;
  shields: number;
  shieldActive: boolean;
  overdriveActive: boolean;
  combo: number;
  phase: number; // 1..5
  bossName?: string;
  bossHpRatio?: number; // 0..1 when boss active
}

export interface VictorySnapshot {
  stageName: string;
  starsEarned: number;
  medals: [boolean, boolean, boolean, boolean];
  unlockedCardName?: string | null;
}

export class HudScene extends Phaser.Scene {
  private hpFill!: Phaser.GameObjects.Rectangle;
  private hpText!: Phaser.GameObjects.Text;
  private starText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private bannerText!: Phaser.GameObjects.Text;

  private phaseBadgeText!: Phaser.GameObjects.Text;
  private bossBarGroup!: Phaser.GameObjects.Container;
  private bossBarFill!: Phaser.GameObjects.Rectangle;
  private bossBarName!: Phaser.GameObjects.Text;

  private lowHpBorder!: Phaser.GameObjects.Rectangle;
  private slowMoOverlay!: Phaser.GameObjects.Rectangle;
  private slowMoSkillGroup!: Phaser.GameObjects.Container;
  private bombLabel!: Phaser.GameObjects.Text;
  private shieldLabel!: Phaser.GameObjects.Text;

  private pauseOverlay!: Phaser.GameObjects.Container;
  private failOverlay!: Phaser.GameObjects.Container;
  private failStarsText!: Phaser.GameObjects.Text;
  private failAdvanceBtn!: Phaser.GameObjects.Rectangle;
  private failAdvanceTxt!: Phaser.GameObjects.Text;

  private merchantOverlay!: Phaser.GameObjects.Container;
  private merchantStarText!: Phaser.GameObjects.Text;

  private victoryOverlay!: Phaser.GameObjects.Container;
  private victoryBodyText!: Phaser.GameObjects.Text;

  private lowHpActive = false;

  constructor() {
    super('HudScene');
  }

  public create(): void {
    // Dedicated UI camera completely isolated from GameScene's shaking/scrolling world cameras
    setupLogicalCamera(this.cameras.main, true);
    const safe = getSafeAreaInsets(this.game.canvas);
    const topY = safe.top + 14;
    const bottomY = GAME_HEIGHT - safe.bottom - 76;

    this.lowHpBorder = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH - 8, GAME_HEIGHT - 8)
      .setStrokeStyle(10, 0xd62828, 0.55)
      .setVisible(false);

    this.slowMoOverlay = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0b132b, 0.22)
      .setVisible(false);

    // Top-left: HP bar + Star counter
    this.add
      .rectangle(14, topY, 166, 18, 0x1a1714, 0.85)
      .setOrigin(0, 0)
      .setStrokeStyle(1.5, 0xf4e4c1, 0.6);

    this.hpFill = this.add.rectangle(16, topY + 2, 162, 14, 0x52b788, 1).setOrigin(0, 0);
    this.hpText = createCrispText(this, 20, topY + 2, 'HP 100', {
      fontFamily: 'monospace',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#ffffff',
    });

    this.starText = createCrispText(this, 14, topY + 22, '★ 0', {
      fontFamily: 'monospace',
      fontSize: '17px',
      fontStyle: 'bold',
      color: '#ffb703',
      stroke: '#1a1714',
      strokeThickness: 4,
    });

    // Top-center: 5-Phase Indicator OR Boss HP Bar
    this.phaseBadgeText = createCrispText(this, GAME_WIDTH / 2, topY + 12, 'PHASE 1 / 5', {
        fontFamily: 'monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#f4e4c1',
        backgroundColor: 'rgba(20,18,16,0.72)',
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5, 0.5);

    this.bossBarGroup = this.add.container(0, 0).setVisible(false);
    const bBg = this.add
      .rectangle(GAME_WIDTH / 2, topY + 28, 220, 14, 0x1a1010, 0.9)
      .setStrokeStyle(1.5, 0xff595e);
    this.bossBarFill = this.add
      .rectangle(GAME_WIDTH / 2 - 108, topY + 28, 216, 10, 0xe63946)
      .setOrigin(0, 0.5);
    this.bossBarName = createCrispText(this, GAME_WIDTH / 2, topY + 10, 'BOSS', {
        fontFamily: 'monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ff9b85',
        stroke: '#000',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.bossBarGroup.add([bBg, this.bossBarFill, this.bossBarName]);

    // Top-right: Pause button (44x44) + Combo
    const pauseBg = this.add
      .rectangle(GAME_WIDTH - 32, topY + 14, 44, 44, 0x1a1714, 0.72)
      .setStrokeStyle(1.5, 0xf4e4c1, 0.65)
      .setInteractive({ useHandCursor: true });
    createCrispText(this, GAME_WIDTH - 32, topY + 14, '❚❚', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#f4e4c1',
      })
      .setOrigin(0.5);
    pauseBg.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      this.game.events.emit('game:togglePause');
    });

    this.comboText = createCrispText(this, GAME_WIDTH - 64, topY + 8, '', {
        fontFamily: 'monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffd166',
        stroke: '#1a1714',
        strokeThickness: 4,
      })
      .setOrigin(1, 0);

    // Announcement banner
    this.bannerText = createCrispText(this, GAME_WIDTH / 2, 235, '', {
        fontFamily: 'monospace',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffd166',
        stroke: '#1a1714',
        strokeThickness: 6,
        align: 'center',
      })
      .setOrigin(0.5)
      .setAlpha(0);

    // Release Slow-Mo quick skill buttons
    this.slowMoSkillGroup = this.add.container(0, 0).setVisible(false);
    const shieldBtn = this.add
      .circle(86, bottomY, 44, 0x1d3557, 0.88)
      .setStrokeStyle(3, 0x90e0ef)
      .setInteractive({ useHandCursor: true });
    this.shieldLabel = createCrispText(this, 86, bottomY, 'SHIELD\nx2', {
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
    this.bombLabel = createCrispText(this, GAME_WIDTH - 86, bottomY, 'BOMB\nx2', {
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

    const slowHint = createCrispText(this, GAME_WIDTH / 2, bottomY, '0.25x BULLET TIME', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#90e0ef',
        stroke: '#000',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.slowMoSkillGroup.add([shieldBtn, this.shieldLabel, bombBtn, this.bombLabel, slowHint]);

    this.buildPauseOverlay();
    this.buildFailOverlay();
    this.buildMerchantOverlay();
    this.buildVictoryOverlay();

    this.game.events.on('hud:update', this.onHudUpdate, this);
    this.game.events.on('hud:slowmo', this.onSlowMo, this);
    this.game.events.on('hud:banner', this.onBanner, this);
    this.game.events.on('hud:pause', this.onPause, this);
    this.game.events.on('hud:gameover', this.onGameOver, this);
    this.game.events.on('hud:merchant', this.onMerchantOpen, this);
    this.game.events.on('hud:victory', this.onVictory, this);
    this.game.events.on('game:viewportResized', this.onViewportResized, this);

    this.events.once('shutdown', () => {
      this.game.events.off('hud:update', this.onHudUpdate, this);
      this.game.events.off('hud:slowmo', this.onSlowMo, this);
      this.game.events.off('hud:banner', this.onBanner, this);
      this.game.events.off('hud:pause', this.onPause, this);
      this.game.events.off('hud:gameover', this.onGameOver, this);
      this.game.events.off('hud:merchant', this.onMerchantOpen, this);
      this.game.events.off('hud:victory', this.onVictory, this);
      this.game.events.off('game:viewportResized', this.onViewportResized, this);
    });
  }

  private onViewportResized(): void {
    setupLogicalCamera(this.cameras.main, true);
    this.lowHpBorder.setPosition(GAME_WIDTH / 2, GAME_HEIGHT / 2).setSize(GAME_WIDTH - 8, GAME_HEIGHT - 8);
    this.slowMoOverlay.setPosition(GAME_WIDTH / 2, GAME_HEIGHT / 2).setSize(GAME_WIDTH, GAME_HEIGHT);
  }

  private buildPauseOverlay(): void {
    this.pauseOverlay = this.add.container(0, 0).setVisible(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0d0b09, 0.72).setInteractive();
    const title = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 76, 'PAUSED', {
        fontFamily: 'Georgia, serif',
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#f4e4c1',
      })
      .setOrigin(0.5);
    const resumeBtn = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 8, 240, 56, 0x3b6e4c)
      .setStrokeStyle(2, 0xf4e4c1)
      .setInteractive({ useHandCursor: true });
    const resumeTxt = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 + 8, '继续战斗 RESUME', { fontSize: '18px', fontStyle: 'bold', color: '#fff' }).setOrigin(0.5);
    resumeBtn.on('pointerdown', () => this.game.events.emit('game:togglePause'));

    const quitBtn = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 84, 240, 50, 0x3d352e)
      .setStrokeStyle(2, 0xb8ad98)
      .setInteractive({ useHandCursor: true });
    const quitTxt = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 + 84, '返回选关 STAGE SELECT', { fontSize: '15px', color: '#f4e4c1' }).setOrigin(0.5);
    quitBtn.on('pointerdown', () => this.game.events.emit('game:quitToSelect'));

    this.pauseOverlay.add([dim, title, resumeBtn, resumeTxt, quitBtn, quitTxt]);
  }

  private buildFailOverlay(): void {
    this.failOverlay = this.add.container(0, 0).setVisible(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x1a0b0b, 0.82).setInteractive();
    const title = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 140, '战机坠毁 · PHASE FAILED', {
        fontFamily: 'Georgia, serif',
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#ff6b6b',
      })
      .setOrigin(0.5);
    this.failStarsText = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 92, '', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    // Option 1: Penalty-free Retry
    const retryBtn = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 18, 320, 62, 0x2d6a4f)
      .setStrokeStyle(2.5, 0x95d5b2)
      .setInteractive({ useHandCursor: true });
    const retryTxt = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 18, '重开本阶段（无任何惩罚）', {
        fontFamily: 'sans-serif',
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    retryBtn.on('pointerdown', () => {
      this.failOverlay.setVisible(false);
      this.game.events.emit('game:retryPhase');
    });

    // Option 2: Advance to Next Phase with Penalty (Phase 1..4 only)
    this.failAdvanceBtn = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 64, 320, 66, 0x7f3b1c)
      .setStrokeStyle(2, 0xffb703)
      .setInteractive({ useHandCursor: true });
    this.failAdvanceTxt = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 + 64, '强行突进下一阶段（带惩罚）\n-30% 阶段星星 · 70% 血量开局', {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffe8a3',
        align: 'center',
      })
      .setOrigin(0.5);
    this.failAdvanceBtn.on('pointerdown', () => {
      this.failOverlay.setVisible(false);
      this.game.events.emit('game:advanceWithPenalty');
    });

    // Option 3: Return to Hangar (keep 50% run stars)
    const hangarBtn = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 148, 320, 50, 0x32363d)
      .setStrokeStyle(2, 0xb8ad98)
      .setInteractive({ useHandCursor: true });
    const hangarTxt = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 + 148, '返回机库升级（保留 50% 本局星星）', {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: '#f4e4c1',
      })
      .setOrigin(0.5);
    hangarBtn.on('pointerdown', () => this.game.events.emit('game:quitToHangar'));

    this.failOverlay.add([dim, title, this.failStarsText, retryBtn, retryTxt, this.failAdvanceBtn, this.failAdvanceTxt, hangarBtn, hangarTxt]);
  }

  private buildMerchantOverlay(): void {
    this.merchantOverlay = this.add.container(0, 0).setVisible(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x14120e, 0.85).setInteractive();
    const card = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 460, 580, 0x24201a).setStrokeStyle(3, 0xffb703);

    const title = createCrispText(this, GAME_WIDTH / 2, 232, 'Phase 4 · 战地黑市商人 🛒', {
        fontFamily: 'Georgia, serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    this.merchantStarText = createCrispText(this, GAME_WIDTH / 2, 272, '可用星星：★ 0', {
        fontFamily: 'monospace',
        fontSize: '17px',
        color: '#f4e4c1',
      })
      .setOrigin(0.5);

    const items: Array<{ id: string; label: string; cost: number; y: number }> = [
      { id: 'repair', label: '紧急满血维修 (+100% HP)', cost: 35, y: 342 },
      { id: 'shield', label: '偏转护盾充能 (+1 护盾)', cost: 45, y: 416 },
      { id: 'bomb', label: '高爆航弹补给 (+1 航弹)', cost: 50, y: 490 },
      { id: 'overdrive', label: 'Boss战过载弹药 (开局 8s)', cost: 55, y: 564 },
    ];

    const nodes: Phaser.GameObjects.GameObject[] = [dim, card, title, this.merchantStarText];
    for (const it of items) {
      const btn = this.add
        .rectangle(GAME_WIDTH / 2, it.y, 380, 56, 0x332d24)
        .setStrokeStyle(2, 0xb89c6e)
        .setInteractive({ useHandCursor: true });
      const txt = createCrispText(this, GAME_WIDTH / 2, it.y, `${it.label}   —   ★ ${it.cost}`, {
          fontFamily: 'sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#fff8eb',
        })
        .setOrigin(0.5);
      btn.on('pointerdown', () => {
        audioManager.unlock();
        this.game.events.emit('game:merchantBuy', { id: it.id, cost: it.cost });
      });
      nodes.push(btn, txt);
    }

    const goBoss = this.add
      .rectangle(GAME_WIDTH / 2, 674, 340, 62, 0xb84a27)
      .setStrokeStyle(3, 0xffd166)
      .setInteractive({ useHandCursor: true });
    const goBossTxt = createCrispText(this, GAME_WIDTH / 2, 674, '出发！进入 Phase 5 Boss 决战 ▶', {
        fontFamily: 'sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#fff8eb',
      })
      .setOrigin(0.5);
    goBoss.on('pointerdown', () => {
      this.merchantOverlay.setVisible(false);
      this.game.events.emit('game:merchantDone');
    });

    nodes.push(goBoss, goBossTxt);
    this.merchantOverlay.add(nodes);
  }

  private buildVictoryOverlay(): void {
    this.victoryOverlay = this.add.container(0, 0).setVisible(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0d1812, 0.86).setInteractive();
    const card = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 450, 520, 0x1b2922).setStrokeStyle(3, 0x52b788);
    const title = createCrispText(this, GAME_WIDTH / 2, 265, 'STAGE CLEARED!', {
        fontFamily: 'Georgia, serif',
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    this.victoryBodyText = createCrispText(this, GAME_WIDTH / 2, 420, '', {
        fontFamily: 'monospace',
        fontSize: '17px',
        color: '#f4e4c1',
        align: 'center',
        lineSpacing: 14,
      })
      .setOrigin(0.5);

    const hangarBtn = this.add
      .rectangle(GAME_WIDTH / 2, 575, 300, 56, 0x2f5e44)
      .setStrokeStyle(2, 0xf4e4c1)
      .setInteractive({ useHandCursor: true });
    const hangarTxt = createCrispText(this, GAME_WIDTH / 2, 575, '前往机库升级', { fontSize: '18px', fontStyle: 'bold', color: '#fff' }).setOrigin(0.5);
    hangarBtn.on('pointerdown', () => this.game.events.emit('game:quitToHangar'));

    const selectBtn = this.add
      .rectangle(GAME_WIDTH / 2, 650, 300, 54, 0xb84a27)
      .setStrokeStyle(2, 0xffd166)
      .setInteractive({ useHandCursor: true });
    const selectTxt = createCrispText(this, GAME_WIDTH / 2, 650, '返回战区选关', { fontSize: '18px', fontStyle: 'bold', color: '#fff' }).setOrigin(0.5);
    selectBtn.on('pointerdown', () => this.game.events.emit('game:quitToSelect'));

    this.victoryOverlay.add([dim, card, title, this.victoryBodyText, hangarBtn, hangarTxt, selectBtn, selectTxt]);
  }

  private onHudUpdate(data: HudSnapshot): void {
    const ratio = Phaser.Math.Clamp(data.hp / Math.max(1, data.maxHp), 0, 1);
    this.hpFill.setDisplaySize(162 * ratio, 14);
    this.hpFill.setFillStyle(ratio > 0.5 ? 0x52b788 : ratio > 0.3 ? 0xe9c46a : 0xe63946);
    this.hpText.setText(`HP ${Math.ceil(data.hp)}/${data.maxHp}`);
    this.starText.setText(`★ ${data.stars}`);
    this.comboText.setText(data.combo > 1 ? `CHAIN x${data.combo}` : '');
    this.bombLabel.setText(`BOMB\nx${data.bombs}`);
    this.shieldLabel.setText(data.shieldActive ? 'SHIELD\nON' : `SHIELD\nx${data.shields}`);

    if (data.bossName && typeof data.bossHpRatio === 'number' && data.bossHpRatio > 0) {
      this.phaseBadgeText.setVisible(false);
      this.bossBarGroup.setVisible(true);
      this.bossBarName.setText(data.bossName);
      this.bossBarFill.setDisplaySize(216 * Phaser.Math.Clamp(data.bossHpRatio, 0, 1), 10);
    } else {
      this.bossBarGroup.setVisible(false);
      this.phaseBadgeText.setVisible(true).setText(`PHASE ${data.phase} / 5`);
    }

    this.lowHpActive = data.hp > 0 && ratio <= 0.3;
    if (!this.lowHpActive) this.lowHpBorder.setVisible(false);
  }

  private onSlowMo(active: boolean): void {
    if (this.pauseOverlay.visible || this.failOverlay.visible || this.merchantOverlay.visible || this.victoryOverlay.visible) {
      return;
    }
    this.slowMoOverlay.setVisible(active);
    this.slowMoSkillGroup.setVisible(active);
  }

  private onBanner(message: string): void {
    this.tweens.killTweensOf(this.bannerText);
    this.bannerText.setText(message).setAlpha(1).setY(235);
    this.tweens.add({
      targets: this.bannerText,
      y: 195,
      alpha: 0,
      duration: 1200,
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

  private onGameOver(payload: { stars: number; phase: number }): void {
    this.slowMoOverlay.setVisible(false);
    this.slowMoSkillGroup.setVisible(false);
    this.failStarsText.setText(`当前阶段：Phase ${payload.phase} / 5   •   已收集：★ ${payload.stars}`);
    const canAdvance = payload.phase < 5;
    this.failAdvanceBtn.setVisible(canAdvance);
    this.failAdvanceTxt.setVisible(canAdvance);
    this.failOverlay.setVisible(true);
  }

  private onMerchantOpen(payload: { totalStars: number }): void {
    this.slowMoOverlay.setVisible(false);
    this.slowMoSkillGroup.setVisible(false);
    this.merchantStarText.setText(`可用星星（局内+机库）：★ ${payload.totalStars}`);
    this.merchantOverlay.setVisible(true);
  }

  private onVictory(v: VictorySnapshot): void {
    this.slowMoOverlay.setVisible(false);
    this.slowMoSkillGroup.setVisible(false);
    const m = v.medals;
    const cardLine = v.unlockedCardName ? `\n🃏 获得王牌卡牌：【${v.unlockedCardName}】` : '';
    this.victoryBodyText.setText(
      `${v.stageName}\n\n` +
        `本关结算星星：+★ ${v.starsEarned}${cardLine}\n\n` +
        `${m[0] ? '★' : '☆'} 70% 敌军击毁\n` +
        `${m[1] ? '★' : '☆'} 100% 敌军全灭\n` +
        `${m[2] ? '★' : '☆'} 营救全部友军\n` +
        `${m[3] ? '★' : '☆'} 全程无伤通关`
    );
    this.victoryOverlay.setVisible(true);
  }

  public update(): void {
    if (this.lowHpActive) {
      this.lowHpBorder.setVisible(true);
      this.lowHpBorder.setAlpha(0.35 + Math.abs(Math.sin(performance.now() * 0.006)) * 0.45);
    }
  }
}
