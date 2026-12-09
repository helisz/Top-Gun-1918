import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, getSafeAreaInsets } from '../config/constants';
import { createCrispText, setupLogicalCamera } from '../config/render';
import { createBrassButton, createBrassPanel, createBrassPill } from '../ui/VintageUi';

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
  private failAdvanceGroup!: Phaser.GameObjects.Container;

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
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0b132b, 0.24)
      .setVisible(false);

    // Top-left: Vintage cockpit brass HP gauge + tick marks + star pill
    createBrassPanel(this, 102, topY + 12, 178, 24, {
      fill: 0x16130f,
      border: 0xc9a35e,
      rivets: false,
      shadow: true,
    });

    this.hpFill = this.add.rectangle(17, topY + 5, 170, 14, 0x52b788, 1).setOrigin(0, 0);
    // Aviation gauge tick marks
    const ticks = this.add.graphics();
    ticks.lineStyle(1, 0x141210, 0.45);
    for (let tx = 50; tx < 180; tx += 34) {
      ticks.lineBetween(tx, topY + 5, tx, topY + 19);
    }

    this.hpText = createCrispText(this, 22, topY + 5, 'HP 100', {
      fontFamily: 'monospace',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#141210',
      strokeThickness: 2,
    });

    const starPill = createBrassPill(this, 62, topY + 42, 98, 24, '★ 0', '#ffd166', '14px');
    this.starText = starPill.label;

    // Top-center: Riveted 5-Phase Pill OR Boss HP Gauge
    const phasePill = createBrassPill(this, GAME_WIDTH / 2, topY + 14, 126, 26, 'PHASE 1 / 5', '#f4e4c1', '13px');
    this.phaseBadgeText = phasePill.label;

    this.bossBarGroup = this.add.container(0, 0).setVisible(false);
    const bPanel = createBrassPanel(this, GAME_WIDTH / 2, topY + 28, 232, 20, {
      fill: 0x1f1010,
      border: 0xff595e,
      rivets: false,
    });
    this.bossBarFill = this.add
      .rectangle(GAME_WIDTH / 2 - 110, topY + 28, 220, 10, 0xe63946)
      .setOrigin(0, 0.5);
    this.bossBarName = createCrispText(this, GAME_WIDTH / 2, topY + 9, 'BOSS', {
      fontFamily: 'monospace',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#ffd166',
      stroke: '#141210',
      strokeThickness: 3,
    }).setOrigin(0.5);
    this.bossBarGroup.add([bPanel, this.bossBarFill, this.bossBarName]);

    // Top-right: Riveted Brass Pause Button (44x44) + Combo
    createBrassButton(
      this,
      GAME_WIDTH - 34,
      topY + 16,
      44,
      44,
      '❚❚',
      'dark',
      () => this.game.events.emit('game:togglePause'),
      '15px'
    );

    this.comboText = createCrispText(this, GAME_WIDTH - 66, topY + 8, '', {
      fontFamily: 'monospace',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#ffd166',
      stroke: '#1a1714',
      strokeThickness: 4,
    }).setOrigin(1, 0);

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
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0d0b09, 0.74).setInteractive();
    const panel = createBrassPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 340, 290, { fill: 0x201c18, border: 0xd4a359 });
    const title = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 86, 'PAUSED', {
      fontFamily: 'Georgia, serif',
      fontSize: '38px',
      fontStyle: 'bold',
      color: '#f4e4c1',
    }).setOrigin(0.5);
    const resume = createBrassButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 2,
      244,
      56,
      '继续战斗 RESUME',
      'olive',
      () => this.game.events.emit('game:togglePause'),
      '17px'
    );
    const quit = createBrassButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 78,
      244,
      50,
      '返回选关 STAGE SELECT',
      'dark',
      () => this.game.events.emit('game:quitToSelect'),
      '14px'
    );
    this.pauseOverlay.add([dim, panel, title, resume.container, quit.container]);
  }

  private buildFailOverlay(): void {
    this.failOverlay = this.add.container(0, 0).setVisible(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x160a0a, 0.84).setInteractive();
    const panel = createBrassPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 + 4, 410, 404, {
      fill: 0x241917,
      border: 0xd96b52,
    });
    const title = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 144, '战机坠毁 · PHASE FAILED', {
      fontFamily: 'Georgia, serif',
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#ff7b7b',
    }).setOrigin(0.5);
    this.failStarsText = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 96, '', {
      fontFamily: 'monospace',
      fontSize: '15px',
      color: '#ffd166',
    }).setOrigin(0.5);

    const retry = createBrassButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 - 24,
      332,
      58,
      '重开本阶段（无任何惩罚）',
      'olive',
      () => {
        this.failOverlay.setVisible(false);
        this.game.events.emit('game:retryPhase');
      },
      '16px'
    );

    const adv = createBrassButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 56,
      332,
      64,
      '强行突进下一阶段（带惩罚）\n-30% 阶段星星 · 70% 血量开局',
      'crimson',
      () => {
        this.failOverlay.setVisible(false);
        this.game.events.emit('game:advanceWithPenalty');
      },
      '13px'
    );
    this.failAdvanceGroup = adv.container;

    const hangar = createBrassButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 140,
      332,
      48,
      '返回机库升级（保留 50% 本局星星）',
      'dark',
      () => this.game.events.emit('game:quitToHangar'),
      '13px'
    );

    this.failOverlay.add([dim, panel, title, this.failStarsText, retry.container, adv.container, hangar.container]);
  }

  private buildMerchantOverlay(): void {
    this.merchantOverlay = this.add.container(0, 0).setVisible(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x14120e, 0.86).setInteractive();
    const card = createBrassPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 464, 570, {
      fill: 0x241f19,
      border: 0xffb703,
    });

    const title = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 236, 'Phase 4 · 战地黑市商人 🛒', {
      fontFamily: 'Georgia, serif',
      fontSize: '24px',
      fontStyle: 'bold',
      color: '#ffd166',
    }).setOrigin(0.5);

    this.merchantStarText = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 196, '可用星星：★ 0', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#f4e4c1',
    }).setOrigin(0.5);

    const items: Array<{ id: string; label: string; cost: number; dy: number }> = [
      { id: 'repair', label: '紧急满血维修 (+100% HP)', cost: 35, dy: -124 },
      { id: 'shield', label: '偏转护盾充能 (+1 护盾)', cost: 45, dy: -52 },
      { id: 'bomb', label: '高爆航弹补给 (+1 航弹)', cost: 50, dy: 20 },
      { id: 'overdrive', label: 'Boss战过载弹药 (开局 8s)', cost: 55, dy: 92 },
    ];

    const nodes: Phaser.GameObjects.GameObject[] = [dim, card, title, this.merchantStarText];
    for (const it of items) {
      const btn = createBrassButton(
        this,
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 + it.dy,
        388,
        54,
        `${it.label}  —  ★ ${it.cost}`,
        'slate',
        () => this.game.events.emit('game:merchantBuy', { id: it.id, cost: it.cost }),
        '14px'
      );
      nodes.push(btn.container);
    }

    const goBoss = createBrassButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 196,
      352,
      62,
      '出发！进入 Phase 5 Boss 决战 ▶',
      'crimson',
      () => {
        this.merchantOverlay.setVisible(false);
        this.game.events.emit('game:merchantDone');
      },
      '17px'
    );

    nodes.push(goBoss.container);
    this.merchantOverlay.add(nodes);
  }

  private buildVictoryOverlay(): void {
    this.victoryOverlay = this.add.container(0, 0).setVisible(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0d1812, 0.86).setInteractive();
    const card = createBrassPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 456, 520, {
      fill: 0x1b2922,
      border: 0x74c69d,
    });
    const title = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 205, 'STAGE CLEARED!', {
      fontFamily: 'Georgia, serif',
      fontSize: '34px',
      fontStyle: 'bold',
      color: '#ffd166',
    }).setOrigin(0.5);

    this.victoryBodyText = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 55, '', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#f4e4c1',
      align: 'center',
      lineSpacing: 12,
    }).setOrigin(0.5);

    const hangar = createBrassButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 110,
      306,
      54,
      '前往机库升级',
      'olive',
      () => this.game.events.emit('game:quitToHangar'),
      '17px'
    );

    const select = createBrassButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 184,
      306,
      54,
      '返回战区选关',
      'crimson',
      () => this.game.events.emit('game:quitToSelect'),
      '17px'
    );

    this.victoryOverlay.add([dim, card, title, this.victoryBodyText, hangar.container, select.container]);
  }

  private onHudUpdate(data: HudSnapshot): void {
    const ratio = Phaser.Math.Clamp(data.hp / Math.max(1, data.maxHp), 0, 1);
    this.hpFill.setDisplaySize(170 * ratio, 14);
    this.hpFill.setFillStyle(ratio > 0.5 ? 0x52b788 : ratio > 0.3 ? 0xe9c46a : 0xe63946);
    this.hpText.setText(`HP ${Math.ceil(data.hp)}/${data.maxHp}`);
    this.starText.setText(`★ ${data.stars}`);
    this.comboText.setText(data.combo > 1 ? `CHAIN x${data.combo}` : '');
    this.bombLabel.setText(`BOMB\nx${data.bombs}`);
    this.shieldLabel.setText(data.shieldActive ? 'SHIELD\nON' : `SHIELD\nx${data.shields}`);

    if (data.bossName && typeof data.bossHpRatio === 'number' && data.bossHpRatio > 0) {
      this.phaseBadgeText.parentContainer?.setVisible(false);
      this.bossBarGroup.setVisible(true);
      this.bossBarName.setText(data.bossName);
      this.bossBarFill.setDisplaySize(220 * Phaser.Math.Clamp(data.bossHpRatio, 0, 1), 10);
    } else {
      this.bossBarGroup.setVisible(false);
      this.phaseBadgeText.parentContainer?.setVisible(true);
      this.phaseBadgeText.setText(`PHASE ${data.phase} / 5`);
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
    this.failAdvanceGroup.setVisible(payload.phase < 5);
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
