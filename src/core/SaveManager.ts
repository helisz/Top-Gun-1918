export type PlaneId = 'camel' | 'spad' | 'bristol';
export type DifficultyId = 'normal' | 'hard' | 'insane' | 'nightmare';

export interface SaveData {
  version: number;
  stars: number;
  selectedPlane: PlaneId;
  unlockedPlanes: PlaneId[];
  upgrades: {
    mainCannon: number;
    wingGuns: number;
    hullArmor: number;
    starMagnet: number;
    megaBomb: number;
    shield: number;
  };
  /** key: `${stageId}_${difficulty}` -> [70% kills, 100% kills, all rescued, untouched] */
  medals: Record<string, [boolean, boolean, boolean, boolean]>;
  highestUnlockedStage: number;
}

const SAVE_KEY = 'topgun1918_save_v1';

function createDefaultSave(): SaveData {
  return {
    version: 1,
    stars: 0,
    selectedPlane: 'camel',
    unlockedPlanes: ['camel'],
    upgrades: {
      mainCannon: 1,
      wingGuns: 0,
      hullArmor: 1,
      starMagnet: 1,
      megaBomb: 1,
      shield: 1,
    },
    medals: {},
    highestUnlockedStage: 8, // All 8 biomes unlocked in MVP/Phase 2-3 for immediate testing
  };
}

class SaveManagerImpl {
  private data: SaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): SaveData {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const def = createDefaultSave();
      return {
        ...def,
        ...parsed,
        upgrades: { ...def.upgrades, ...(parsed.upgrades ?? {}) },
        medals: parsed.medals ?? {},
        unlockedPlanes: Array.isArray(parsed.unlockedPlanes) ? parsed.unlockedPlanes : ['camel'],
      };
    } catch {
      return createDefaultSave();
    }
  }

  public save(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }

  public get(): SaveData {
    return this.data;
  }

  public addStars(amount: number): void {
    this.data.stars = Math.max(0, Math.floor(this.data.stars + amount));
    this.save();
  }

  public spendStars(amount: number): boolean {
    if (this.data.stars < amount) return false;
    this.data.stars -= amount;
    this.save();
    return true;
  }

  public setPlane(id: PlaneId): void {
    if (!this.data.unlockedPlanes.includes(id)) {
      this.data.unlockedPlanes.push(id);
    }
    this.data.selectedPlane = id;
    this.save();
  }

  public recordMedals(
    stageId: number,
    difficulty: DifficultyId,
    earned: [boolean, boolean, boolean, boolean]
  ): void {
    const key = `s${stageId}_${difficulty}`;
    const prev = this.data.medals[key] ?? [false, false, false, false];
    this.data.medals[key] = [
      prev[0] || earned[0],
      prev[1] || earned[1],
      prev[2] || earned[2],
      prev[3] || earned[3],
    ];
    this.save();
  }

  public getMedals(stageId: number, difficulty: DifficultyId): [boolean, boolean, boolean, boolean] {
    return this.data.medals[`s${stageId}_${difficulty}`] ?? [false, false, false, false];
  }

  public unlockAll(): void {
    this.data.unlockedPlanes = ['camel', 'spad', 'bristol'];
    this.data.highestUnlockedStage = 8;
    this.data.stars += 10000;
    this.save();
  }

  public reset(): void {
    this.data = createDefaultSave();
    this.save();
  }
}

export const saveManager = new SaveManagerImpl();
