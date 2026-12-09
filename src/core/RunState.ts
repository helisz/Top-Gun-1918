import type { DifficultyId } from './SaveManager';
import type { MiniGameKind } from '../debug/DevMenu';

export interface RunState {
  stageId: number;
  difficulty: DifficultyId;
  currentPhase: number; // 1..5
  starsCollected: number;
  enemiesSpawned: number;
  enemiesKilled: number;
  rescuesSpawned: number;
  rescuesSaved: number;
  tookDamage: boolean;
  usedPenaltyAdvance: boolean;
  carryHpRatio: number;
  openingShield: boolean;
  openingOverdrive: boolean;
  bonusBombs: number;
  bonusShields: number;
  bonusStarMult: number;
  /** Maps transition key ('before_1', 'before_3', 'after_5') -> MiniGameKind (1~2 random per run) */
  scheduledMiniGames: Partial<Record<'before_1' | 'before_3' | 'after_5', MiniGameKind>>;
}

export function createRunState(stageId: number, difficulty: DifficultyId): RunState {
  // Randomly schedule 1 or 2 mini-games across the 5-phase sortie
  const allSlots: Array<{ slot: 'before_1' | 'before_3' | 'after_5'; kind: MiniGameKind }> = [
    { slot: 'before_1', kind: 'takeoff' },
    { slot: 'before_3', kind: 'refuel' },
    { slot: 'after_5', kind: 'landing' },
  ];

  // Shuffle and pick 1 or 2
  const shuffled = [...allSlots].sort(() => Math.random() - 0.5);
  const count = Math.random() < 0.5 ? 1 : 2;
  const scheduled: Partial<Record<'before_1' | 'before_3' | 'after_5', MiniGameKind>> = {};
  for (let i = 0; i < count; i++) {
    scheduled[shuffled[i].slot] = shuffled[i].kind;
  }

  return {
    stageId,
    difficulty,
    currentPhase: 1,
    starsCollected: 0,
    enemiesSpawned: 0,
    enemiesKilled: 0,
    rescuesSpawned: 0,
    rescuesSaved: 0,
    tookDamage: false,
    usedPenaltyAdvance: false,
    carryHpRatio: 1.0,
    openingShield: false,
    openingOverdrive: false,
    bonusBombs: 0,
    bonusShields: 0,
    bonusStarMult: 1.0,
    scheduledMiniGames: scheduled,
  };
}

export let activeRun: RunState = createRunState(1, 'normal');

export function startNewRun(stageId: number, difficulty: DifficultyId): RunState {
  activeRun = createRunState(stageId, difficulty);
  return activeRun;
}
