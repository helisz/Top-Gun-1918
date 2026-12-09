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
  title: string;
  totalWaves: number; // Number of enemy waves to spawn before phase clear check
  durationSec: number; // Reference duration
}

export interface StageDef {
  id: number; // 1..8
  name: string;
  biome: BiomeId;
  biomeLabel: string;
  bossName: string;
  accentHex: string;
  bgTint: number;
  terrainKey: string;
  hasNaval: boolean;
  hasSearchlight: boolean;
  hasCrosswind: boolean;
  hasVolcanoRocks: boolean;
  phases: StagePhaseConfig[];
}

export const DIFFICULTY_MULT: Record<
  DifficultyId,
  {
    label: string;
    hpMult: number;
    bulletSpeedMult: number;
    playerDamageMult: number;
    enemyCountMult: number;
    starMult: number;
    desc: string;
  }
> = {
  easy: {
    label: '低难度',
    hpMult: 1.0,
    bulletSpeedMult: 1.0,
    playerDamageMult: 0.3, // 基准(0.60) 减半
    enemyCountMult: 1.0,
    starMult: 0.8,
    desc: '受到伤害 -50% · 标准敌军数量 · 0.8x 星星',
  },
  normal: {
    label: '普通',
    hpMult: 1.0,
    bulletSpeedMult: 1.0,
    playerDamageMult: 0.6, // 新基准（原伤害的 60%）
    enemyCountMult: 1.0,
    starMult: 1.0,
    desc: '基准伤害 · 标准敌军数量 · 1.0x 星星',
  },
  hard: {
    label: '高难度',
    hpMult: 1.0,
    bulletSpeedMult: 1.0,
    playerDamageMult: 0.69, // 基准 +15% (0.60 * 1.15)
    enemyCountMult: 1.25, // 敌军数量 +25%
    starMult: 1.4,
    desc: '受到伤害 +15% · 敌军数量 +25% · 1.4x 星星',
  },
  hell: {
    label: '地狱',
    hpMult: 1.0,
    bulletSpeedMult: 1.0,
    playerDamageMult: 0.78, // 基准 +30% (0.60 * 1.30)
    enemyCountMult: 1.5, // 敌军数量 +50%
    starMult: 2.0,
    desc: '受到伤害 +30% · 敌军数量 +50% · 2.0x 星星',
  },
};

function makeStandard5Phases(bossTitle: string): StagePhaseConfig[] {
  return [
    { phase: 1, kind: 'combat', title: '前锋遭遇战', totalWaves: 10, durationSec: 38 },
    { phase: 2, kind: 'bonus_supply', title: '空投补给奖励关', totalWaves: 7, durationSec: 20 },
    { phase: 3, kind: 'combat', title: '纵深阵地突破', totalWaves: 12, durationSec: 46 },
    { phase: 4, kind: 'merchant', title: '战地黑市商人', totalWaves: 0, durationSec: 0 },
    { phase: 5, kind: 'boss', title: bossTitle, totalWaves: 1, durationSec: 0 },
  ];
}

export const STAGE_DEFS: StageDef[] = [
  {
    id: 1,
    name: '佛兰德斯湿地',
    biome: 'wetland',
    biomeLabel: '湿地战壕',
    bossName: 'Gotha G.V 轰炸机',
    accentHex: '#d4a359',
    bgTint: 0x3a3b2c,
    terrainKey: 'terrain_wetland',
    hasNaval: false,
    hasSearchlight: false,
    hasCrosswind: false,
    hasVolcanoRocks: false,
    phases: makeStandard5Phases('BOSS: Gotha G.V 轰炸机'),
  },
  {
    id: 2,
    name: '多佛尔海洋',
    biome: 'ocean',
    biomeLabel: '北海海战',
    bossName: '无畏级战列舰',
    accentHex: '#4ea8de',
    bgTint: 0x1b3b5a,
    terrainKey: 'terrain_ocean',
    hasNaval: true,
    hasSearchlight: false,
    hasCrosswind: false,
    hasVolcanoRocks: false,
    phases: makeStandard5Phases('BOSS: 无畏级战列舰'),
  },
  {
    id: 3,
    name: '马恩河古城',
    biome: 'city_marne',
    biomeLabel: '城市 1 · 古城',
    bossName: '古城轨道重炮列车',
    accentHex: '#e07a5f',
    bgTint: 0x4a3f35,
    terrainKey: 'terrain_city_marne',
    hasNaval: false,
    hasSearchlight: false,
    hasCrosswind: false,
    hasVolcanoRocks: false,
    phases: makeStandard5Phases('BOSS: 古城轨道重炮列车'),
  },
  {
    id: 4,
    name: '东非热带丛林',
    biome: 'jungle',
    biomeLabel: '热带雨林',
    bossName: '丛林装甲炮艇旗舰',
    accentHex: '#52b788',
    bgTint: 0x1e3a28,
    terrainKey: 'terrain_jungle',
    hasNaval: true,
    hasSearchlight: false,
    hasCrosswind: false,
    hasVolcanoRocks: false,
    phases: makeStandard5Phases('BOSS: 丛林装甲炮艇旗舰'),
  },
  {
    id: 5,
    name: '美索不达米亚沙漠',
    biome: 'desert',
    biomeLabel: '沙漠铁路',
    bossName: '沙漠巨型装甲列车',
    accentHex: '#f4a261',
    bgTint: 0x7a5c38,
    terrainKey: 'terrain_desert',
    hasNaval: false,
    hasSearchlight: false,
    hasCrosswind: true,
    hasVolcanoRocks: false,
    phases: makeStandard5Phases('BOSS: 沙漠巨型装甲列车'),
  },
  {
    id: 6,
    name: '伦敦雾都',
    biome: 'city_london',
    biomeLabel: '城市 2 · 雾都',
    bossName: '雾都双联齐柏林艇',
    accentHex: '#98b4c4',
    bgTint: 0x2a323b,
    terrainKey: 'terrain_city_london',
    hasNaval: false,
    hasSearchlight: true,
    hasCrosswind: false,
    hasVolcanoRocks: false,
    phases: makeStandard5Phases('BOSS: 雾都双联齐柏林艇'),
  },
  {
    id: 7,
    name: '亚平宁火山带',
    biome: 'volcano',
    biomeLabel: '熔岩火山',
    bossName: '“熔炉”要塞飞艇',
    accentHex: '#ff6b35',
    bgTint: 0x2e211e,
    terrainKey: 'terrain_volcano',
    hasNaval: false,
    hasSearchlight: false,
    hasCrosswind: false,
    hasVolcanoRocks: true,
    phases: makeStandard5Phases('BOSS: 火山“熔炉”飞艇'),
  },
  {
    id: 8,
    name: '鲁尔工业区夜袭',
    biome: 'ruhr_night',
    biomeLabel: '钢铁夜袭',
    bossName: '超级齐柏林堡垒',
    accentHex: '#c77dff',
    bgTint: 0x16192b,
    terrainKey: 'terrain_ruhr_night',
    hasNaval: false,
    hasSearchlight: true,
    hasCrosswind: false,
    hasVolcanoRocks: false,
    phases: makeStandard5Phases('BOSS: 超级齐柏林空中堡垒'),
  },
];

export function getStageDef(stageId: number): StageDef {
  return STAGE_DEFS.find((s) => s.id === stageId) ?? STAGE_DEFS[0];
}
