import { L } from '../core/i18n';

export interface AceCardDef {
  id: string;
  nameEn: string;
  nameZh: string;
  descEn: string;
  descZh: string;
  color: number;
  cost: number; // Can also drop for free from Bosses
}

export const ACE_CARD_DEFS: AceCardDef[] = [
  {
    id: 'baron_camo',
    nameEn: 'Red Baron Camo',
    nameZh: '红男爵迷彩',
    descEn: 'Shrinks core hitbox by 20% for tighter bullet grazing',
    descZh: '核心受击判定箱再缩小 20%，擦弹更稳',
    color: 0xb83b3b,
    cost: 280,
  },
  {
    id: 'ace_mechanic',
    nameEn: 'Ace Mechanic',
    nameZh: '王牌机械师',
    descEn: 'Starts every sortie with 1 free Deflector Shield',
    descZh: '每次出击开局自带 1 层偏转护盾',
    color: 0x2b6cb0,
    cost: 320,
  },
  {
    id: 'sky_medic',
    nameEn: 'Sky Rescue Corps',
    nameZh: '空中救护队',
    descEn: 'Cuts pilot hover-rescue time from 1.2s to 0.7s',
    descZh: '悬停救援时间由 1.2s 缩短至 0.7s',
    color: 0x2f855a,
    cost: 240,
  },
  {
    id: 'combo_king',
    nameEn: 'Formation Reaper',
    nameZh: '编队收割者',
    descEn: 'Increases full-formation wipe star bonus by +40%',
    descZh: '编队全灭奖励的星星数量 +40%',
    color: 0xb7791f,
    cost: 300,
  },
  {
    id: 'piercing_rounds',
    nameEn: 'Incendiary AP Rounds',
    nameZh: '穿甲燃烧弹',
    descEn: 'Main gun pierces heavy armor at all upgrade levels',
    descZh: '主武器全等级自带破甲，无视重甲减伤',
    color: 0xc05621,
    cost: 420,
  },
  {
    id: 'lucky_star',
    nameEn: 'Field Lucky Star',
    nameZh: '战地幸运星',
    descEn: '+20% bonus Stars upon clearing any stage',
    descZh: '关卡结算星星收益额外 +20%',
    color: 0x6b46c1,
    cost: 360,
  },
];

export function getAceCardName(c: AceCardDef): string {
  return L(c.nameEn, c.nameZh);
}

export function getAceCardDesc(c: AceCardDef): string {
  return L(c.descEn, c.descZh);
}

export const MAX_EQUIPPED_CARDS = 2;
