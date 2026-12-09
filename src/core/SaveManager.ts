import { ACE_CARD_DEFS, getAceCardName, MAX_EQUIPPED_CARDS } from '../data/aceCards';

export type PlaneId = 'camel' | 'spad' | 'bristol';
export type DifficultyId = 'easy' | 'normal' | 'hard' | 'hell';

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
  /** key: `s${stageId}_${difficulty}` -> [70% kills, 100% kills, all rescued, untouched] */
  medals: Record<string, [boolean, boolean, boolean, boolean]>;
  aceCards: {
    owned: string[];
    equipped: string[];
  };
  highestUnlockedStage: number;
}

const SAVE_KEY = 'topgun1918_save_v1';

function createDefaultSave(): SaveData {
  return {
    version: 2,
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
    aceCards: {
      owned: [],
      equipped: [],
    },
    highestUnlockedStage: 8,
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
        version: 2,
        upgrades: { ...def.upgrades, ...(parsed.upgrades ?? {}) },
        medals: parsed.medals ?? {},
        aceCards: {
          owned: Array.isArray(parsed.aceCards?.owned) ? parsed.aceCards.owned : [],
          equipped: Array.isArray(parsed.aceCards?.equipped) ? parsed.aceCards.equipped : [],
        },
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

  public hasCard(id: string): boolean {
    return this.data.aceCards.owned.includes(id);
  }

  public isCardEquipped(id: string): boolean {
    return this.data.aceCards.equipped.includes(id);
  }

  public unlockCard(id: string): void {
    if (!this.data.aceCards.owned.includes(id)) {
      this.data.aceCards.owned.push(id);
      if (this.data.aceCards.equipped.length < MAX_EQUIPPED_CARDS) {
        this.data.aceCards.equipped.push(id);
      }
      this.save();
    }
  }

  public toggleEquipCard(id: string): boolean {
    if (!this.hasCard(id)) return false;
    const idx = this.data.aceCards.equipped.indexOf(id);
    if (idx >= 0) {
      this.data.aceCards.equipped.splice(idx, 1);
      this.save();
      return true;
    }
    if (this.data.aceCards.equipped.length >= MAX_EQUIPPED_CARDS) {
      // Replace oldest equipped card for smooth 1-tap UX on mobile
      this.data.aceCards.equipped.shift();
    }
    this.data.aceCards.equipped.push(id);
    this.save();
    return true;
  }

  /** Grants a random unowned Ace Card (e.g. Boss victory reward). Returns localized card name or null. */
  public grantRandomUnownedCard(): string | null {
    const unowned = ACE_CARD_DEFS.filter((c) => !this.hasCard(c.id));
    if (unowned.length === 0) return null;
    const picked = unowned[Math.floor(Math.random() * unowned.length)];
    this.unlockCard(picked.id);
    return getAceCardName(picked);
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
    this.data.aceCards.owned = ACE_CARD_DEFS.map((c) => c.id);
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
