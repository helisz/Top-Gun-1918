import type { PlaneId, SaveData } from '../core/SaveManager';

export type UpgradeKey = keyof SaveData['upgrades'];

export interface UpgradeDef {
  key: UpgradeKey;
  label: string;
  desc: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    key: 'mainCannon',
    label: '主武器机枪',
    desc: '提升射速、单发伤害与弹道数（Lv3双发/Lv6三向/Lv9穿甲）',
    maxLevel: 10,
    baseCost: 80,
    costStep: 90,
  },
  {
    key: 'wingGuns',
    label: '机翼斜射机枪',
    desc: '增加两侧斜向火力覆盖侧翼敌机',
    maxLevel: 8,
    baseCost: 100,
    costStep: 110,
  },
  {
    key: 'hullArmor',
    label: '机身装甲',
    desc: '每级 +20 最大生命值',
    maxLevel: 10,
    baseCost: 70,
    costStep: 80,
  },
  {
    key: 'starMagnet',
    label: '星星磁铁',
    desc: '大幅扩大自动吸附星星半径',
    maxLevel: 6,
    baseCost: 60,
    costStep: 75,
  },
  {
    key: 'megaBomb',
    label: '高爆航弹',
    desc: '增加单局携带数量与清屏爆炸伤害',
    maxLevel: 5,
    baseCost: 120,
    costStep: 140,
  },
  {
    key: 'shield',
    label: '偏转护盾',
    desc: '增加护盾充能数与持续时间',
    maxLevel: 5,
    baseCost: 120,
    costStep: 140,
  },
];

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}

export interface PlaneDef {
  id: PlaneId;
  name: string;
  nation: string;
  role: string;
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
    nation: '英国',
    role: '均衡全能（初始机）',
    unlockCost: 0,
    hpBonus: 0,
    fireRateMult: 1.0,
    speedBonus: 1.0,
    hasRearGunner: false,
  },
  {
    id: 'spad',
    name: 'SPAD S.XIII',
    nation: '法国',
    role: '高速突击 · 射速 +18%',
    unlockCost: 350,
    hpBonus: -10,
    fireRateMult: 1.18,
    speedBonus: 1.12,
    hasRearGunner: false,
  },
  {
    id: 'bristol',
    name: 'Bristol F.2',
    nation: '英国',
    role: '重装双座 · +40 HP · 回旋自瞄副炮',
    unlockCost: 500,
    hpBonus: 40,
    fireRateMult: 0.94,
    speedBonus: 0.96,
    hasRearGunner: true,
  },
];
