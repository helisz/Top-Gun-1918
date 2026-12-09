import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { createCrispText, setupLogicalCamera } from '../config/render';
import { audioManager } from '../core/AudioManager';
import { startNewRun } from '../core/RunState';
import { DifficultyId, saveManager } from '../core/SaveManager';
import { DIFFICULTY_MULT, STAGE_DEFS } from '../data/stages';

const DIFFICULTIES: DifficultyId[] = ['normal', 'hard', 'insane', 'nightmare'];

export class StageSelectScene extends Phaser.Scene {
  private selectedIdx = 0;
  private diffIdx = 0;

  private terrainPreview!: Phaser.GameObjects.TileSprite;
  private stageTitle!: Phaser.GameObjects.Text;
  private biomeTag!: Phaser.GameObjects.Text;
  private bossText!: Phaser.GameObjects.Text;
  private starBalanceText!: Phaser.GameObjects.Text;
  private medalTexts: Phaser.GameObjects.Text[] = [];
  private diffButtons: Array<{ bg: Phaser.GameObjects.Rectangle; txt: Phaser.GameObjects.Text }> = [];
  private phaseNodeTexts: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('StageSelectScene');
  }

  public create(): void {
    setupLogicalCamera(this.cameras.main, true);
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x161411);

    // Header
    createCrispText(this, GAME_WIDTH / 2, 54, '战区选择 · 8 大地貌', {
        fontFamily: 'Georgia, serif',
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#f4e4c1',
      })
      .setOrigin(0.5);

    this.starBalanceText = createCrispText(this, GAME_WIDTH - 20, 22, `★ ${saveManager.get().stars}`, {
        fontFamily: 'monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffb703',
      })
      .setOrigin(1, 0);

    // Back button
    const backBtn = this.add
      .rectangle(52, 34, 76, 36, 0x2e2a25)
      .setStrokeStyle(1.5, 0xb8ad98)
      .setInteractive({ useHandCursor: true });
    createCrispText(this, 52, 34, '← 返回', { fontFamily: 'sans-serif', fontSize: '14px', color: '#f4e4c1' })
      .setOrigin(0.5);
    backBtn.on('pointerdown', () => {
      audioManager.unlock();
      this.scene.start('MenuScene');
    });

    // Stage Card Preview Frame
    const cardY = 248;
    this.add
      .rectangle(GAME_WIDTH / 2, cardY, 440, 270, 0x24201b)
      .setStrokeStyle(3, 0xd4a359);

    this.terrainPreview = this.add
      .tileSprite(GAME_WIDTH / 2, cardY - 30, 416, 170, STAGE_DEFS[0].terrainKey);

    this.add.rectangle(GAME_WIDTH / 2, cardY - 30, 416, 170, 0x000000, 0.25);

    this.biomeTag = createCrispText(this, GAME_WIDTH / 2, cardY - 90, '', {
        fontFamily: 'monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffd166',
        backgroundColor: 'rgba(20,18,16,0.78)',
        padding: { x: 10, y: 4 },
      })
      .setOrigin(0.5);

    this.stageTitle = createCrispText(this, GAME_WIDTH / 2, cardY + 76, '', {
        fontFamily: 'Georgia, serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#fff8eb',
      })
      .setOrigin(0.5);

    this.bossText = createCrispText(this, GAME_WIDTH / 2, cardY + 108, '', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#ff9b85',
      })
      .setOrigin(0.5);

    // Prev / Next Stage Arrows
    const prevBtn = this.add
      .circle(32, cardY, 24, 0x2e2a25, 0.92)
      .setStrokeStyle(2, 0xf4e4c1)
      .setInteractive({ useHandCursor: true });
    createCrispText(this, 32, cardY, '◀', { fontSize: '20px', color: '#f4e4c1' }).setOrigin(0.5);
    prevBtn.on('pointerdown', () => {
      audioManager.unlock();
      this.selectedIdx = (this.selectedIdx - 1 + STAGE_DEFS.length) % STAGE_DEFS.length;
      this.refreshUI();
    });

    const nextBtn = this.add
      .circle(GAME_WIDTH - 32, cardY, 24, 0x2e2a25, 0.92)
      .setStrokeStyle(2, 0xf4e4c1)
      .setInteractive({ useHandCursor: true });
    createCrispText(this, GAME_WIDTH - 32, cardY, '▶', { fontSize: '20px', color: '#f4e4c1' }).setOrigin(0.5);
    nextBtn.on('pointerdown', () => {
      audioManager.unlock();
      this.selectedIdx = (this.selectedIdx + 1) % STAGE_DEFS.length;
      this.refreshUI();
    });

    // 5-Phase Route Preview Strip
    const stripY = 445;
    createCrispText(this, GAME_WIDTH / 2, stripY - 34, '本关 5 阶段路线（含奖励关与战地商人）', {
        fontFamily: 'sans-serif',
        fontSize: '13px',
        color: '#bfb5a2',
      })
      .setOrigin(0.5);

    const line = this.add.graphics();
    line.lineStyle(2, 0x8f826c, 0.7);
    line.lineBetween(70, stripY, GAME_WIDTH - 70, stripY);

    const icons = ['1\n前锋', '2\n补给★', '3\n突破', '4\n商人🛒', '5\nBOSS'];
    const colors = [0x3b4252, 0x3b522a, 0x3b4252, 0x5c461d, 0x6b2222];
    this.phaseNodeTexts = [];
    for (let i = 0; i < 5; i++) {
      const nx = 70 + i * 100;
      this.add.circle(nx, stripY, 26, colors[i]).setStrokeStyle(2, 0xf4e4c1);
      const t = createCrispText(this, nx, stripY, icons[i], {
          fontFamily: 'sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#fff8eb',
          align: 'center',
        })
        .setOrigin(0.5);
      this.phaseNodeTexts.push(t);
    }

    // Difficulty Selector (4 tiers)
    const diffY = 550;
    createCrispText(this, GAME_WIDTH / 2, diffY - 34, '难度等级（越高星星倍率越高）', {
        fontFamily: 'sans-serif',
        fontSize: '13px',
        color: '#bfb5a2',
      })
      .setOrigin(0.5);

    this.diffButtons = [];
    DIFFICULTIES.forEach((d, idx) => {
      const bx = 86 + idx * 122;
      const bg = this.add
        .rectangle(bx, diffY, 110, 44, 0x26221d)
        .setStrokeStyle(2, 0x736958)
        .setInteractive({ useHandCursor: true });
      const info = DIFFICULTY_MULT[d];
      const txt = createCrispText(this, bx, diffY, `${info.label}\n${info.starMult}x ★`, {
          fontFamily: 'monospace',
          fontSize: '12px',
          color: '#dcd3c0',
          align: 'center',
        })
        .setOrigin(0.5);
      bg.on('pointerdown', () => {
        audioManager.unlock();
        this.diffIdx = idx;
        this.refreshUI();
      });
      this.diffButtons.push({ bg, txt });
    });

    // 4-Medal Status Strip
    const medalY = 640;
    createCrispText(this, GAME_WIDTH / 2, medalY - 28, '本关 4 枚勋章进度', {
        fontFamily: 'sans-serif',
        fontSize: '13px',
        color: '#bfb5a2',
      })
      .setOrigin(0.5);

    this.medalTexts = [];
    for (let i = 0; i < 4; i++) {
      const mx = 86 + i * 122;
      this.add.rectangle(mx, medalY + 6, 112, 34, 0x211d18).setStrokeStyle(1, 0x544b3d);
      const mt = createCrispText(this, mx, medalY + 6, '', {
          fontFamily: 'sans-serif',
          fontSize: '11px',
          color: '#8c8370',
        })
        .setOrigin(0.5);
      this.medalTexts.push(mt);
    }

    // Bottom Actions: Hangar + Launch Sortie
    const hangarBtn = this.add
      .rectangle(140, 775, 200, 62, 0x3b4c5e)
      .setStrokeStyle(2, 0xf4e4c1)
      .setInteractive({ useHandCursor: true });
    createCrispText(this, 140, 775, '机库升级', {
        fontFamily: 'sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#fff8eb',
      })
      .setOrigin(0.5);
    hangarBtn.on('pointerdown', () => {
      audioManager.unlock();
      this.scene.start('HangarScene', { returnTo: 'StageSelectScene' });
    });

    const launchBtn = this.add
      .rectangle(380, 775, 230, 62, 0xb84a27)
      .setStrokeStyle(3, 0xffd166)
      .setInteractive({ useHandCursor: true });
    createCrispText(this, 380, 775, '出击 SORTIE ▶', {
        fontFamily: 'sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#fff8eb',
      })
      .setOrigin(0.5);
    launchBtn.on('pointerdown', () => {
      audioManager.unlock();
      audioManager.playSkill();
      const stage = STAGE_DEFS[this.selectedIdx];
      const diff = DIFFICULTIES[this.diffIdx];
      startNewRun(stage.id, diff);
      this.scene.start('PhaseMapScene', { fromPhase: 0, toPhase: 1 });
    });

    this.refreshUI();
  }

  private refreshUI(): void {
    const stage = STAGE_DEFS[this.selectedIdx];
    const diff = DIFFICULTIES[this.diffIdx];

    this.terrainPreview.setTexture(stage.terrainKey);
    this.biomeTag.setText(`STAGE ${stage.id} / ${STAGE_DEFS.length}  •  ${stage.biomeLabel}`);
    this.stageTitle.setText(stage.name);
    this.bossText.setText(`关底 Boss：${stage.bossName}`);
    this.starBalanceText.setText(`★ ${saveManager.get().stars}`);

    this.diffButtons.forEach((btn, idx) => {
      const selected = idx === this.diffIdx;
      btn.bg.setFillStyle(selected ? 0x5c3e18 : 0x26221d);
      btn.bg.setStrokeStyle(2, selected ? 0xffb703 : 0x736958);
      btn.txt.setColor(selected ? '#ffd166' : '#dcd3c0');
    });

    const medals = saveManager.getMedals(stage.id, diff);
    const labels = ['70% 击毁', '100% 击毁', '全员救援', '无伤通关'];
    this.medalTexts.forEach((mt, i) => {
      mt.setText(`${medals[i] ? '★' : '☆'} ${labels[i]}`);
      mt.setColor(medals[i] ? '#ffd166' : '#787061');
    });
  }

  public update(_t: number, delta: number): void {
    this.terrainPreview.tilePositionY -= (delta / 1000) * 32;
  }
}
