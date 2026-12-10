import { L } from '../core/i18n';
import type { DifficultyId } from '../core/SaveManager';

export type BiomeId =
  | 'wetland'
  | 'ocean'
  | 'city_marne'
  | 'jungle'
  | 'desert'
  | 'city_london'
  | 'volcano'
  | 'ruhr_night';

export type PhaseKind = 'combat' | 'bonus_supply' | 'merchant' | 'boss';

export interface StagePhaseConfig {
  phase: number; // 1..5
  kind: PhaseKind;
  titleEn: string;
  titleZh: string;
  totalWaves: number;
  durationSec: number;
}

export interface StageDef {
  id: number;
  nameEn: string;
  nameZh: string;
  biome: BiomeId;
  biomeLabelEn: string;
  biomeLabelZh: string;
  bossNameEn: string;
  bossNameZh: string;
  bossHullKey: string;
  accentHex: string;
  bgTint: number;
  terrainKey: string;
  hasNaval: boolean;
  hasSearchlight: boolean;
  hasCrosswind: boolean;
  hasVolcanoRocks: boolean;
  phases: StagePhaseConfig[];
}

export interface DifficultyConfig {
  labelEn: string;
  labelZh: string;
  hpMult: number;
  bulletSpeedMult: number;
  playerDamageMult: number;
  enemyCountMult: number;
  starMult: number;
  descEn: string;
  descZh: string;
}

export const DIFFICULTY_MULT: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    labelEn: 'EASY',
    labelZh: '低难度',
    hpMult: 1.0,
    bulletSpeedMult: 1.0,
    playerDamageMult: 0.3,
    enemyCountMult: 1.0,
    starMult: 0.8,
    descEn: 'Damage -50% · Standard Enemies · 0.8x Stars',
    descZh: '受到伤害 -50% · 标准敌军数量 · 0.8x 星星',
  },
  normal: {
    labelEn: 'NORMAL',
    labelZh: '普通',
    hpMult: 1.0,
    bulletSpeedMult: 1.0,
    playerDamageMult: 0.6,
    enemyCountMult: 1.0,
    starMult: 1.0,
    descEn: 'Standard Damage · Standard Enemies · 1.0x Stars',
    descZh: '基准伤害 · 标准敌军数量 · 1.0x 星星',
  },
  hard: {
    labelEn: 'HARD',
    labelZh: '高难度',
    hpMult: 1.0,
    bulletSpeedMult: 1.0,
    playerDamageMult: 0.69,
    enemyCountMult: 1.25,
    starMult: 1.4,
    descEn: 'Damage +15% · Enemies +25% · 1.4x Stars',
    descZh: '受到伤害 +15% · 敌军数量 +25% · 1.4x 星星',
  },
  hell: {
    labelEn: 'HELL',
    labelZh: '地狱',
    hpMult: 1.0,
    bulletSpeedMult: 1.0,
    playerDamageMult: 0.78,
    enemyCountMult: 1.5,
    starMult: 2.0,
    descEn: 'Damage +30% · Enemies +50% · 2.0x Stars',
    descZh: '受到伤害 +30% · 敌军数量 +50% · 2.0x 星星',
  },
};

export function getDiffLabel(d: DifficultyConfig): string {
  return L(d.labelEn, d.labelZh);
}

export function getDiffDesc(d: DifficultyConfig): string {
  return L(d.descEn, d.descZh);
}

export function getStageName(s: StageDef): string {
  return L(s.nameEn, s.nameZh);
}

export function getStageBiomeLabel(s: StageDef): string {
  return L(s.biomeLabelEn, s.biomeLabelZh);
}

export function getStageBossName(s: StageDef): string {
  return L(s.bossNameEn, s.bossNameZh);
}

export function getPhaseTitle(p: StagePhaseConfig): string {
  return L(p.titleEn, p.titleZh);
}

function makeStandard5Phases(bossTitleEn: string, bossTitleZh: string): StagePhaseConfig[] {
  return [
    { phase: 1, kind: 'combat', titleEn: 'Vanguard Skirmish', titleZh: '前锋遭遇战', totalWaves: 16, durationSec: 36 },
    { phase: 2, kind: 'bonus_supply', titleEn: 'Convoy Escort Assault', titleZh: '补给线遭遇战', totalWaves: 20, durationSec: 44 },
    { phase: 3, kind: 'combat', titleEn: 'Deep Line Assault', titleZh: '纵深阵地突破', totalWaves: 24, durationSec: 52 },
    { phase: 4, kind: 'merchant', titleEn: 'Elite Guard & Merchant', titleZh: '精英护卫与黑市商人', totalWaves: 5, durationSec: 0 },
    { phase: 5, kind: 'boss', titleEn: bossTitleEn, titleZh: bossTitleZh, totalWaves: 1, durationSec: 0 },
  ];
}

export const STAGE_DEFS: StageDef[] = [
  {
    id: 1,
    nameEn: 'Flanders Wetlands',
    nameZh: '佛兰德斯湿地',
    biome: 'wetland',
    biomeLabelEn: 'Trench Wetlands',
    biomeLabelZh: '湿地战壕',
    bossNameEn: 'Gotha G.V Heavy Bomber',
    bossNameZh: 'Gotha G.V 轰炸机',
    bossHullKey: 'boss_hull',
    accentHex: '#d4a359',
    bgTint: 0x3a3b2c,
    terrainKey: 'terrain_wetland',
    hasNaval: false,
    hasSearchlight: false,
    hasCrosswind: false,
    hasVolcanoRocks: false,
    phases: makeStandard5Phases('BOSS: Gotha G.V Heavy Bomber', '首领：Gotha G.V 轰炸机'),
  },
  {
    id: 2,
    nameEn: 'Strait of Dover',
    nameZh: '多佛尔海洋',
    biome: 'ocean',
    biomeLabelEn: 'North Sea Naval',
    biomeLabelZh: '北海海战',
    bossNameEn: 'Dreadnought Battleship',
    bossNameZh: '无畏级战列舰',
    bossHullKey: 'boss_hull_dreadnought',
    accentHex: '#4ea8de',
    bgTint: 0x1b3b5a,
    terrainKey: 'terrain_ocean',
    hasNaval: true,
    hasSearchlight: false,
    hasCrosswind: false,
    hasVolcanoRocks: false,
    phases: makeStandard5Phases('BOSS: Dreadnought Battleship', '首领：无畏级战列舰'),
  },
  {
    id: 3,
    nameEn: 'Old Town Marne',
    nameZh: '马恩河古城',
    biome: 'city_marne',
    biomeLabelEn: 'City I · Old Town',
    biomeLabelZh: '城市 1 · 古城',
    bossNameEn: 'Siege Railgun Train',
    bossNameZh: '古城轨道重炮列车',
    bossHullKey: 'boss_hull_train',
    accentHex: '#e07a5f',
    bgTint: 0x4a3f35,
    terrainKey: 'terrain_city_marne',
    hasNaval: false,
    hasSearchlight: false,
    hasCrosswind: false,
    hasVolcanoRocks: false,
    phases: makeStandard5Phases('BOSS: Siege Railgun Train', '首领：古城轨道重炮列车'),
  },
  {
    id: 4,
    nameEn: 'East Africa Jungle',
    nameZh: '东非热带丛林',
    biome: 'jungle',
    biomeLabelEn: 'Tropical Rainforest',
    biomeLabelZh: '热带雨林',
    bossNameEn: 'Armored River Flagship',
    bossNameZh: '丛林装甲炮艇旗舰',
    bossHullKey: 'boss_hull_gunboat',
    accentHex: '#52b788',
    bgTint: 0x1e3a28,
    terrainKey: 'terrain_jungle',
    hasNaval: true,
    hasSearchlight: false,
    hasCrosswind: false,
    hasVolcanoRocks: false,
    phases: makeStandard5Phases('BOSS: Armored River Flagship', '首领：丛林装甲炮艇旗舰'),
  },
  {
    id: 5,
    nameEn: 'Mesopotamia Desert',
    nameZh: '美索不达米亚沙漠',
    biome: 'desert',
    biomeLabelEn: 'Desert Railway',
    biomeLabelZh: '沙漠铁路',
    bossNameEn: 'Desert Armored Train',
    bossNameZh: '沙漠巨型装甲列车',
    bossHullKey: 'boss_hull_train',
    accentHex: '#f4a261',
    bgTint: 0x7a5c38,
    terrainKey: 'terrain_desert',
    hasNaval: false,
    hasSearchlight: false,
    hasCrosswind: true,
    hasVolcanoRocks: false,
    phases: makeStandard5Phases('BOSS: Desert Armored Train', '首领：沙漠巨型装甲列车'),
  },
  {
    id: 6,
    nameEn: 'Foggy London',
    nameZh: '伦敦雾都',
    biome: 'city_london',
    biomeLabelEn: 'City II · Foggy Capital',
    biomeLabelZh: '城市 2 · 雾都',
    bossNameEn: 'Twin Zeppelin Raiders',
    bossNameZh: '雾都双联齐柏林艇',
    bossHullKey: 'boss_hull_twin_zeppelin',
    accentHex: '#98b4c4',
    bgTint: 0x2a323b,
    terrainKey: 'terrain_city_london',
    hasNaval: false,
    hasSearchlight: true,
    hasCrosswind: false,
    hasVolcanoRocks: false,
    phases: makeStandard5Phases('BOSS: Twin Zeppelin Raiders', '首领：雾都双联齐柏林艇'),
  },
  {
    id: 7,
    nameEn: 'Apennine Volcanoes',
    nameZh: '亚平宁火山带',
    biome: 'volcano',
    biomeLabelEn: 'Molten Caldera',
    biomeLabelZh: '熔岩火山',
    bossNameEn: 'Furnace Fortress Airship',
    bossNameZh: '“熔炉”要塞飞艇',
    bossHullKey: 'boss_hull_furnace',
    accentHex: '#ff6b35',
    bgTint: 0x2e211e,
    terrainKey: 'terrain_volcano',
    hasNaval: false,
    hasSearchlight: false,
    hasCrosswind: false,
    hasVolcanoRocks: true,
    phases: makeStandard5Phases('BOSS: Furnace Fortress Airship', '首领：火山“熔炉”飞艇'),
  },
  {
    id: 8,
    nameEn: 'Ruhr Night Raid',
    nameZh: '鲁尔工业区夜袭',
    biome: 'ruhr_night',
    biomeLabelEn: 'Iron Night Raid',
    biomeLabelZh: '钢铁夜袭',
    bossNameEn: 'Super Zeppelin Fortress',
    bossNameZh: '超级齐柏林堡垒',
    bossHullKey: 'boss_hull_super_zeppelin',
    accentHex: '#c77dff',
    bgTint: 0x16192b,
    terrainKey: 'terrain_ruhr_night',
    hasNaval: false,
    hasSearchlight: true,
    hasCrosswind: false,
    hasVolcanoRocks: false,
    phases: makeStandard5Phases('BOSS: Super Zeppelin Fortress', '首领：超级齐柏林空中堡垒'),
  },
];

export function getStageDef(stageId: number): StageDef {
  return STAGE_DEFS.find((s) => s.id === stageId) ?? STAGE_DEFS[0];
}
