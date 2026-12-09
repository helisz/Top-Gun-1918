import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { createCrispText, DISPLAY_FONT, setupLogicalCamera } from '../config/render';
import { audioManager } from '../core/AudioManager';
import { L } from '../core/i18n';
import { saveManager } from '../core/SaveManager';
import { ACE_CARD_DEFS, getAceCardDesc, getAceCardName, MAX_EQUIPPED_CARDS } from '../data/aceCards';
import {
  getPlaneNation,
  getUpgradeCost,
  getUpgradeDesc,
  getUpgradeLabel,
  PLANE_DEFS,
  UPGRADE_DEFS,
} from '../data/upgrades';
import { enterSceneFade, transitionToScene, triggerHaptic } from '../ui/SceneTransition';
import { createBrassButton, createBrassPanel, createBrassPill } from '../ui/VintageUi';
import { getTextureBaseScale, TEXTURES } from '../visuals/TextureFactory';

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
    enterSceneFade(this);
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x161412);

    createCrispText(this, GAME_WIDTH / 2, 46, L('ALLIED HANGAR', '协约国机库'), {
      fontFamily: DISPLAY_FONT,
      fontSize: '30px',
      color: '#f4e4c1',
      stroke: '#141210',
      strokeThickness: 4,
    }).setOrigin(0.5);

    const pill = createBrassPill(this, GAME_WIDTH - 68, 42, 114, 32, '', '#ffd166', '15px');
    this.starText = pill.label;

    createBrassButton(
      this,
      54,
      42,
      82,
      36,
      L('← BACK', '← 返回'),
      'dark',
      () => transitionToScene(this, this.returnTo),
      '13px'
    );

    this.rowGroup = this.add.container(0, 0);
    this.renderHangar();
  }

  private renderHangar(): void {
    this.rowGroup.removeAll(true);
    const save = saveManager.get();
    this.starText.setText(`★ ${save.stars}`);

    // Brass Tab Switcher
    const tabY = 96;
    const t1Selected = this.activeTab === 'upgrades';
    const b1 = createBrassButton(
      this,
      142,
      tabY,
      236,
      40,
      L('AIRCRAFT & UPGRADES', '战机与强化升级'),
      t1Selected ? 'brass' : 'dark',
      () => {
        this.activeTab = 'upgrades';
        this.renderHangar();
      },
      '14px'
    );
    const b2 = createBrassButton(
      this,
      398,
      tabY,
      236,
      40,
      L(
        `ACE CARDS (${save.aceCards.equipped.length}/${MAX_EQUIPPED_CARDS})`,
        `王牌卡牌 (${save.aceCards.equipped.length}/${MAX_EQUIPPED_CARDS})`
      ),
      !t1Selected ? 'brass' : 'dark',
      () => {
        this.activeTab = 'cards';
        this.renderHangar();
      },
      '14px'
    );
    this.rowGroup.add([b1.container, b2.container]);

    if (this.activeTab === 'upgrades') {
      this.renderUpgradesTab();
    } else {
      this.renderAceCardsTab();
    }
  }

  private renderUpgradesTab(): void {
    const save = saveManager.get();

    const planeY = 192;
    const planeTexMap: Record<string, string> = {
      camel: TEXTURES.PLAYER_LEVEL,
      spad: TEXTURES.SPAD_LEVEL,
      bristol: TEXTURES.BRISTOL_LEVEL,
    };

    PLANE_DEFS.forEach((p, idx) => {
      const px = 98 + idx * 172;
      const unlocked = save.unlockedPlanes.includes(p.id);
      const selected = save.selectedPlane === p.id;

      const panel = createBrassPanel(this, px, planeY, 160, 128, {
        fill: selected ? 0x263d2f : 0x221e1a,
        border: selected ? 0x74c69d : unlocked ? 0xc9a35e : 0x5c5243,
        rivets: false,
      });

      // Aircraft preview sprite right in the hangar card
      const texKey = this.textures.exists(planeTexMap[p.id]) ? planeTexMap[p.id] : TEXTURES.PLAYER_LEVEL;
      const baseScale = getTextureBaseScale(this, texKey);
      const previewHalo = this.add.circle(px, planeY - 22, 27, selected ? 0x52b788 : 0xd4a359, selected ? 0.2 : 0.08);
      const previewImg = this.add
        .image(px, planeY - 22, texKey)
        .setScale(baseScale * 0.86)
        .setAlpha(unlocked ? 1 : 0.62);
      if (!unlocked) {
        previewImg.setTint(0x9ea3a8);
      } else if (selected) {
        this.tweens.add({
          targets: previewImg,
          y: planeY - 26,
          duration: 1100,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }

      const nameTxt = createCrispText(this, px, planeY + 20, `${p.name} (${getPlaneNation(p)})`, {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fff8eb',
        align: 'center',
      }).setOrigin(0.5);

      const statusTxt = createCrispText(
        this,
        px,
        planeY + 44,
        selected
          ? L('✓ ACTIVE', '✓ 已出战')
          : unlocked
            ? L('TAP TO SELECT', '点击切换')
            : L(`UNLOCK ★ ${p.unlockCost}`, `解锁 ★ ${p.unlockCost}`),
        {
          fontFamily: 'sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: selected ? '#95d5b2' : unlocked ? '#dcd3c0' : '#ffd166',
        }
      ).setOrigin(0.5);

      const hit = this.add.rectangle(px, planeY, 160, 128, 0x000000, 0).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        audioManager.unlock();
        if (unlocked) {
          audioManager.playUiClick();
          triggerHaptic(12);
          saveManager.setPlane(p.id);
          this.renderHangar();
        } else if (saveManager.spendStars(p.unlockCost)) {
          triggerHaptic(20);
          saveManager.setPlane(p.id);
          audioManager.playSkill();
          this.renderHangar();
        } else {
          audioManager.playUiDeny();
          triggerHaptic(8);
          this.tweens.add({
            targets: [panel, previewHalo, previewImg, nameTxt, statusTxt],
            x: '+=5',
            duration: 40,
            yoyo: true,
            repeat: 1,
          });
        }
      });

      this.rowGroup.add([panel, previewHalo, previewImg, nameTxt, statusTxt, hit]);
    });

    const startY = 312;
    UPGRADE_DEFS.forEach((def, idx) => {
      const y = startY + idx * 96;
      const lvl = save.upgrades[def.key];
      const isMax = lvl >= def.maxLevel;
      const cost = getUpgradeCost(def, lvl);
      const canBuy = !isMax && save.stars >= cost;

      const panel = createBrassPanel(this, GAME_WIDTH / 2, y, 496, 86, {
        fill: 0x221f1b,
        border: 0x8f7a56,
        rivets: true,
      });

      const title = createCrispText(this, 38, y - 32, `${getUpgradeLabel(def)}   Lv.${lvl}/${def.maxLevel}`, {
        fontFamily: 'sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#f4e4c1',
      });

      const desc = createCrispText(this, 38, y - 9, getUpgradeDesc(def), {
        fontFamily: 'sans-serif',
        fontSize: '11px',
        color: '#b8ad98',
      });

      const pips = this.add.graphics();
      for (let i = 0; i < def.maxLevel; i++) {
        pips.fillStyle(i < lvl ? 0xffb703 : 0x3b352d, 1);
        pips.fillRoundedRect(38 + i * 24, y + 15, 18, 9, 2);
        if (i < lvl) {
          pips.fillStyle(0xfff3b0, 0.5);
          pips.fillRect(39 + i * 24, y + 16, 16, 3);
        }
      }

      const btn = createBrassButton(
        this,
        GAME_WIDTH - 88,
        y,
        120,
        52,
        isMax ? L('MAXED', '已满级') : L(`UP ★${cost}`, `升级 ★${cost}`),
        isMax ? 'olive' : canBuy ? 'crimson' : 'dark',
        () => {
          if (!isMax && saveManager.spendStars(cost)) {
            save.upgrades[def.key] = lvl + 1;
            saveManager.save();
            audioManager.playSkill();
            this.renderHangar();
          }
        },
        '13px'
      );

      this.rowGroup.add([panel, title, desc, pips, btn.container]);
    });
  }

  private renderAceCardsTab(): void {
    const save = saveManager.get();

    const hint = createCrispText(
      this,
      GAME_WIDTH / 2,
      142,
      L(
        `Equip up to ${MAX_EQUIPPED_CARDS} Ace Cards (Random Boss drops or Star unlock)`,
        `最多同时装备 ${MAX_EQUIPPED_CARDS} 张王牌卡牌（击败 Boss 随机掉落，也可星星解锁）`
      ),
      {
        fontFamily: 'sans-serif',
        fontSize: '12px',
        color: '#bfb5a2',
      }
    ).setOrigin(0.5);
    this.rowGroup.add(hint);

    const startY = 216;
    ACE_CARD_DEFS.forEach((card, idx) => {
      const y = startY + idx * 110;
      const owned = saveManager.hasCard(card.id);
      const equipped = saveManager.isCardEquipped(card.id);
      const canBuy = !owned && save.stars >= card.cost;

      const panel = createBrassPanel(this, GAME_WIDTH / 2, y, 496, 96, {
        fill: equipped ? 0x24362a : 0x221f1b,
        border: equipped ? 0x74c69d : owned ? 0xc9a35e : 0x5c5243,
      });

      const ribbon = this.add.rectangle(46, y, 10, 68, card.color);

      const name = createCrispText(this, 68, y - 30, getAceCardName(card), {
        fontFamily: 'sans-serif',
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#f4e4c1',
      });

      const desc = createCrispText(this, 68, y + 2, getAceCardDesc(card), {
        fontFamily: 'sans-serif',
        fontSize: '12px',
        color: '#c9bfa8',
      });

      const btn = createBrassButton(
        this,
        GAME_WIDTH - 88,
        y,
        122,
        50,
        equipped ? L('✓ EQUIPPED', '✓ 已装备') : owned ? L('EQUIP', '点击装备') : L(`BUY ★${card.cost}`, `解锁 ★${card.cost}`),
        equipped ? 'olive' : owned ? 'slate' : canBuy ? 'crimson' : 'dark',
        () => {
          if (owned) {
            saveManager.toggleEquipCard(card.id);
            audioManager.playStarPickup();
            this.renderHangar();
          } else if (saveManager.spendStars(card.cost)) {
            saveManager.unlockCard(card.id);
            audioManager.playSkill();
            this.renderHangar();
          }
        },
        '13px'
      );

      this.rowGroup.add([panel, ribbon, name, desc, btn.container]);
    });
  }
}
