import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { createCrispText, DISPLAY_FONT, setupLogicalCamera } from '../config/render';
import { audioManager } from '../core/AudioManager';
import { L } from '../core/i18n';
import { startNewRun } from '../core/RunState';
import { DifficultyId, saveManager } from '../core/SaveManager';
import {
  DIFFICULTY_MULT,
  getDiffDesc,
  getDiffLabel,
  getStageBiomeLabel,
  getStageBossName,
  getStageName,
  STAGE_DEFS,
} from '../data/stages';
import { enterSceneFade, transitionToScene, triggerHaptic } from '../ui/SceneTransition';
import { createBrassButton, createBrassPanel, createBrassPill } from '../ui/VintageUi';

const DIFFICULTIES: DifficultyId[] = ['easy', 'normal', 'hard', 'hell'];

export class StageSelectScene extends Phaser.Scene {
  private selectedIdx = 0;
  private diffIdx = 1; // Default: Normal

  private terrainPreview!: Phaser.GameObjects.TileSprite;
  private stageTitle!: Phaser.GameObjects.Text;
  private biomeTag!: Phaser.GameObjects.Text;
  private bossText!: Phaser.GameObjects.Text;
  private starBalanceText!: Phaser.GameObjects.Text;
  private diffDescText!: Phaser.GameObjects.Text;
  private medalTexts: Phaser.GameObjects.Text[] = [];
  private diffButtons: Array<{ bg: Phaser.GameObjects.Rectangle; txt: Phaser.GameObjects.Text }> = [];

  constructor() {
    super('StageSelectScene');
  }

  public create(): void {
    setupLogicalCamera(this.cameras.main, true);
    enterSceneFade(this);
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x161310);

    // Subtle diagonal twilight ray backdrop
    const bgGfx = this.add.graphics();
    bgGfx.fillStyle(0xd4a359, 0.045);
    bgGfx.fillTriangle(0, 0, 260, 0, GAME_WIDTH, GAME_HEIGHT);

    // Top bar
    createCrispText(this, GAME_WIDTH / 2, 46, L('WARFRONT BRIEFING', '战区简报'), {
      fontFamily: DISPLAY_FONT,
      fontSize: '30px',
      color: '#f4e4c1',
      stroke: '#141210',
      strokeThickness: 4,
    }).setOrigin(0.5);

    const starPill = createBrassPill(this, GAME_WIDTH - 68, 42, 114, 32, `★ ${saveManager.get().stars}`, '#ffd166', '15px');
    this.starBalanceText = starPill.label;

    createBrassButton(
      this,
      54,
      42,
      82,
      36,
      L('← BACK', '← 返回'),
      'dark',
      () => transitionToScene(this, 'MenuScene'),
      '13px'
    );

    // Riveted Military Dossier Card
    const cardY = 248;
    createBrassPanel(this, GAME_WIDTH / 2, cardY, 448, 280, {
      fill: 0x24201a,
      border: 0xd4a359,
    });

    this.terrainPreview = this.add
      .tileSprite(GAME_WIDTH / 2, cardY - 32, 418, 168, STAGE_DEFS[0].terrainKey);
    this.add.rectangle(GAME_WIDTH / 2, cardY - 32, 418, 168, 0x000000, 0.22);
    this.add.rectangle(GAME_WIDTH / 2, cardY - 32, 418, 168).setStrokeStyle(2, 0x8f7a56);

    const tagPill = createBrassPill(this, GAME_WIDTH / 2, cardY - 94, 300, 26, '', '#ffd166', '12px');
    this.biomeTag = tagPill.label;

    this.stageTitle = createCrispText(this, GAME_WIDTH / 2, cardY + 76, '', {
      fontFamily: DISPLAY_FONT,
      fontSize: '30px',
      color: '#fff8eb',
      stroke: '#141210',
      strokeThickness: 4,
    }).setOrigin(0.5);

    this.bossText = createCrispText(this, GAME_WIDTH / 2, cardY + 109, '', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#ff9b85',
    }).setOrigin(0.5);

    // Tactile Prev / Next Brass Buttons
    createBrassButton(
      this,
      30,
      cardY,
      44,
      64,
      '◀',
      'brass',
      () => {
        this.selectedIdx = (this.selectedIdx - 1 + STAGE_DEFS.length) % STAGE_DEFS.length;
        audioManager.playStarPickup();
        this.refreshUI();
      },
      '18px'
    );

    createBrassButton(
      this,
      GAME_WIDTH - 30,
      cardY,
      44,
      64,
      '▶',
      'brass',
      () => {
        this.selectedIdx = (this.selectedIdx + 1) % STAGE_DEFS.length;
        audioManager.playStarPickup();
        this.refreshUI();
      },
      '18px'
    );

    // 5-Phase Route Preview Panel
    const stripY = 452;
    createBrassPanel(this, GAME_WIDTH / 2, stripY, 496, 102, {
      fill: 0x1d1a16,
      border: 0x8f7a56,
      rivets: false,
    });
    createCrispText(
      this,
      GAME_WIDTH / 2,
      stripY - 34,
      L('5-PHASE SORTIE ROUTE (BONUS SUPPLY & FIELD MERCHANT)', '本关 5 阶段作战航线（含奖励补给与战地商人）'),
      {
        fontFamily: 'sans-serif',
        fontSize: '12px',
        color: '#d4c8b0',
      }
    ).setOrigin(0.5);

    const line = this.add.graphics();
    line.lineStyle(2, 0xc9a35e, 0.65);
    line.lineBetween(72, stripY + 10, GAME_WIDTH - 72, stripY + 10);

    const icons = [
      L('1\nFRONT', '1\n前锋'),
      L('2\nBONUS★', '2\n补给★'),
      L('3\nASSAULT', '3\n突破'),
      L('4\nSHOP🛒', '4\n商人🛒'),
      L('5\nBOSS', '5\n首领'),
    ];
    const colors = [0x2e3b4a, 0x355228, 0x2e3b4a, 0x6b4c18, 0x732020];
    for (let i = 0; i < 5; i++) {
      const nx = 72 + i * 99;
      this.add.circle(nx, stripY + 10, 24, colors[i]).setStrokeStyle(2, 0xe6c27a);
      createCrispText(this, nx, stripY + 10, icons[i], {
        fontFamily: 'sans-serif',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff8eb',
        align: 'center',
      }).setOrigin(0.5);
    }

    // Difficulty Selector Panel (only selectable when starting a new run)
    const diffY = 574;
    createBrassPanel(this, GAME_WIDTH / 2, diffY, 496, 102, {
      fill: 0x1d1a16,
      border: 0x8f7a56,
      rivets: false,
    });
    createCrispText(
      this,
      GAME_WIDTH / 2,
      diffY - 36,
      L('NEW SORTIE DIFFICULTY (LOCKED ONCE DEPLOYED)', '新开局难度选择（开战后本局锁定，不可中途更改）'),
      {
        fontFamily: 'sans-serif',
        fontSize: '12px',
        color: '#d4c8b0',
      }
    ).setOrigin(0.5);

    this.diffButtons = [];
    DIFFICULTIES.forEach((d, idx) => {
      const bx = 92 + idx * 118;
      const bg = this.add
        .rectangle(bx, diffY + 2, 108, 38, 0x26221d)
        .setStrokeStyle(2, 0x736958)
        .setInteractive({ useHandCursor: true });
      const info = DIFFICULTY_MULT[d];
      const txt = createCrispText(this, bx, diffY + 2, getDiffLabel(info), {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#dcd3c0',
        align: 'center',
      }).setOrigin(0.5);
      bg.on('pointerdown', () => {
        audioManager.unlock();
        audioManager.playUiClick();
        triggerHaptic(12);
        this.tweens.killTweensOf([bg, txt]);
        bg.setScale(0.92);
        txt.setScale(0.92);
        this.tweens.add({ targets: [bg, txt], scale: 1.0, duration: 140, ease: 'Back.easeOut' });
        this.diffIdx = idx;
        this.refreshUI();
      });
      this.diffButtons.push({ bg, txt });
    });

    this.diffDescText = createCrispText(this, GAME_WIDTH / 2, diffY + 35, '', {
      fontFamily: 'monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#ffd166',
    }).setOrigin(0.5);

    // 4-Medal Status Strip
    const medalY = 674;
    createBrassPanel(this, GAME_WIDTH / 2, medalY, 496, 62, {
      fill: 0x1d1a16,
      border: 0x8f7a56,
      rivets: false,
    });
    this.medalTexts = [];
    for (let i = 0; i < 4; i++) {
      const mx = 92 + i * 118;
      const mt = createCrispText(this, mx, medalY, '', {
        fontFamily: 'sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#8c8370',
      }).setOrigin(0.5);
      this.medalTexts.push(mt);
    }

    // Bottom Actions: Hangar + Launch Sortie
    const bottomY = Math.min(GAME_HEIGHT - 84, 785);
    createBrassButton(
      this,
      142,
      bottomY,
      204,
      62,
      L('HANGAR', '机库升级'),
      'slate',
      () => {
        audioManager.playStarPickup();
        transitionToScene(this, 'HangarScene', { returnTo: 'StageSelectScene' });
      },
      '19px'
    );

    createBrassButton(
      this,
      382,
      bottomY,
      232,
      62,
      L('LAUNCH SORTIE ▶', '战役出击 ▶'),
      'crimson',
      () => {
        audioManager.playSkill();
        const stage = STAGE_DEFS[this.selectedIdx];
        const diff = DIFFICULTIES[this.diffIdx];
        startNewRun(stage.id, diff);
        transitionToScene(this, 'PhaseMapScene', { fromPhase: 0, toPhase: 1 });
      },
      '20px'
    );

    this.refreshUI();
  }

  private refreshUI(): void {
    const stage = STAGE_DEFS[this.selectedIdx];
    const diff = DIFFICULTIES[this.diffIdx];

    this.terrainPreview.setTexture(stage.terrainKey);
    this.biomeTag.setText(
      L(
        `STAGE ${stage.id}/${STAGE_DEFS.length}  •  ${getStageBiomeLabel(stage)}`,
        `第 ${stage.id}/${STAGE_DEFS.length} 关  •  ${getStageBiomeLabel(stage)}`
      )
    );
    this.stageTitle.setText(getStageName(stage));
    this.bossText.setText(L(`Stage Boss: ${getStageBossName(stage)}`, `关底首领：${getStageBossName(stage)}`));
    this.starBalanceText.setText(`★ ${saveManager.get().stars}`);

    this.diffButtons.forEach((btn, idx) => {
      const selected = idx === this.diffIdx;
      btn.bg.setFillStyle(selected ? 0x6b4717 : 0x26221d);
      btn.bg.setStrokeStyle(2, selected ? 0xffd166 : 0x6e6453);
      btn.txt.setColor(selected ? '#fff3b0' : '#bfb5a2');
    });
    const diffInfo = DIFFICULTY_MULT[diff];
    this.diffDescText.setText(`${getDiffLabel(diffInfo)}: ${getDiffDesc(diffInfo)}`);

    const medals = saveManager.getMedals(stage.id, diff);
    const labels = [
      L('70% Kills', '70% 击毁'),
      L('100% Clear', '100% 击毁'),
      L('All Rescued', '全员救援'),
      L('Untouched', '无伤通关'),
    ];
    this.medalTexts.forEach((mt, i) => {
      mt.setText(`${medals[i] ? '★' : '☆'} ${labels[i]}`);
      mt.setColor(medals[i] ? '#ffd166' : '#787061');
    });
  }

  public update(_t: number, delta: number): void {
    this.terrainPreview.tilePositionY -= (delta / 1000) * 32;
  }
}
