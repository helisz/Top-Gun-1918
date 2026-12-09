import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, getSafeAreaInsets, tuning } from '../config/constants';
import { createCrispText, DISPLAY_FONT, setupLogicalCamera } from '../config/render';
import { audioManager } from '../core/AudioManager';
import { L } from '../core/i18n';
import { triggerHaptic } from '../ui/SceneTransition';
import { BrassButtonHandle, createBrassButton, createBrassPanel, createBrassPill } from '../ui/VintageUi';

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  stars: number;
  bombs: number;
  shields: number;
  shieldActive: boolean;
  shieldTimer?: number;
  shieldMax?: number;
  overdriveActive: boolean;
  overdriveTimer?: number;
  overdriveMax?: number;
  wingmanTimer?: number;
  wingmanMax?: number;
  combo: number;
  phase: number; // 1..5
  phaseStatusText?: string; // e.g. "P1 · 波次 4/10" or "P1 · 剩余 3 敌"
  bossName?: string;
  bossHp?: number;
  bossMaxHp?: number;
  bossHpRatio?: number; // 0..1 when boss active
  bossPartsAlive?: number;
  bossPartsTotal?: number;
  bossPhase2?: boolean;
}

export interface SplashEventPayload {
  title: string;
  subtitle?: string;
  tone: 'start' | 'complete' | 'gameover';
  durationMs?: number;
}

export interface MerchantSnapshot {
  totalStars: number;
  hpRatio?: number;
  bombs?: number;
  shields?: number;
  overdriveBought?: boolean;
}

export interface VictorySnapshot {
  stageName: string;
  starsEarned: number;
  medals: [boolean, boolean, boolean, boolean];
  unlockedCardName?: string | null;
}

interface BuffBarUI {
  key: 'overdrive' | 'shield' | 'wingman';
  container: Phaser.GameObjects.Container;
  fill: Phaser.GameObjects.Rectangle;
  timeText: Phaser.GameObjects.Text;
  maxWidth: number;
}

interface MerchantRowUI {
  id: string;
  baseLabel: string;
  cost: number;
  handle: BrassButtonHandle;
}

export class HudScene extends Phaser.Scene {
  private playerHpGroup!: Phaser.GameObjects.Container;
  private hpFill!: Phaser.GameObjects.Rectangle;
  private hpText!: Phaser.GameObjects.Text;
  private starText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;

  private bannerGroup!: Phaser.GameObjects.Container;
  private bannerText!: Phaser.GameObjects.Text;

  private splashGroup!: Phaser.GameObjects.Container;
  private splashBg!: Phaser.GameObjects.Graphics;
  private splashTitle!: Phaser.GameObjects.Text;
  private splashSub!: Phaser.GameObjects.Text;
  private splashChars: Phaser.GameObjects.Text[] = [];
  private splashExitTimer: Phaser.Time.TimerEvent | null = null;

  private phaseBadgeText!: Phaser.GameObjects.Text;
  private bossBarGroup!: Phaser.GameObjects.Container;
  private bossBarFill!: Phaser.GameObjects.Rectangle;
  private bossBarName!: Phaser.GameObjects.Text;
  private bossHpText!: Phaser.GameObjects.Text;
  private bossPartsText!: Phaser.GameObjects.Text;

  private buffBars: BuffBarUI[] = [];
  private buffStartY = 0;

  private lowHpBorder!: Phaser.GameObjects.Rectangle;
  private slowMoOverlay!: Phaser.GameObjects.Rectangle;
  private slowMoHintPill!: Phaser.GameObjects.Container;

  // Always-visible tactical brass skill medallions (bottom-left Shield, bottom-right Bomb)
  private shieldMedallion!: Phaser.GameObjects.Container;
  private shieldCountText!: Phaser.GameObjects.Text;
  private shieldRingActive!: Phaser.GameObjects.Arc;
  private bombMedallion!: Phaser.GameObjects.Container;
  private bombCountText!: Phaser.GameObjects.Text;

  private lastBombs = 2;
  private lastShields = 2;
  private lastShieldActive = false;
  private overlayGuardUntil = 0;
  private slowMoActive = false;

  private pauseOverlay!: Phaser.GameObjects.Container;
  private bgmToggleBtn!: BrassButtonHandle;
  private failOverlay!: Phaser.GameObjects.Container;
  private failStarsText!: Phaser.GameObjects.Text;
  private failAdvanceGroup!: Phaser.GameObjects.Container;

  private merchantOverlay!: Phaser.GameObjects.Container;
  private merchantStarText!: Phaser.GameObjects.Text;
  private merchantRows: MerchantRowUI[] = [];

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
    const bottomY = GAME_HEIGHT - safe.bottom - 68;
    const playerHpY = bottomY + 20;
    const bossBarY = bottomY - 46;
    this.buffStartY = topY + 42;

    this.lowHpBorder = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH - 8, GAME_HEIGHT - 8)
      .setStrokeStyle(10, 0xd62828, 0.55)
      .setVisible(false);

    this.slowMoOverlay = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0b132b, 0.24)
      .setVisible(false);

    // Top-left: Star pill + stacked Live Buff Countdown Bars
    const starPill = createBrassPill(this, 62, topY + 14, 102, 26, '★ 0', '#ffd166', '15px');
    this.starText = starPill.label;

    // Live Buff Countdown Bars (stacked dynamically below Star pill)
    this.buildBuffBars();

    // Top-center: Riveted 5-Phase / Wave Progress Pill
    const phasePill = createBrassPill(
      this,
      GAME_WIDTH / 2,
      topY + 14,
      158,
      26,
      L('P1 · Wave 1/10', 'P1 · 波次 1/10'),
      '#f4e4c1',
      '12px'
    );
    this.phaseBadgeText = phasePill.label;

    // Bottom-center (aligned slightly below the two skill medallions): Player HP Bar (216px wide)
    this.playerHpGroup = this.add.container(GAME_WIDTH / 2, playerHpY);
    const pPanel = createBrassPanel(this, 0, 0, 216, 24, {
      fill: 0x16130f,
      border: 0xc9a35e,
      rivets: false,
      shadow: true,
    });
    this.hpFill = this.add.rectangle(-102, 0, 204, 14, 0x52b788, 1).setOrigin(0, 0.5);
    const ticks = this.add.graphics();
    ticks.lineStyle(1, 0x141210, 0.45);
    for (let tx = -68; tx <= 68; tx += 34) {
      ticks.lineBetween(tx, -7, tx, 7);
    }
    this.hpText = createCrispText(this, 0, 0, 'HP 100/100', {
      fontFamily: DISPLAY_FONT,
      fontSize: '15px',
      color: '#ffffff',
      stroke: '#141210',
      strokeThickness: 3,
    }).setOrigin(0.5);
    this.playerHpGroup.add([pPanel, this.hpFill, ticks, this.hpText]);

    // Above Player HP Bar: Longer Boss HP Gauge (296px wide) with centered Name, centered HP & Turret Pips
    this.bossBarGroup = this.add.container(GAME_WIDTH / 2, bossBarY).setVisible(false);
    const bPanel = createBrassPanel(this, 0, 0, 296, 24, {
      fill: 0x1f1010,
      border: 0xff595e,
      rivets: false,
      shadow: true,
    });
    this.bossBarFill = this.add.rectangle(-142, 0, 284, 14, 0xe63946).setOrigin(0, 0.5);
    this.bossBarName = createCrispText(this, 0, -23, L('BOSS', '首领'), {
      fontFamily: DISPLAY_FONT,
      fontSize: '20px',
      color: '#ffd166',
      stroke: '#141210',
      strokeThickness: 4,
    }).setOrigin(0.5);
    this.bossHpText = createCrispText(this, 0, 0, '', {
      fontFamily: DISPLAY_FONT,
      fontSize: '15px',
      color: '#ffffff',
      stroke: '#141210',
      strokeThickness: 3,
    }).setOrigin(0.5);
    this.bossPartsText = createCrispText(this, 0, 22, '', {
      fontFamily: 'monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#ff9b85',
      stroke: '#141210',
      strokeThickness: 3,
    }).setOrigin(0.5);
    this.bossBarGroup.add([bPanel, this.bossBarFill, this.bossBarName, this.bossHpText, this.bossPartsText]);

    // Top-right: Riveted Brass Pause Button (44x44) + Combo
    createBrassButton(
      this,
      GAME_WIDTH - 34,
      topY + 16,
      44,
      44,
      '❚❚',
      'dark',
      () => {
        if (this.failOverlay?.visible || this.merchantOverlay?.visible || this.victoryOverlay?.visible) return;
        this.game.events.emit('game:togglePause');
      },
      '15px'
    );

    this.comboText = createCrispText(this, GAME_WIDTH - 66, topY + 5, '', {
      fontFamily: DISPLAY_FONT,
      fontSize: '20px',
      color: '#ffd166',
      stroke: '#1a1714',
      strokeThickness: 4,
    }).setOrigin(1, 0);

    // Ribbon-backed Announcement Banner (for pickups / formation clear / merchant purchase toasts)
    this.bannerGroup = this.add.container(GAME_WIDTH / 2, 232).setDepth(80).setAlpha(0);
    const bannerBg = this.add.graphics();
    bannerBg.fillStyle(0x16120e, 0.84);
    bannerBg.fillRoundedRect(-210, -21, 420, 42, 8);
    bannerBg.lineStyle(1.5, 0xd4a359, 0.92);
    bannerBg.strokeRoundedRect(-210, -21, 420, 42, 8);
    this.bannerText = createCrispText(this, 0, 0, '', {
      fontFamily: 'sans-serif',
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#ffd166',
      stroke: '#141210',
      strokeThickness: 4,
      align: 'center',
    }).setOrigin(0.5);
    this.bannerGroup.add([bannerBg, this.bannerText]);

    // Big Dramatic Center-Screen Title Splash (PHASE X START / PHASE X COMPLETED! / GAME OVER)
    this.splashGroup = this.add.container(GAME_WIDTH / 2, Math.round(GAME_HEIGHT * 0.42)).setDepth(45).setAlpha(0);
    this.splashBg = this.add.graphics();
    this.splashTitle = createCrispText(this, 0, -10, '', {
      fontFamily: 'Georgia, serif',
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#ffd166',
      stroke: '#141210',
      strokeThickness: 7,
      align: 'center',
    }).setOrigin(0.5);
    this.splashSub = createCrispText(this, 0, 26, '', {
      fontFamily: 'sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#f4e4c1',
      stroke: '#141210',
      strokeThickness: 4,
      align: 'center',
    }).setOrigin(0.5);
    this.splashGroup.add([this.splashBg, this.splashTitle, this.splashSub]);

    // Always-visible Brass Tactical Skill Medallions (Shield left, Bomb right)
    this.buildSkillMedallions(bottomY);

    // Slow-Mo center indicator pill (positioned above Boss HP bar so it never overlaps HP bars)
    const slowPill = createBrassPill(
      this,
      GAME_WIDTH / 2,
      bottomY - 96,
      206,
      30,
      L('0.25x BULLET TIME · TAP SKILL', '0.25x 子弹时间 · 点击释放技能'),
      '#90e0ef',
      '12px'
    );
    this.slowMoHintPill = slowPill.container.setVisible(false);

    this.buildPauseOverlay();
    this.buildFailOverlay();
    this.buildMerchantOverlay();
    this.buildVictoryOverlay();

    this.game.events.on('hud:update', this.onHudUpdate, this);
    this.game.events.on('hud:slowmo', this.onSlowMo, this);
    this.game.events.on('hud:banner', this.onBanner, this);
    this.game.events.on('hud:splash', this.onSplash, this);
    this.game.events.on('hud:pause', this.onPause, this);
    this.game.events.on('hud:gameover', this.onGameOver, this);
    this.game.events.on('hud:merchant', this.onMerchantOpen, this);
    this.game.events.on('hud:victory', this.onVictory, this);
    this.game.events.on('game:viewportResized', this.onViewportResized, this);

    this.events.once('shutdown', () => {
      this.game.events.off('hud:update', this.onHudUpdate, this);
      this.game.events.off('hud:slowmo', this.onSlowMo, this);
      this.game.events.off('hud:banner', this.onBanner, this);
      this.game.events.off('hud:splash', this.onSplash, this);
      this.game.events.off('hud:pause', this.onPause, this);
      this.game.events.off('hud:gameover', this.onGameOver, this);
      this.game.events.off('hud:merchant', this.onMerchantOpen, this);
      this.game.events.off('hud:victory', this.onVictory, this);
      this.game.events.off('game:viewportResized', this.onViewportResized, this);
    });
  }

  private buildBuffBars(): void {
    const specs: Array<{ key: 'overdrive' | 'shield' | 'wingman'; label: string; color: number; textHex: string }> = [
      { key: 'overdrive', label: L('⚡OVERDRIVE', '⚡过载'), color: 0xffb703, textHex: '#ffd166' },
      { key: 'shield', label: L('🛡SHIELD', '🛡护盾'), color: 0x4cc9f0, textHex: '#90e0ef' },
      { key: 'wingman', label: L('✈WINGMAN', '✈僚机'), color: 0x52b788, textHex: '#95d5b2' },
    ];
    this.buffBars = [];
    for (const sp of specs) {
      const c = this.add.container(14, this.buffStartY).setVisible(false);
      const bg = this.add.graphics();
      bg.fillStyle(0x14120e, 0.84);
      bg.fillRoundedRect(0, 0, 158, 20, 6);
      bg.lineStyle(1, sp.color, 0.8);
      bg.strokeRoundedRect(0, 0, 158, 20, 6);

      const lbl = createCrispText(this, 6, 10, sp.label, {
        fontFamily: DISPLAY_FONT,
        fontSize: '14px',
        color: sp.textHex,
      }).setOrigin(0, 0.5);

      const barTrack = this.add.rectangle(80, 10, 44, 7, 0x26221c).setOrigin(0, 0.5);
      const fill = this.add.rectangle(80, 10, 44, 7, sp.color).setOrigin(0, 0.5);
      const timeText = createCrispText(this, 152, 10, '0.0s', {
        fontFamily: DISPLAY_FONT,
        fontSize: '13px',
        color: '#f4e4c1',
      }).setOrigin(1, 0.5);

      c.add([bg, lbl, barTrack, fill, timeText]);
      this.buffBars.push({ key: sp.key, container: c, fill, timeText, maxWidth: 44 });
    }
  }

  private buildSkillMedallions(bottomY: number): void {
    // Bottom-Left: Shield Brass Medallion
    this.shieldMedallion = this.add.container(64, bottomY).setScale(0.86).setAlpha(0.76);
    const sGfx = this.add.graphics();
    sGfx.fillStyle(0x000000, 0.4);
    sGfx.fillCircle(0, 3, 38);
    sGfx.fillStyle(0x162b44, 0.94);
    sGfx.fillCircle(0, 0, 36);
    sGfx.lineStyle(3, 0xd4a359, 1);
    sGfx.strokeCircle(0, 0, 36);
    sGfx.lineStyle(1.5, 0x90e0ef, 0.85);
    sGfx.strokeCircle(0, 0, 30);
    // Vector WWI Shield emblem
    sGfx.fillStyle(0x4cc9f0, 0.92);
    sGfx.fillRoundedRect(-11, -14, 22, 18, 4);
    sGfx.fillTriangle(-11, 2, 11, 2, 0, 15);
    sGfx.lineStyle(1.5, 0xe0fbfc, 1);
    sGfx.strokeRoundedRect(-11, -14, 22, 18, 4);

    this.shieldRingActive = this.add
      .arc(0, 0, 41, 0, 360, false, 0x4cc9f0, 0)
      .setStrokeStyle(3, 0x90e0ef, 0.95)
      .setVisible(false);

    const sTag = createCrispText(this, 0, 22, L('SHIELD', '护盾'), {
      fontFamily: DISPLAY_FONT,
      fontSize: '14px',
      color: '#e0fbfc',
      stroke: '#0d1b2a',
      strokeThickness: 3,
    }).setOrigin(0.5);

    const sBadgeBg = this.add.circle(26, -24, 13, 0x1a1510, 0.96).setStrokeStyle(1.5, 0xffd166);
    this.shieldCountText = createCrispText(this, 26, -24, 'x2', {
      fontFamily: DISPLAY_FONT,
      fontSize: '15px',
      color: '#ffd166',
    }).setOrigin(0.5);

    const sHit = this.add.circle(0, 0, 40, 0x000000, 0).setInteractive({ useHandCursor: true });
    sHit.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      if (this.isAnyOverlayVisible()) return;
      ev.stopPropagation();
      audioManager.unlock();
      const ready = this.lastShields > 0 && !this.lastShieldActive;
      this.playSkillMedallionFeedback(this.shieldMedallion, 0x90e0ef, ready);
      if (ready) {
        this.game.events.emit('game:useShield');
      }
    });

    this.shieldMedallion.add([sGfx, this.shieldRingActive, sTag, sBadgeBg, this.shieldCountText, sHit]);

    // Bottom-Right: Aerial Bomb Brass Medallion
    this.bombMedallion = this.add.container(GAME_WIDTH - 64, bottomY).setScale(0.86).setAlpha(0.76);
    const bGfx = this.add.graphics();
    bGfx.fillStyle(0x000000, 0.4);
    bGfx.fillCircle(0, 3, 38);
    bGfx.fillStyle(0x5c1d16, 0.94);
    bGfx.fillCircle(0, 0, 36);
    bGfx.lineStyle(3, 0xd4a359, 1);
    bGfx.strokeCircle(0, 0, 36);
    bGfx.lineStyle(1.5, 0xffb703, 0.85);
    bGfx.strokeCircle(0, 0, 30);
    // Vector WWI Aerial Bomb emblem
    bGfx.fillStyle(0xffd166, 0.95);
    bGfx.fillEllipse(0, 1, 16, 22);
    bGfx.fillStyle(0xe63946, 1);
    bGfx.fillRect(-7, -14, 14, 5);
    bGfx.fillStyle(0xfff3b0, 1);
    bGfx.fillTriangle(-5, -14, 5, -14, 0, -20);
    bGfx.fillRect(-8, 10, 16, 4);

    const bTag = createCrispText(this, 0, 22, L('BOMB', '航弹'), {
      fontFamily: DISPLAY_FONT,
      fontSize: '14px',
      color: '#fff3b0',
      stroke: '#2b0d09',
      strokeThickness: 3,
    }).setOrigin(0.5);

    const bBadgeBg = this.add.circle(-26, -24, 13, 0x1a1510, 0.96).setStrokeStyle(1.5, 0xffd166);
    this.bombCountText = createCrispText(this, -26, -24, 'x2', {
      fontFamily: DISPLAY_FONT,
      fontSize: '15px',
      color: '#ffd166',
    }).setOrigin(0.5);

    const bHit = this.add.circle(0, 0, 40, 0x000000, 0).setInteractive({ useHandCursor: true });
    bHit.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      if (this.isAnyOverlayVisible()) return;
      ev.stopPropagation();
      audioManager.unlock();
      const ready = this.lastBombs > 0;
      this.playSkillMedallionFeedback(this.bombMedallion, 0xffb703, ready);
      if (ready) {
        this.game.events.emit('game:useBomb');
      }
    });

    this.bombMedallion.add([bGfx, bTag, bBadgeBg, this.bombCountText, bHit]);
  }

  private playSkillMedallionFeedback(
    medallion: Phaser.GameObjects.Container,
    ringColor: number,
    ready: boolean
  ): void {
    const baseScale = this.slowMoActive ? 1.06 : 0.86;
    if (ready) {
      triggerHaptic(24);
      this.tweens.killTweensOf(medallion);
      medallion.setScale(baseScale * 0.8);
      this.tweens.add({
        targets: medallion,
        scale: baseScale * 1.15,
        duration: 90,
        ease: 'Back.easeOut',
        onComplete: () => {
          this.tweens.add({
            targets: medallion,
            scale: baseScale,
            duration: 120,
            ease: 'Quad.easeOut',
          });
        },
      });
      // Expanding tactical shockwave ring around medallion
      const pulse = this.add
        .circle(medallion.x, medallion.y, 38, ringColor, 0.25)
        .setStrokeStyle(3, ringColor, 0.95)
        .setDepth(55);
      this.tweens.add({
        targets: pulse,
        scale: 2.0,
        alpha: 0,
        duration: 280,
        ease: 'Cubic.easeOut',
        onComplete: () => pulse.destroy(),
      });
    } else {
      audioManager.playUiDeny();
      triggerHaptic(8);
      const originX = medallion === this.shieldMedallion ? 64 : GAME_WIDTH - 64;
      this.tweens.killTweensOf(medallion);
      medallion.setX(originX - 5);
      this.tweens.add({
        targets: medallion,
        x: originX + 5,
        duration: 45,
        yoyo: true,
        repeat: 1,
        onComplete: () => medallion.setX(originX),
      });
    }
  }

  private refreshSkillMedallionStyle(): void {
    const baseScale = this.slowMoActive ? 1.06 : 0.86;
    const baseAlpha = this.slowMoActive ? 1.0 : 0.76;

    const shieldAvailable = this.lastShields > 0 || this.lastShieldActive;
    this.shieldMedallion.setScale(baseScale).setAlpha(shieldAvailable ? baseAlpha : 0.34);
    this.shieldRingActive.setVisible(this.lastShieldActive);

    const bombAvailable = this.lastBombs > 0;
    this.bombMedallion.setScale(baseScale).setAlpha(bombAvailable ? baseAlpha : 0.34);
  }

  private onViewportResized(): void {
    setupLogicalCamera(this.cameras.main, true);
    const safe = getSafeAreaInsets(this.game.canvas);
    const bottomY = GAME_HEIGHT - safe.bottom - 68;
    this.lowHpBorder.setPosition(GAME_WIDTH / 2, GAME_HEIGHT / 2).setSize(GAME_WIDTH - 8, GAME_HEIGHT - 8);
    this.slowMoOverlay.setPosition(GAME_WIDTH / 2, GAME_HEIGHT / 2).setSize(GAME_WIDTH, GAME_HEIGHT);
    this.shieldMedallion.setPosition(64, bottomY);
    this.bombMedallion.setPosition(GAME_WIDTH - 64, bottomY);
    this.playerHpGroup.setPosition(GAME_WIDTH / 2, bottomY + 20);
    this.bossBarGroup.setPosition(GAME_WIDTH / 2, bottomY - 46);
    this.slowMoHintPill.setPosition(GAME_WIDTH / 2, bottomY - 96);
  }

  private isAnyOverlayVisible(): boolean {
    return Boolean(
      this.pauseOverlay?.visible ||
        this.failOverlay?.visible ||
        this.merchantOverlay?.visible ||
        this.victoryOverlay?.visible
    );
  }

  private buildPauseOverlay(): void {
    this.pauseOverlay = this.add.container(0, 0).setDepth(60).setVisible(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0d0b09, 0.74);
    const panel = createBrassPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 348, 356, { fill: 0x201c18, border: 0xd4a359 });
    const title = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 122, L('PAUSED', '暂停中'), {
      fontFamily: DISPLAY_FONT,
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#f4e4c1',
    }).setOrigin(0.5);
    const resume = createBrassButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 - 38,
      252,
      54,
      L('RESUME', '继续战斗'),
      'olive',
      () => this.game.events.emit('game:togglePause'),
      '17px'
    );
    const bgmBtn = createBrassButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 34,
      252,
      50,
      this.getBgmButtonLabel(),
      'slate',
      () => {
        tuning.bgmEnabled = !tuning.bgmEnabled;
        try {
          localStorage.setItem('topgun1918_bgm', tuning.bgmEnabled ? '1' : '0');
        } catch {
          // ignore storage errors
        }
        bgmBtn.label.setText(this.getBgmButtonLabel());
        this.game.events.emit('game:bgmChanged', tuning.bgmEnabled);
      },
      '15px'
    );
    this.bgmToggleBtn = bgmBtn;
    const quit = createBrassButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 106,
      252,
      50,
      L('STAGE SELECT', '返回选关'),
      'dark',
      () => this.game.events.emit('game:quitToSelect'),
      '14px'
    );
    this.pauseOverlay.add([dim, panel, title, resume.container, bgmBtn.container, quit.container]);
  }

  private getBgmButtonLabel(): string {
    return tuning.bgmEnabled ? L('BGM: ON 🔊', '背景音乐 BGM：开启 🔊') : L('BGM: OFF 🔇', '背景音乐 BGM：关闭 🔇');
  }

  private buildFailOverlay(): void {
    this.failOverlay = this.add.container(0, 0).setDepth(60).setVisible(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x160a0a, 0.84);
    const panel = createBrassPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 + 4, 410, 404, {
      fill: 0x241917,
      border: 0xd96b52,
    });
    const title = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 144, L('PHASE FAILED', '战机坠毁'), {
      fontFamily: DISPLAY_FONT,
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
      L('RETRY PHASE (No Penalty)', '重开本阶段（无任何惩罚）'),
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
      L(
        'FORCE ADVANCE (Penalty)\n-30% Phase Stars · Start at 70% HP',
        '强行突进下一阶段（带惩罚）\n-30% 阶段星星 · 70% 血量开局'
      ),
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
      L('RETURN TO HANGAR (Keep 50% Stars)', '返回机库升级（保留 50% 本局星星）'),
      'dark',
      () => this.game.events.emit('game:quitToHangar'),
      '13px'
    );

    this.failOverlay.add([dim, panel, title, this.failStarsText, retry.container, adv.container, hangar.container]);
  }

  private buildMerchantOverlay(): void {
    this.merchantOverlay = this.add.container(0, 0).setDepth(60).setVisible(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x14120e, 0.86);
    const card = createBrassPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 464, 570, {
      fill: 0x241f19,
      border: 0xffb703,
    });

    const title = createCrispText(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 - 236,
      L('PHASE 4 · FIELD MERCHANT 🛒', '第 4 阶段 · 战地黑市商人 🛒'),
      {
        fontFamily: DISPLAY_FONT,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffd166',
      }
    ).setOrigin(0.5);

    this.merchantStarText = createCrispText(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 - 196,
      L('Available Stars: ★ 0', '可用星星：★ 0'),
      {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#f4e4c1',
      }
    ).setOrigin(0.5);

    const items: Array<{ id: string; label: string; cost: number; dy: number }> = [
      { id: 'repair', label: L('Emergency Full Repair (+100% HP)', '紧急满血维修 (+100% HP)'), cost: 35, dy: -124 },
      { id: 'shield', label: L('Deflector Shield (+1 Charge)', '偏转护盾充能 (+1 护盾)'), cost: 45, dy: -52 },
      { id: 'bomb', label: L('Aerial Bomb Supply (+1 Bomb)', '高爆航弹补给 (+1 航弹)'), cost: 50, dy: 20 },
      { id: 'overdrive', label: L('Boss Overdrive Ammo (8s Start)', '首领战过载弹药 (开局 8s)'), cost: 55, dy: 92 },
    ];

    this.merchantRows = [];
    const nodes: Phaser.GameObjects.GameObject[] = [dim, card, title, this.merchantStarText];
    for (const it of items) {
      const btn = createBrassButton(
        this,
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 + it.dy,
        396,
        54,
        `${it.label}  —  ★ ${it.cost}`,
        'slate',
        () => this.game.events.emit('game:merchantBuy', { id: it.id, cost: it.cost }),
        '14px'
      );
      this.merchantRows.push({ id: it.id, baseLabel: it.label, cost: it.cost, handle: btn });
      nodes.push(btn.container);
    }

    const goBoss = createBrassButton(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 + 196,
      352,
      62,
      L('LAUNCH PHASE 5 BOSS BATTLE ▶', '出发！进入第 5 阶段首领决战 ▶'),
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
    this.victoryOverlay = this.add.container(0, 0).setDepth(60).setVisible(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0d1812, 0.86);
    const card = createBrassPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 456, 520, {
      fill: 0x1b2922,
      border: 0x74c69d,
    });
    const title = createCrispText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 205, L('STAGE CLEARED!', '战区通关！'), {
      fontFamily: DISPLAY_FONT,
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
      L('GO TO HANGAR', '前往机库升级'),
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
      L('STAGE SELECT', '返回战区选关'),
      'crimson',
      () => this.game.events.emit('game:quitToSelect'),
      '17px'
    );

    this.victoryOverlay.add([dim, card, title, this.victoryBodyText, hangar.container, select.container]);
  }

  private onHudUpdate(data: HudSnapshot): void {
    const ratio = Phaser.Math.Clamp(data.hp / Math.max(1, data.maxHp), 0, 1);
    this.hpFill.setDisplaySize(204 * ratio, 14);
    this.hpFill.setFillStyle(ratio > 0.5 ? 0x52b788 : ratio > 0.3 ? 0xe9c46a : 0xe63946);
    this.hpText.setText(`HP ${Math.ceil(data.hp)}/${data.maxHp}`);
    this.starText.setText(`★ ${data.stars}`);
    this.comboText.setText(data.combo > 1 ? L(`CHAIN x${data.combo}`, `连击 x${data.combo}`) : '');

    // Update always-visible skill medallions
    this.lastBombs = data.bombs;
    this.lastShields = data.shields;
    this.lastShieldActive = data.shieldActive;
    this.bombCountText.setText(`x${data.bombs}`);
    this.shieldCountText.setText(data.shieldActive ? L('ON', '激活') : `x${data.shields}`);
    this.refreshSkillMedallionStyle();

    // Update stacked live buff countdown bars
    const timers: Record<'overdrive' | 'shield' | 'wingman', { t: number; max: number }> = {
      overdrive: { t: data.overdriveTimer ?? 0, max: data.overdriveMax ?? 6 },
      shield: { t: data.shieldTimer ?? 0, max: data.shieldMax ?? 5 },
      wingman: { t: data.wingmanTimer ?? 0, max: data.wingmanMax ?? 10 },
    };
    let stackIdx = 0;
    for (const bar of this.buffBars) {
      const info = timers[bar.key];
      if (info.t > 0.05) {
        const frac = Phaser.Math.Clamp(info.t / Math.max(0.1, info.max), 0, 1);
        const blinkAlpha = info.t < 2.0 ? (Math.floor(info.t * 8) % 2 === 0 ? 0.55 : 1) : 1;
        bar.container.setVisible(true).setY(this.buffStartY + stackIdx * 24).setAlpha(blinkAlpha);
        bar.fill.setDisplaySize(bar.maxWidth * frac, 7);
        bar.timeText.setText(`${info.t.toFixed(1)}s`);
        stackIdx++;
      } else {
        bar.container.setVisible(false);
      }
    }

    // Top-center Phase Pill always visible; bottom Boss HP bar sits above Player HP bar
    this.phaseBadgeText.parentContainer?.setVisible(true);
    this.phaseBadgeText.setText(data.phaseStatusText ?? L(`PHASE ${data.phase} / 5`, `第 ${data.phase} / 5 阶段`));

    if (data.bossName && typeof data.bossHpRatio === 'number' && data.bossHpRatio > 0) {
      this.bossBarGroup.setVisible(true);
      this.bossBarName.setText(data.bossName);
      this.bossBarFill
        .setFillStyle(data.bossPhase2 ? 0xff9f1c : 0xe63946)
        .setDisplaySize(284 * Phaser.Math.Clamp(data.bossHpRatio, 0, 1), 14);
      if (typeof data.bossHp === 'number' && typeof data.bossMaxHp === 'number') {
        this.bossHpText.setText(`${Math.ceil(data.bossHp)} / ${data.bossMaxHp}`);
      } else {
        this.bossHpText.setText(`${Math.round(data.bossHpRatio * 100)}%`);
      }
      const total = data.bossPartsTotal ?? 0;
      const alive = data.bossPartsAlive ?? 0;
      if (data.bossPhase2) {
        this.bossPartsText
          .setText(L('⚡ CORE EXPOSED · WATCH FOR VERTICAL LASER!', '⚡ 核心本体暴露 · 警惕垂直激光！'))
          .setColor('#ffd166');
      } else if (total > 0) {
        const pips = '●'.repeat(alive) + '○'.repeat(Math.max(0, total - alive));
        this.bossPartsText
          .setText(L(`TURRETS  ${pips}  (${alive}/${total})`, `可拆解部件  ${pips}  (${alive}/${total})`))
          .setColor('#ff9b85');
      } else {
        this.bossPartsText.setText('');
      }
    } else {
      this.bossBarGroup.setVisible(false);
    }

    this.lowHpActive = data.hp > 0 && ratio <= 0.3;
    if (!this.lowHpActive) this.lowHpBorder.setVisible(false);
  }

  private onSlowMo(active: boolean): void {
    if (this.pauseOverlay.visible || this.failOverlay.visible || this.merchantOverlay.visible || this.victoryOverlay.visible) {
      return;
    }
    this.slowMoActive = active;
    this.slowMoOverlay.setVisible(active);
    this.slowMoHintPill.setVisible(active);
    this.refreshSkillMedallionStyle();
  }

  private onBanner(message: string): void {
    this.tweens.killTweensOf(this.bannerGroup);
    this.bannerText.setText(message);
    this.bannerGroup.setAlpha(1).setY(232);
    this.tweens.add({
      targets: this.bannerGroup,
      y: 192,
      alpha: 0,
      duration: 1350,
      ease: 'Cubic.easeOut',
    });
  }

  private onSplash(payload: SplashEventPayload): void {
    this.tweens.killTweensOf([this.splashGroup, this.splashBg, this.splashSub, ...this.splashChars]);
    if (this.splashExitTimer) {
      this.splashExitTimer.remove(false);
      this.splashExitTimer = null;
    }
    for (const ch of this.splashChars) {
      ch.destroy();
    }
    this.splashChars = [];

    const titleColor =
      payload.tone === 'complete' ? '#95d5b2' : payload.tone === 'gameover' ? '#ff595e' : '#ffd166';

    // No card background or border — pure floating bold typography with heavy drop shadow
    this.splashBg.clear();
    this.splashTitle.setVisible(false);
    this.splashSub
      .setStyle({
        fontFamily: 'sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#fff8e7',
        stroke: '#0c0a08',
        strokeThickness: 5,
        align: 'center',
        shadow: {
          offsetX: 0,
          offsetY: 3,
          color: '#000000',
          blur: 6,
          fill: true,
          stroke: true,
        },
      })
      .setText(payload.subtitle ?? '')
      .setAlpha(0)
      .setY(40);

    this.splashGroup
      .setPosition(GAME_WIDTH / 2, Math.round(GAME_HEIGHT * 0.42))
      .setScale(1)
      .setAlpha(1);

    // Build per-character bold Jersey 15 kinetic letters with deep drop shadow
    const chars = Array.from(payload.title);
    const fontSizePx = chars.length > 16 ? 44 : chars.length > 12 ? 52 : 62;
    const spacing = chars.length > 16 ? 2 : 3;
    const created: Phaser.GameObjects.Text[] = [];
    let totalW = 0;

    for (let i = 0; i < chars.length; i++) {
      const c = chars[i];
      const t = createCrispText(this, 0, -10, c === ' ' ? ' ' : c, {
        fontFamily: DISPLAY_FONT,
        fontSize: `${fontSizePx}px`,
        fontStyle: 'bold',
        color: titleColor,
        stroke: '#0c0a08',
        strokeThickness: 8,
        shadow: {
          offsetX: 0,
          offsetY: 6,
          color: '#000000',
          blur: 10,
          fill: true,
          stroke: true,
        },
      }).setOrigin(0.5);
      const charW = c === ' ' ? Math.round(fontSizePx * 0.34) : Math.max(12, t.width);
      totalW += charW + (i < chars.length - 1 ? spacing : 0);
      created.push(t);
    }

    let cursorX = -totalW / 2;
    const enterStagger = 34;
    for (let i = 0; i < created.length; i++) {
      const t = created[i];
      const c = chars[i];
      const charW = c === ' ' ? Math.round(fontSizePx * 0.34) : Math.max(12, t.width);
      const targetX = Math.round(cursorX + charW / 2);
      cursorX += charW + spacing;

      t.setPosition(targetX, -58)
        .setScale(1.85)
        .setRotation(i % 2 === 0 ? -0.14 : 0.14)
        .setAlpha(0);
      this.splashGroup.add(t);
      this.splashChars.push(t);

      this.tweens.add({
        targets: t,
        y: -10,
        scale: 1.0,
        rotation: 0,
        alpha: 1,
        delay: 45 + i * enterStagger,
        duration: 230,
        ease: 'Back.easeOut',
      });
    }

    const enterFinishMs = 45 + created.length * enterStagger + 140;
    this.tweens.add({
      targets: this.splashSub,
      y: 34,
      alpha: 1,
      delay: Math.min(340, enterFinishMs * 0.6),
      duration: 200,
      ease: 'Quad.easeOut',
    });

    // Staggered per-character exit animation
    const holdMs = payload.durationMs ?? 1200;
    const exitStagger = 26;
    this.splashExitTimer = this.time.delayedCall(enterFinishMs + holdMs, () => {
      this.tweens.add({
        targets: this.splashSub,
        y: 44,
        alpha: 0,
        duration: 180,
        ease: 'Cubic.easeIn',
      });
      for (let i = 0; i < this.splashChars.length; i++) {
        const t = this.splashChars[i];
        this.tweens.add({
          targets: t,
          y: -58,
          scale: 0.55,
          rotation: i % 2 === 0 ? 0.14 : -0.14,
          alpha: 0,
          delay: i * exitStagger,
          duration: 190,
          ease: 'Cubic.easeIn',
        });
      }
      const hideDelay = Math.max(200, this.splashChars.length * exitStagger + 200);
      this.time.delayedCall(hideDelay, () => {
        if (this.splashChars.length > 0 && this.splashChars[this.splashChars.length - 1].alpha <= 0.02) {
          this.splashGroup.setAlpha(0);
        }
      });
    });
  }

  private showOverlayWithFade(overlay: Phaser.GameObjects.Container): void {
    const alreadyOpen = overlay.visible;
    overlay.setVisible(true);
    if (!alreadyOpen) {
      this.overlayGuardUntil = performance.now() + 240;
      if (this.input) this.input.enabled = false;
      this.tweens.killTweensOf(overlay);
      overlay.setAlpha(0);
      this.tweens.add({
        targets: overlay,
        alpha: 1,
        duration: 160,
        ease: 'Quad.easeOut',
      });
      this.time.delayedCall(240, () => {
        if (this.sys?.isActive() && this.input && performance.now() >= this.overlayGuardUntil - 15) {
          this.input.enabled = true;
        }
      });
    }
  }

  private onPause(paused: boolean): void {
    if (paused) {
      if (this.bgmToggleBtn) {
        this.bgmToggleBtn.label.setText(this.getBgmButtonLabel());
      }
      this.slowMoActive = false;
      this.slowMoOverlay.setVisible(false);
      this.slowMoHintPill.setVisible(false);
      this.refreshSkillMedallionStyle();
      this.showOverlayWithFade(this.pauseOverlay);
    } else {
      this.pauseOverlay.setVisible(false);
    }
  }

  private onGameOver(payload: { stars: number; phase: number }): void {
    this.slowMoActive = false;
    this.slowMoOverlay.setVisible(false);
    this.slowMoHintPill.setVisible(false);
    this.refreshSkillMedallionStyle();
    this.failStarsText.setText(
      L(
        `Phase ${payload.phase} / 5   •   Collected: ★ ${payload.stars}`,
        `当前阶段：第 ${payload.phase} / 5 阶段   •   已收集：★ ${payload.stars}`
      )
    );
    this.failAdvanceGroup.setVisible(payload.phase < 5);
    this.showOverlayWithFade(this.failOverlay);
  }

  private onMerchantOpen(payload: MerchantSnapshot): void {
    this.slowMoActive = false;
    this.slowMoOverlay.setVisible(false);
    this.slowMoHintPill.setVisible(false);
    this.refreshSkillMedallionStyle();

    const stars = payload.totalStars;
    const isFullHp = (payload.hpRatio ?? 0) >= 0.99;
    const bombs = payload.bombs ?? this.lastBombs;
    const shields = payload.shields ?? this.lastShields;

    this.merchantStarText.setText(
      L(`Available Stars (Run + Hangar): ★ ${stars}`, `可用星星（局内+机库）：★ ${stars}`)
    );

    for (const row of this.merchantRows) {
      const canAfford = stars >= row.cost;
      if (row.id === 'repair') {
        if (isFullHp) {
          row.handle.label.setText(L('Emergency Full Repair  —  FULL HP ✓', '紧急满血维修  —  已满血 ✓'));
          row.handle.container.setAlpha(0.42);
        } else {
          row.handle.label.setText(`${row.baseLabel}  —  ★ ${row.cost}`);
          row.handle.container.setAlpha(canAfford ? 1.0 : 0.42);
        }
      } else if (row.id === 'shield') {
        row.handle.label.setText(
          L(
            `Deflector Shield +1 (Now ×${shields})  —  ★ ${row.cost}`,
            `偏转护盾 +1 (当前×${shields})  —  ★ ${row.cost}`
          )
        );
        row.handle.container.setAlpha(canAfford ? 1.0 : 0.42);
      } else if (row.id === 'bomb') {
        row.handle.label.setText(
          L(`Aerial Bomb +1 (Now ×${bombs})  —  ★ ${row.cost}`, `高爆航弹 +1 (当前×${bombs})  —  ★ ${row.cost}`)
        );
        row.handle.container.setAlpha(canAfford ? 1.0 : 0.42);
      } else {
        if (payload.overdriveBought) {
          row.handle.label.setText(L('Boss Overdrive Ammo (8s)  —  EQUIPPED ✓', '首领战过载弹药 (开局 8s)  —  已装备 ✓'));
          row.handle.container.setAlpha(0.42);
        } else {
          row.handle.label.setText(`${row.baseLabel}  —  ★ ${row.cost}`);
          row.handle.container.setAlpha(canAfford ? 1.0 : 0.42);
        }
      }
    }

    this.showOverlayWithFade(this.merchantOverlay);
  }

  private onVictory(v: VictorySnapshot): void {
    this.slowMoActive = false;
    this.slowMoOverlay.setVisible(false);
    this.slowMoHintPill.setVisible(false);
    this.refreshSkillMedallionStyle();
    const m = v.medals;
    const cardLine = v.unlockedCardName
      ? L(`\n🃏 Ace Card Unlocked: [${v.unlockedCardName}]`, `\n🃏 获得王牌卡牌：【${v.unlockedCardName}】`)
      : '';
    this.victoryBodyText.setText(
      `${v.stageName}\n\n` +
        `${L(`Stage Stars Earned: +★ ${v.starsEarned}`, `本关结算星星：+★ ${v.starsEarned}`)}${cardLine}\n\n` +
        `${m[0] ? '★' : '☆'} ${L('70% Enemies Destroyed', '70% 敌军击毁')}\n` +
        `${m[1] ? '★' : '☆'} ${L('100% Enemies Destroyed', '100% 敌军全灭')}\n` +
        `${m[2] ? '★' : '☆'} ${L('All Allies Rescued', '营救全部友军')}\n` +
        `${m[3] ? '★' : '☆'} ${L('Untouched Clear', '全程无伤通关')}`
    );
    this.showOverlayWithFade(this.victoryOverlay);
  }

  public update(): void {
    if (this.lowHpActive) {
      this.lowHpBorder.setVisible(true);
      this.lowHpBorder.setAlpha(0.35 + Math.abs(Math.sin(performance.now() * 0.006)) * 0.45);
    }
  }
}
