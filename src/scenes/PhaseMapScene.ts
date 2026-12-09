import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, tuning } from '../config/constants';
import { createCrispText, DISPLAY_FONT, setupLogicalCamera } from '../config/render';
import { audioManager } from '../core/AudioManager';
import { L } from '../core/i18n';
import { activeRun } from '../core/RunState';
import { getPhaseTitle, getStageDef, getStageName } from '../data/stages';
import { enterSceneFade, transitionToScene } from '../ui/SceneTransition';
import { createBrassPanel, createBrassPill } from '../ui/VintageUi';
import { getTextureBaseScale, TEXTURES } from '../visuals/TextureFactory';

export interface PhaseMapData {
  fromPhase: number; // 0 if starting stage
  toPhase: number; // 1..5, or 6 if stage cleared
  penaltyApplied?: boolean;
}

/**
 * Vintage WWI military parchment route map shown between every stage phase.
 * Animates the biplane icon along the dashed flight route to the next node.
 */
export class PhaseMapScene extends Phaser.Scene {
  private proceeded = false;
  private dataIn!: PhaseMapData;

  constructor() {
    super('PhaseMapScene');
  }

  public init(data: PhaseMapData): void {
    this.dataIn = data ?? { fromPhase: 0, toPhase: 1 };
    this.proceeded = false;
  }

  public create(): void {
    setupLogicalCamera(this.cameras.main, true);
    enterSceneFade(this, 160, 260);
    const stage = getStageDef(activeRun.stageId);
    const toPhase = this.dataIn.toPhase;

    // Vintage parchment backdrop + riveted brass war-room frame
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x1c1711);
    createBrassPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH - 32, GAME_HEIGHT - 96, {
      fill: 0x332b20,
      border: 0xd4a359,
      alpha: 0.98,
    });

    // Subtle military map grid lines
    const grid = this.add.graphics();
    grid.lineStyle(1, 0x6b5c43, 0.35);
    for (let x = 54; x < GAME_WIDTH - 20; x += 60) {
      grid.lineBetween(x, 76, x, GAME_HEIGHT - 76);
    }
    for (let y = 96; y < GAME_HEIGHT - 76; y += 70) {
      grid.lineBetween(24, y, GAME_WIDTH - 24, y);
    }

    createCrispText(
      this,
      GAME_WIDTH / 2,
      104,
      L(`STAGE ${stage.id} · ${getStageName(stage)}`, `第 ${stage.id} 关 · ${getStageName(stage)}`),
      {
        fontFamily: DISPLAY_FONT,
        fontSize: '30px',
        color: '#f4e4c1',
        stroke: '#1e160d',
        strokeThickness: 4,
      }
    ).setOrigin(0.5);

    createBrassPill(this, GAME_WIDTH / 2, 144, 270, 26, L('FLIGHT ROUTE MAP', '战区航线进度图'), '#ffd166', '12px');

    // 5 Phase Nodes along a winding vertical S-curve (bottom = Phase 1 -> top = Phase 5 Boss)
    const nodes = [
      { x: 165, y: 710 },
      { x: 365, y: 585 },
      { x: 175, y: 460 },
      { x: 360, y: 340 },
      { x: 270, y: 225 },
    ];

    // Draw dashed route path
    const route = this.add.graphics();
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const completed = i + 1 < toPhase;
      route.lineStyle(3, completed ? 0xffb703 : 0x8f7e62, completed ? 0.95 : 0.55);
      const steps = 12;
      for (let s = 0; s < steps; s += 2) {
        const t0 = s / steps;
        const t1 = Math.min(1, (s + 1) / steps);
        route.lineBetween(
          Phaser.Math.Linear(a.x, b.x, t0),
          Phaser.Math.Linear(a.y, b.y, t0),
          Phaser.Math.Linear(a.x, b.x, t1),
          Phaser.Math.Linear(a.y, b.y, t1)
        );
      }
    }

    const icons = ['⚔️', '★', '⚔️', '🛒', '💀'];
    nodes.forEach((pt, idx) => {
      const pNum = idx + 1;
      const cfg = stage.phases[idx];
      const done = pNum < toPhase;
      const current = pNum === toPhase;

      const fill = done ? 0x2f6b47 : current ? 0xa63a24 : 0x262119;
      const stroke = current ? 0xffd166 : done ? 0x74c69d : 0x8f7e62;

      this.add.circle(pt.x, pt.y, current ? 30 : 24, fill).setStrokeStyle(current ? 3.5 : 2, stroke);
      createCrispText(this, pt.x, pt.y, done ? '✓' : icons[idx], {
        fontSize: current ? '22px' : '18px',
        color: '#fff8eb',
      }).setOrigin(0.5);

      const labelX = pt.x < GAME_WIDTH / 2 ? pt.x + 42 : pt.x - 42;
      const originX = pt.x < GAME_WIDTH / 2 ? 0 : 1;
      createCrispText(this, labelX, pt.y, `P${pNum} ${getPhaseTitle(cfg)}`, {
        fontFamily: 'sans-serif',
        fontSize: current ? '15px' : '13px',
        fontStyle: current ? 'bold' : 'normal',
        color: current ? '#ffd166' : done ? '#95d5b2' : '#bfb5a2',
      }).setOrigin(originX, 0.5);
    });

    // Animated plane icon flying from previous node to target node
    const fromIdx = Phaser.Math.Clamp(this.dataIn.fromPhase - 1, 0, 4);
    const toIdx = Phaser.Math.Clamp(toPhase - 1, 0, 4);
    const startPt = this.dataIn.fromPhase === 0 ? { x: 165, y: 785 } : nodes[fromIdx];
    const endPt = nodes[toIdx];

    const plane = this.add
      .image(startPt.x, startPt.y, TEXTURES.PLAYER_LEVEL)
      .setScale(0.75 * getTextureBaseScale(this, TEXTURES.PLAYER_LEVEL));
    plane.setRotation(Math.atan2(endPt.y - startPt.y, endPt.x - startPt.x) + Math.PI / 2);

    this.tweens.add({
      targets: plane,
      x: endPt.x,
      y: endPt.y,
      duration: 950,
      ease: 'Sine.easeInOut',
    });

    if (this.dataIn.penaltyApplied) {
      createCrispText(
        this,
        GAME_WIDTH / 2,
        788,
        L('⚠ Force-Advance Penalty: -30% Stars · 70% Starting HP', '⚠ 强行突进惩罚：-30% 阶段星星 · 70% 血量开局'),
        {
          fontFamily: 'sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ff6b6b',
        }
      ).setOrigin(0.5);
    }

    const nextCfg = stage.phases[toIdx];
    createBrassPanel(this, GAME_WIDTH / 2, 845, 420, 62, {
      fill: 0x1e1913,
      border: 0xb88b4a,
      alpha: 0.92,
      rivets: false,
    });
    createCrispText(
      this,
      GAME_WIDTH / 2,
      835,
      L(`NEXT: Phase ${toPhase} — ${getPhaseTitle(nextCfg)}`, `即将进入：第 ${toPhase} 阶段 — ${getPhaseTitle(nextCfg)}`),
      {
        fontFamily: 'sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#fff8eb',
      }
    ).setOrigin(0.5);

    createCrispText(this, GAME_WIDTH / 2, 860, L('Tap anywhere to deploy ▶', '点击任意处立即出发 ▶'), {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#ffd166',
    }).setOrigin(0.5);

    this.input.once('pointerdown', () => {
      audioManager.unlock();
      this.proceed();
    });

    this.time.delayedCall(1900, () => this.proceed());
  }

  private proceed(): void {
    if (this.proceeded) return;
    this.proceeded = true;

    const toPhase = this.dataIn.toPhase;
    activeRun.currentPhase = toPhase;

    // Check if a random mini-game is scheduled before Phase 1 or Phase 3 (only if Mini-Games enabled)
    if (tuning.miniGamesEnabled && toPhase === 1 && activeRun.scheduledMiniGames.before_1) {
      const kind = activeRun.scheduledMiniGames.before_1;
      delete activeRun.scheduledMiniGames.before_1;
      transitionToScene(this, 'MiniGameScene', { kind, nextScene: 'GameScene' });
      return;
    }
    if (tuning.miniGamesEnabled && toPhase === 3 && activeRun.scheduledMiniGames.before_3) {
      const kind = activeRun.scheduledMiniGames.before_3;
      delete activeRun.scheduledMiniGames.before_3;
      transitionToScene(this, 'MiniGameScene', { kind, nextScene: 'GameScene' });
      return;
    }

    transitionToScene(this, 'GameScene', undefined, { launchHud: true });
  }
}
