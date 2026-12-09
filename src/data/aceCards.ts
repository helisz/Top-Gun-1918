export interface AceCardDef {
  id: string;
  name: string;
  desc: string;
  color: number;
  cost: number; // Can also drop for free from Bosses
}

export const ACE_CARD_DEFS: AceCardDef[] = [
  {
    id: 'baron_camo',
    name: '红男爵迷彩',
    desc: '核心受击判定箱再缩小 20%，擦弹更稳',
    color: 0xb83b3b,
    cost: 280,
  },
  {
    id: 'ace_mechanic',
    name: '王牌机械师',
    desc: '每次出击开局自带 1 层偏转护盾',
    color: 0x2b6cb0,
    cost: 320,
  },
  {
    id: 'sky_medic',
    name: '空中救护队',
    desc: '悬停救援时间由 1.2s 缩短至 0.7s',
    color: 0x2f855a,
    cost: 240,
  },
  {
    id: 'combo_king',
    name: '编队收割者',
    desc: '编队全灭奖励的星星数量 +40%',
    color: 0xb7791f,
    cost: 300,
  },
  {
    id: 'piercing_rounds',
    name: '穿甲燃烧弹',
    desc: '主武器全等级自带破甲，无视重甲减伤',
    color: 0xc05621,
    cost: 420,
  },
  {
    id: 'lucky_star',
    name: '战地幸运星',
    desc: '关卡结算星星收益额外 +20%',
    color: 0x6b46c1,
    cost: 360,
  },
];

export const MAX_EQUIPPED_CARDS = 2;
