import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { createCrispText, setupLogicalCamera } from '../config/render';
import { audioManager } from '../core/AudioManager';
import { saveManager } from '../core/SaveManager';
import { ACE_CARD_DEFS, MAX_EQUIPPED_CARDS } from '../data/aceCards';
import { getUpgradeCost, PLANE_DEFS, UPGRADE_DEFS } from '../data/upgrades';

type HangarTab = 'upgrades' | 'cards';

export class HangarScene extends Phaser.Scene {
  private starText!: Phaser.GameObjects.Text;
  private rowGroup!: Phaser.GameObjects.Container;
  private returnTo = 'MenuScene';
  private activeTab: HangarTab = 'upgrades';

  constructor() {
    super('HangarScene');
  }

  public init(data?: { returnTo?: string }): void {
    this.returnTo = data?.returnTo ?? 'MenuScene';
    this.activeTab = 'upgrades';
  }

  public create(): void {
    setupLogicalCamera(this.cameras.main, true);
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x15181c);

    createCrispText(this, GAME_WIDTH / 2, 46, '协约国机库 · HANGAR', {
      fontFamily: 'Georgia, serif',
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#f4e4c1',
    }).setOrigin(0.5);

    this.starText = createCrispText(this, GAME_WIDTH - 18, 20, '', {
      fontFamily: 'monospace',
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#ffb703',
    }).setOrigin(1, 0);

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

    // Tab switcher
    const tabY = 92;
    const t1Selected = this.activeTab === 'upgrades';
    const tab1 = this.add
      .rectangle(142, tabY, 236, 38, t1Selected ? 0x5c3e18 : 0x23272e)
      .setStrokeStyle(2, t1Selected ? 0xffb703 : 0x555c66)
      .setInteractive({ useHandCursor: true });
    const tab1Txt = createCrispText(this, 142, tabY, '战机与强化升级', {
      fontFamily: 'sans-serif',
      fontSize: '14px',
      fontStyle: 'bold',
      color: t1Selected ? '#ffd166' : '#a8b0ba',
    }).setOrigin(0.5);
    tab1.on('pointerdown', () => {
      audioManager.unlock();
      this.activeTab = 'upgrades';
      this.renderHangar();
    });

    const tab2 = this.add
      .rectangle(398, tabY, 236, 38, !t1Selected ? 0x5c3e18 : 0x23272e)
      .setStrokeStyle(2, !t1Selected ? 0xffb703 : 0x555c66)
      .setInteractive({ useHandCursor: true });
    const tab2Txt = createCrispText(
      this,
      398,
      tabY,
      `王牌卡牌 (${save.aceCards.equipped.length}/${MAX_EQUIPPED_CARDS})`,
      {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: !t1Selected ? '#ffd166' : '#a8b0ba',
      }
    ).setOrigin(0.5);
    tab2.on('pointerdown', () => {
      audioManager.unlock();
      this.activeTab = 'cards';
      this.renderHangar();
    });

    this.rowGroup.add([tab1, tab1Txt, tab2, tab2Txt]);

    if (this.activeTab === 'upgrades') {
      this.renderUpgradesTab();
    } else {
      this.renderAceCardsTab();
    }
  }

  private renderUpgradesTab(): void {
    const save = saveManager.get();

    // 1. Aircraft Roster Switcher (3 Allied planes)
    const planeY = 172;
    PLANE_DEFS.forEach((p, idx) => {
      const px = 98 + idx * 172;
      const unlocked = save.unlockedPlanes.includes(p.id);
      const selected = save.selectedPlane === p.id;

      const card = this.add
        .rectangle(px, planeY, 160, 88, selected ? 0x2b4536 : 0x23272e)
        .setStrokeStyle(2, selected ? 0x52b788 : unlocked ? 0x8f826c : 0x4a443c)
        .setInteractive({ useHandCursor: true });

      const nameTxt = createCrispText(this, px, planeY - 22, `${p.name}\n(${p.nation})`, {
        fontFamily: 'monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fff8eb',
        align: 'center',
      }).setOrigin(0.5);

      const statusTxt = createCrispText(
        this,
        px,
        planeY + 20,
        selected ? '✓ 已出战' : unlocked ? '点击切换' : `解锁 ★ ${p.unlockCost}`,
        {
          fontFamily: 'sans-serif',
          fontSize: '12px',
          color: selected ? '#74c69d' : unlocked ? '#dcd3c0' : '#ffb703',
        }
      ).setOrigin(0.5);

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
    const startY = 278;
    UPGRADE_DEFS.forEach((def, idx) => {
      const y = startY + idx * 104;
      const lvl = save.upgrades[def.key];
      const isMax = lvl >= def.maxLevel;
      const cost = getUpgradeCost(def, lvl);
      const canBuy = !isMax && save.stars >= cost;

      const bg = this.add
        .rectangle(GAME_WIDTH / 2, y, 496, 90, 0x21252b)
        .setStrokeStyle(1.5, 0x454d59);

      const title = createCrispText(this, 38, y - 34, `${def.label}   Lv.${lvl}/${def.maxLevel}`, {
        fontFamily: 'sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#f4e4c1',
      });

      const desc = createCrispText(this, 38, y - 10, def.desc, {
        fontFamily: 'sans-serif',
        fontSize: '12px',
        color: '#a8b0ba',
      });

      const pips = this.add.graphics();
      for (let i = 0; i < def.maxLevel; i++) {
        pips.fillStyle(i < lvl ? 0xffb703 : 0x3b424d, 1);
        pips.fillRect(38 + i * 24, y + 18, 18, 8);
      }

      const buyBtn = this.add
        .rectangle(GAME_WIDTH - 86, y, 118, 50, isMax ? 0x2d3a2d : canBuy ? 0xb84a27 : 0x32363d)
        .setStrokeStyle(2, isMax ? 0x52b788 : canBuy ? 0xffd166 : 0x555c66)
        .setInteractive({ useHandCursor: canBuy });

      const buyTxt = createCrispText(this, GAME_WIDTH - 86, y, isMax ? 'MAX' : `升级\n★ ${cost}`, {
        fontFamily: 'monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: isMax ? '#74c69d' : canBuy ? '#fff8eb' : '#7f8791',
        align: 'center',
      }).setOrigin(0.5);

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

  private renderAceCardsTab(): void {
    const save = saveManager.get();

    const hint = createCrispText(
      this,
      GAME_WIDTH / 2,
      138,
      `最多同时装备 ${MAX_EQUIPPED_CARDS} 张王牌卡牌（击败 Boss 随机掉落，也可星星解锁）`,
      {
        fontFamily: 'sans-serif',
        fontSize: '12px',
        color: '#bfb5a2',
      }
    ).setOrigin(0.5);
    this.rowGroup.add(hint);

    const startY = 212;
    ACE_CARD_DEFS.forEach((card, idx) => {
      const y = startY + idx * 112;
      const owned = saveManager.hasCard(card.id);
      const equipped = saveManager.isCardEquipped(card.id);
      const canBuy = !owned && save.stars >= card.cost;

      const bg = this.add
        .rectangle(GAME_WIDTH / 2, y, 496, 98, equipped ? 0x28362c : 0x21252b)
        .setStrokeStyle(2, equipped ? 0x52b788 : owned ? 0xb89c6e : 0x454d59);

      const badge = this.add.rectangle(48, y, 12, 74, card.color);

      const name = createCrispText(this, 70, y - 30, card.name, {
        fontFamily: 'sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#f4e4c1',
      });

      const desc = createCrispText(this, 70, y + 2, card.desc, {
        fontFamily: 'sans-serif',
        fontSize: '13px',
        color: '#c2c8d1',
      });

      const actionBtn = this.add
        .rectangle(
          GAME_WIDTH - 88,
          y,
          122,
          50,
          equipped ? 0x2d6a4f : owned ? 0x3b4c5e : canBuy ? 0xb84a27 : 0x32363d
        )
        .setStrokeStyle(2, equipped ? 0x95d5b2 : owned ? 0xf4e4c1 : canBuy ? 0xffd166 : 0x555c66)
        .setInteractive({ useHandCursor: owned || canBuy });

      const actionTxt = createCrispText(
        this,
        GAME_WIDTH - 88,
        y,
        equipped ? '✓ 已装备' : owned ? '点击装备' : `解锁\n★ ${card.cost}`,
        {
          fontFamily: 'monospace',
          fontSize: '14px',
          fontStyle: 'bold',
          color: equipped ? '#d8f3dc' : owned || canBuy ? '#fff8eb' : '#7f8791',
          align: 'center',
        }
      ).setOrigin(0.5);

      actionBtn.on('pointerdown', () => {
        audioManager.unlock();
        if (owned) {
          saveManager.toggleEquipCard(card.id);
          audioManager.playStarPickup();
          this.renderHangar();
        } else if (saveManager.spendStars(card.cost)) {
          saveManager.unlockCard(card.id);
          audioManager.playSkill();
          this.renderHangar();
        }
      });

      this.rowGroup.add([bg, badge, name, desc, actionBtn, actionTxt]);
    });
  }
}
