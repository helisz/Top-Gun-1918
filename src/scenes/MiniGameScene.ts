import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { createCrispText, DISPLAY_FONT, setupLogicalCamera, toLogicalPoint } from '../config/render';
import { audioManager } from '../core/AudioManager';
import { L } from '../core/i18n';
import { activeRun } from '../core/RunState';
import type { MiniGameKind } from '../debug/DevMenu';
import { enterSceneFade, transitionToScene } from '../ui/SceneTransition';
import { createBrassButton, createBrassPanel } from '../ui/VintageUi';
import { getTextureBaseScale, TEXTURES } from '../visuals/TextureFactory';

export interface MiniGameLaunchData {
  kind: MiniGameKind;
  nextScene: 'GameScene' | 'StageSelectScene';
  onCompleteReturn?: boolean;
}

/**
 * Inter-stage interactive touch mini-games (1~2 random per 5-phase run):
 * - Takeoff: hold throttle & release in green lift zone -> Perfect grants opening shield
 * - Mid-Air Refueling: drag plane nose into swaying tanker hose for 2.2s -> +50% HP & Overdrive
 * - Landing: steer biplane onto green runway centerline -> Perfect grants +20% stage stars
 * All mini-games support top-right SKIP and infinite RETRY on failure.
 */
export class MiniGameScene extends Phaser.Scene {
  private kind: MiniGameKind = 'takeoff';
  private nextScene: 'GameScene' | 'StageSelectScene' = 'GameScene';

  private finished = false;
  private plane!: Phaser.GameObjects.Image;
  private statusText!: Phaser.GameObjects.Text;
  private retryGroup!: Phaser.GameObjects.Container;

  // Takeoff state
  private holding = false;
  private throttle = 0; // 0..1
  private needleBar!: Phaser.GameObjects.Rectangle;

  // Refuel state
  private tankerX = GAME_WIDTH / 2;
  private tankerSprite!: Phaser.GameObjects.Image;
  private hoseZone!: Phaser.GameObjects.Arc;
  private refuelProgress = 0; // 0..1
  private refuelBar!: Phaser.GameObjects.Rectangle;
  private refuelTimer = 7.5;
  private age = 0;

  // Landing state
  private runwayY = -120;
  private runwayGroup!: Phaser.GameObjects.Container;
  private runwayCenterX = GAME_WIDTH / 2;

  constructor() {
    super('MiniGameScene');
  }

  public init(data: MiniGameLaunchData): void {
    this.kind = data?.kind ?? 'takeoff';
    this.nextScene = data?.nextScene ?? 'GameScene';
    this.finished = false;
    this.holding = false;
    this.throttle = 0;
    this.refuelProgress = 0;
    this.refuelTimer = 7.5;
    this.age = 0;
    this.runwayY = -140;
    this.runwayCenterX = GAME_WIDTH / 2 + (Math.random() - 0.5) * 140;
  }

  public create(): void {
    setupLogicalCamera(this.cameras.main, true);
    enterSceneFade(this);
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x161c22);

    // Vintage header bar
    createBrassPanel(this, GAME_WIDTH / 2, 74, GAME_WIDTH - 24, 96, {
      fill: 0x1d1914,
      border: 0xb88b4a,
      alpha: 0.92,
      rivets: true,
    });

    const titles: Record<MiniGameKind, string> = {
      takeoff: L('PRE-SORTIE · RUNWAY TAKEOFF', '战前小游戏 · 跑道起飞'),
      refuel: L('MID-AIR REFUELING', '战中小游戏 · 空中加油对接'),
      landing: L('RETURN · RUNWAY LANDING', '返航小游戏 · 跑道着陆'),
    };

    createCrispText(this, GAME_WIDTH / 2 - 36, 54, titles[this.kind], {
      fontFamily: DISPLAY_FONT,
      fontSize: '26px',
      color: '#f4e4c1',
      stroke: '#18120c',
      strokeThickness: 4,
    }).setOrigin(0.5);

    // Always-visible top-right brass SKIP button
    const skipBtn = createBrassButton(
      this,
      GAME_WIDTH - 64,
      54,
      86,
      36,
      L('SKIP ⏭', '跳过 ⏭'),
      'brass',
      () => this.exitToNext(),
      '13px'
    );
    skipBtn.container.setDepth(50);

    this.statusText = createCrispText(this, GAME_WIDTH / 2, 98, '', {
      fontFamily: 'sans-serif',
      fontSize: '13px',
      color: '#ffd166',
      align: 'center',
    }).setOrigin(0.5);

    if (this.kind === 'takeoff') {
      this.setupTakeoff();
    } else if (this.kind === 'refuel') {
      this.setupRefuel();
    } else {
      this.setupLanding();
    }

    // Vintage Brass Retry overlay (shown on failure)
    this.retryGroup = this.add.container(0, 0).setDepth(60).setVisible(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0b0907, 0.78);
    const card = createBrassPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 390, 200, {
      fill: 0x1e1914,
      border: 0xd4a359,
      alpha: 0.98,
    });
    const failTitle = createCrispText(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2 - 42,
      L('MISSED · RETRY OR SKIP', '操作失误 · 可无限重来或跳过'),
      {
        fontFamily: DISPLAY_FONT,
        fontSize: '24px',
        color: '#ff8a8a',
      }
    ).setOrigin(0.5);
    const retryBtn = createBrassButton(
      this,
      GAME_WIDTH / 2 - 88,
      GAME_HEIGHT / 2 + 32,
      154,
      50,
      L('RETRY', '重来'),
      'crimson',
      () => this.scene.restart({ kind: this.kind, nextScene: this.nextScene }),
      '15px'
    );
    const skipBtn2 = createBrassButton(
      this,
      GAME_WIDTH / 2 + 88,
      GAME_HEIGHT / 2 + 32,
      154,
      50,
      L('SKIP', '跳过'),
      'slate',
      () => this.exitToNext(),
      '15px'
    );

    this.retryGroup.add([dim, card, failTitle, retryBtn.container, skipBtn2.container]);
  }

  private setupTakeoff(): void {
    this.statusText.setText(
      L('Hold to accelerate, release in the green lift zone!', '按住屏幕加速滑跑，指针进入绿色拉升区松手起飞！')
    );
    // Runway strip
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 40, 160, 740, 0x3a362e);
    for (let y = 180; y < 860; y += 64) {
      this.add.rectangle(GAME_WIDTH / 2, y, 8, 28, 0xe6dec8, 0.7);
    }

    const pBase = getTextureBaseScale(this, TEXTURES.PLAYER_LEVEL);
    this.plane = this.add.image(GAME_WIDTH / 2, 740, TEXTURES.PLAYER_LEVEL).setScale(1.3 * pBase);

    // Throttle gauge
    this.add.rectangle(GAME_WIDTH / 2, 860, 340, 26, 0x111111).setStrokeStyle(2, 0xf4e4c1);
    // Green sweet spot (0.65..0.88)
    this.add.rectangle(GAME_WIDTH / 2 - 170 + 340 * 0.765, 860, 340 * 0.23, 22, 0x2a9d8f, 0.9);
    this.needleBar = this.add.rectangle(GAME_WIDTH / 2 - 170, 860, 8, 34, 0xffd166);

    this.input.on('pointerdown', () => {
      if (this.finished) return;
      audioManager.unlock();
      this.holding = true;
    });
    this.input.on('pointerup', () => {
      if (this.finished || !this.holding) return;
      this.holding = false;
      this.evaluateTakeoff();
    });
  }

  private evaluateTakeoff(): void {
    this.finished = true;
    if (this.throttle >= 0.64 && this.throttle <= 0.9) {
      audioManager.playSkill();
      activeRun.openingShield = true;
      this.statusText
        .setText(L('PERFECT TAKEOFF! Opening Shield granted!', '完美起飞！获得开局偏转护盾！'))
        .setColor('#74c69d');
      const pBase = getTextureBaseScale(this, TEXTURES.PLAYER_LEVEL);
      this.tweens.add({ targets: this.plane, y: 120, scale: 1.8 * pBase, duration: 750, ease: 'Cubic.easeIn' });
      this.time.delayedCall(950, () => this.exitToNext());
    } else {
      audioManager.playPlayerHurt();
      this.retryGroup.setVisible(true);
    }
  }

  private setupRefuel(): void {
    this.statusText.setText(
      L(
        'Drag to hold your nose inside the green tanker ring for 2.2s!',
        '拖拽战机将机头保持在加油机绿色对接圈内 2.2 秒！'
      )
    );
    const tankerBase = getTextureBaseScale(this, TEXTURES.ENEMY_SUPPLY);
    const pBase = getTextureBaseScale(this, TEXTURES.PLAYER_LEVEL);
    this.tankerSprite = this.add
      .image(GAME_WIDTH / 2, 240, TEXTURES.ENEMY_SUPPLY)
      .setScale(1.6 * tankerBase)
      .setTint(0x90e0ef);
    this.hoseZone = this.add
      .arc(GAME_WIDTH / 2, 340, 46, 0, 360, false, 0x52b788, 0.22)
      .setStrokeStyle(3, 0x74c69d, 0.9);

    this.plane = this.add.image(GAME_WIDTH / 2, 620, TEXTURES.PLAYER_LEVEL).setScale(1.15 * pBase);

    // Refuel progress bar
    this.add.rectangle(GAME_WIDTH / 2, 850, 300, 22, 0x111111).setStrokeStyle(2, 0xf4e4c1);
    this.refuelBar = this.add.rectangle(GAME_WIDTH / 2 - 148, 850, 0, 18, 0x52b788).setOrigin(0, 0.5);

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown || this.finished) return;
      const pt = toLogicalPoint(p);
      this.plane.x = Phaser.Math.Clamp(pt.x, 40, GAME_WIDTH - 40);
      this.plane.y = Phaser.Math.Clamp(pt.y - 40, 260, GAME_HEIGHT - 120);
    });
  }

  private setupLanding(): void {
    this.statusText.setText(
      L('Drag left/right to align with the green runway centerline!', '左右拖拽对准绿色跑道中线平稳着陆！')
    );
    this.runwayGroup = this.add.container(this.runwayCenterX, this.runwayY);
    const rBg = this.add.rectangle(0, 0, 136, 260, 0x3a362e).setStrokeStyle(3, 0x52b788);
    const rLine = this.add.rectangle(0, 0, 6, 220, 0x74c69d, 0.9);
    this.runwayGroup.add([rBg, rLine]);

    const pBase = getTextureBaseScale(this, TEXTURES.PLAYER_LEVEL);
    this.plane = this.add.image(GAME_WIDTH / 2, 680, TEXTURES.PLAYER_LEVEL).setScale(1.3 * pBase);

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown || this.finished) return;
      const pt = toLogicalPoint(p);
      this.plane.x = Phaser.Math.Clamp(pt.x, 45, GAME_WIDTH - 45);
    });
  }

  public update(_t: number, delta: number): void {
    if (this.finished) return;
    const dtSec = Math.min(delta / 1000, 0.05);
    this.age += dtSec;

    if (this.kind === 'takeoff') {
      if (this.holding) {
        this.throttle = Math.min(1.05, this.throttle + dtSec * 0.58);
        this.plane.y = 740 - this.throttle * 260;
        this.needleBar.x = GAME_WIDTH / 2 - 170 + Math.min(1, this.throttle) * 340;
        if (this.throttle >= 1.02) {
          this.holding = false;
          this.evaluateTakeoff();
        }
      }
    } else if (this.kind === 'refuel') {
      this.refuelTimer -= dtSec;
      this.tankerX = GAME_WIDTH / 2 + Math.sin(this.age * 1.65) * 145;
      this.tankerSprite.x = this.tankerX;
      this.hoseZone.setPosition(this.tankerX, 345);

      const dx = this.plane.x - this.tankerX;
      const dy = this.plane.y - 345;
      if (dx * dx + dy * dy <= 52 * 52) {
        this.refuelProgress = Math.min(1, this.refuelProgress + dtSec / 2.2);
        this.hoseZone.setFillStyle(0x74c69d, 0.45);
      } else {
        this.hoseZone.setFillStyle(0x52b788, 0.18);
      }
      this.refuelBar.setDisplaySize(296 * this.refuelProgress, 18);

      if (this.refuelProgress >= 1) {
        this.finished = true;
        audioManager.playSkill();
        activeRun.carryHpRatio = 1.0;
        activeRun.openingOverdrive = true;
        this.statusText
          .setText(L('REFUEL COMPLETE! Full HP + Overdrive ready!', '空中加油成功！血量回满 + 过载弹药就绪！'))
          .setColor('#74c69d');
        this.time.delayedCall(950, () => this.exitToNext());
      } else if (this.refuelTimer <= 0) {
        this.finished = true;
        audioManager.playPlayerHurt();
        this.retryGroup.setVisible(true);
      }
    } else if (this.kind === 'landing') {
      this.runwayY += 235 * dtSec;
      this.runwayGroup.y = this.runwayY;
      const pBase = getTextureBaseScale(this, TEXTURES.PLAYER_LEVEL);
      this.plane.setScale(Math.max(0.95, 1.3 - (this.runwayY / 750) * 0.35) * pBase);

      if (this.runwayY >= this.plane.y - 20) {
        this.finished = true;
        const offset = Math.abs(this.plane.x - this.runwayCenterX);
        if (offset <= 58) {
          audioManager.playSkill();
          activeRun.bonusStarMult = 1.2;
          this.statusText
            .setText(L('PERFECT LANDING! +20% Stage Stars!', '完美着陆！本关星星额外 +20%！'))
            .setColor('#74c69d');
          this.time.delayedCall(950, () => this.exitToNext());
        } else {
          audioManager.playPlayerHurt();
          this.retryGroup.setVisible(true);
        }
      }
    }
  }

  private exitToNext(): void {
    if (this.nextScene === 'GameScene') {
      transitionToScene(this, 'GameScene', undefined, { launchHud: true });
    } else {
      transitionToScene(this, 'StageSelectScene');
    }
  }
}
