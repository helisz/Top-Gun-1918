import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { createCrispText, setupLogicalCamera } from '../config/render';
import { audioManager } from '../core/AudioManager';
import { saveManager } from '../core/SaveManager';
import { getUpgradeCost, PLANE_DEFS, UPGRADE_DEFS } from '../data/upgrades';

export class HangarScene extends Phaser.Scene {
  private starText!: Phaser.GameObjects.Text;
  private rowGroup!: Phaser.GameObjects.Container;
  private returnTo = 'MenuScene';

  constructor() {
    super('HangarScene');
  }

  public init(data?: { returnTo?: string }): void {
    this.returnTo = data?.returnTo ?? 'MenuScene';
  }

  public create(): void {
    setupLogicalCamera(this.cameras.main, true);
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x15181c);

    createCrispText(this, GAME_WIDTH / 2, 46, '协约国机库 · HANGAR', {
        fontFamily: 'Georgia, serif',
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#f4e4c1',
      })
      .setOrigin(0.5);

    this.starText = createCrispText(this, GAME_WIDTH - 18, 20, '', {
        fontFamily: 'monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffb703',
      })
      .setOrigin(1, 0);

    const backBtn = this.add
      .rectangle(54, 34, 80, 36, 0x2e2a25)
      .setStrokeStyle(1.5, 0xb8ad98)
      .setInteractive({ useHandCursor: true });
    createCrispText(this, 54, 34, '← 返回', { fontSize: '14px', color: '#f4e4c1' }).setOrigin(0.5);
    backBtn.on('pointerdown', () => {
      audioManager.unlock();
      this.scene.start(this.returnTo);
    });

    this.rowGroup = this.add.container(0, 0);
    this.renderHangar();
  }

  private renderHangar(): void {
    this.rowGroup.removeAll(true);
    const save = saveManager.get();
    this.starText.setText(`★ ${save.stars}`);

    // 1. Aircraft Roster Switcher (3 Allied planes)
    const planeY = 128;
    PLANE_DEFS.forEach((p, idx) => {
      const px = 98 + idx * 172;
      const unlocked = save.unlockedPlanes.includes(p.id);
      const selected = save.selectedPlane === p.id;

      const card = this.add
        .rectangle(px, planeY, 160, 96, selected ? 0x2b4536 : 0x23272e)
        .setStrokeStyle(2, selected ? 0x52b788 : unlocked ? 0x8f826c : 0x4a443c)
        .setInteractive({ useHandCursor: true });

      const nameTxt = createCrispText(this, px, planeY - 26, `${p.name}\n(${p.nation})`, {
          fontFamily: 'monospace',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#fff8eb',
          align: 'center',
        })
        .setOrigin(0.5);

      const statusTxt = createCrispText(this, px, planeY + 20, selected ? '✓ 已出战' : unlocked ? '点击切换' : `解锁 ★ ${p.unlockCost}`, {
          fontFamily: 'sans-serif',
          fontSize: '12px',
          color: selected ? '#74c69d' : unlocked ? '#dcd3c0' : '#ffb703',
        })
        .setOrigin(0.5);

      card.on('pointerdown', () => {
        audioManager.unlock();
        if (unlocked) {
          saveManager.setPlane(p.id);
          audioManager.playStarPickup();
          this.renderHangar();
        } else if (saveManager.spendStars(p.unlockCost)) {
          saveManager.setPlane(p.id);
          audioManager.playSkill();
          this.renderHangar();
        }
      });

      this.rowGroup.add([card, nameTxt, statusTxt]);
    });

    // 2. Permanent Upgrade Tree (6 upgrades)
    const startY = 236;
    UPGRADE_DEFS.forEach((def, idx) => {
      const y = startY + idx * 108;
      const lvl = save.upgrades[def.key];
      const isMax = lvl >= def.maxLevel;
      const cost = getUpgradeCost(def, lvl);
      const canBuy = !isMax && save.stars >= cost;

      const bg = this.add
        .rectangle(GAME_WIDTH / 2, y, 496, 94, 0x21252b)
        .setStrokeStyle(1.5, 0x454d59);

      const title = createCrispText(this, 38, y - 34, `${def.label}   Lv.${lvl}/${def.maxLevel}`, {
        fontFamily: 'sans-serif',
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#f4e4c1',
      });

      const desc = createCrispText(this, 38, y - 10, def.desc, {
        fontFamily: 'sans-serif',
        fontSize: '12px',
        color: '#a8b0ba',
      });

      // Level pips
      const pips = this.add.graphics();
      for (let i = 0; i < def.maxLevel; i++) {
        pips.fillStyle(i < lvl ? 0xffb703 : 0x3b424d, 1);
        pips.fillRect(38 + i * 24, y + 18, 18, 8);
      }

      const buyBtn = this.add
        .rectangle(GAME_WIDTH - 86, y, 118, 52, isMax ? 0x2d3a2d : canBuy ? 0xb84a27 : 0x32363d)
        .setStrokeStyle(2, isMax ? 0x52b788 : canBuy ? 0xffd166 : 0x555c66)
        .setInteractive({ useHandCursor: canBuy });

      const buyTxt = createCrispText(this, GAME_WIDTH - 86, y, isMax ? 'MAX' : `升级\n★ ${cost}`, {
          fontFamily: 'monospace',
          fontSize: '14px',
          fontStyle: 'bold',
          color: isMax ? '#74c69d' : canBuy ? '#fff8eb' : '#7f8791',
          align: 'center',
        })
        .setOrigin(0.5);

      buyBtn.on('pointerdown', () => {
        audioManager.unlock();
        if (!isMax && saveManager.spendStars(cost)) {
          save.upgrades[def.key] = lvl + 1;
          saveManager.save();
          audioManager.playSkill();
          this.renderHangar();
        }
      });

      this.rowGroup.add([bg, title, desc, pips, buyBtn, buyTxt]);
    });
  }
}
