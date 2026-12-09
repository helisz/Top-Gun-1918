import { L } from '../core/i18n';
import type { PlaneId, SaveData } from '../core/SaveManager';

export type UpgradeKey = keyof SaveData['upgrades'];

export interface UpgradeDef {
  key: UpgradeKey;
  labelEn: string;
  labelZh: string;
  descEn: string;
  descZh: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    key: 'mainCannon',
    labelEn: 'Main Machine Gun',
    labelZh: '主武器机枪',
    descEn: 'Boosts fire rate, damage & spread (Lv3 Twin / Lv6 Tri / Lv9 AP)',
    descZh: '提升射速、单发伤害与弹道数（Lv3双发/Lv6三向/Lv9穿甲）',
    maxLevel: 10,
    baseCost: 80,
    costStep: 90,
  },
  {
    key: 'wingGuns',
    labelEn: 'Wing Angled Guns',
    labelZh: '机翼斜射机枪',
    descEn: 'Adds side-angled cannons covering flanking aircraft',
    descZh: '增加两侧斜向火力覆盖侧翼敌机',
    maxLevel: 8,
    baseCost: 100,
    costStep: 110,
  },
  {
    key: 'hullArmor',
    labelEn: 'Airframe Armor',
    labelZh: '机身装甲',
    descEn: '+20 Max HP per upgrade level',
    descZh: '每级 +20 最大生命值',
    maxLevel: 10,
    baseCost: 70,
    costStep: 80,
  },
  {
    key: 'starMagnet',
    labelEn: 'Star Magnet',
    labelZh: '星星磁铁',
    descEn: 'Greatly expands automatic star collection radius',
    descZh: '大幅扩大自动吸附星星半径',
    maxLevel: 6,
    baseCost: 60,
    costStep: 75,
  },
  {
    key: 'megaBomb',
    labelEn: 'HE Aerial Bomb',
    labelZh: '高爆航弹',
    descEn: 'Increases carried bombs & screen-clearing blast damage',
    descZh: '增加单局携带数量与清屏爆炸伤害',
    maxLevel: 5,
    baseCost: 120,
    costStep: 140,
  },
  {
    key: 'shield',
    labelEn: 'Deflector Shield',
    labelZh: '偏转护盾',
    descEn: 'Increases shield charges & active duration',
    descZh: '增加护盾充能数与持续时间',
    maxLevel: 5,
    baseCost: 120,
    costStep: 140,
  },
];

export function getUpgradeLabel(def: UpgradeDef): string {
  return L(def.labelEn, def.labelZh);
}

export function getUpgradeDesc(def: UpgradeDef): string {
  return L(def.descEn, def.descZh);
}

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}

export interface PlaneDef {
  id: PlaneId;
  name: string;
  nationEn: string;
  nationZh: string;
  roleEn: string;
  roleZh: string;
  unlockCost: number;
  hpBonus: number;
  fireRateMult: number;
  speedBonus: number;
  hasRearGunner: boolean;
}

export const PLANE_DEFS: PlaneDef[] = [
  {
    id: 'camel',
    name: 'Sopwith Camel',
    nationEn: 'UK',
    nationZh: '英国',
    roleEn: 'Balanced All-Rounder (Starter)',
    roleZh: '均衡全能（初始机）',
    unlockCost: 0,
    hpBonus: 0,
    fireRateMult: 1.0,
    speedBonus: 1.0,
    hasRearGunner: false,
  },
  {
    id: 'spad',
    name: 'SPAD S.XIII',
    nationEn: 'France',
    nationZh: '法国',
    roleEn: 'High-Speed Striker · +18% Fire Rate',
    roleZh: '高速突击 · 射速 +18%',
    unlockCost: 350,
    hpBonus: -10,
    fireRateMult: 1.18,
    speedBonus: 1.12,
    hasRearGunner: false,
  },
  {
    id: 'bristol',
    name: 'Bristol F.2',
    nationEn: 'UK',
    nationZh: '英国',
    roleEn: 'Heavy 2-Seater · +40 HP · Auto Swivel Gun',
    roleZh: '重装双座 · +40 HP · 回旋自瞄副炮',
    unlockCost: 500,
    hpBonus: 40,
    fireRateMult: 0.94,
    speedBonus: 0.96,
    hasRearGunner: true,
  },
];

export function getPlaneNation(p: PlaneDef): string {
  return L(p.nationEn, p.nationZh);
}
