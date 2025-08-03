import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { produce } from 'immer';
import type { ChampionStarLevel, OptionalChampionStarLevel } from '../types/champion';

// Board state management for TFT composition input
// Simplified interface focusing only on items, champions, and augments

// Input validation helpers
const isValidItemCount = (count: number): boolean => {
  return Number.isInteger(count) && count >= 0 && count <= 99; // Reasonable max for TFT
};

const isValidChampionStars = (stars: number): stars is ChampionStarLevel => {
  return [1, 2, 3, 4].includes(stars);
};

const isValidAugmentSlot = (slot: number, maxSlots: number = 4): boolean => {
  return Number.isInteger(slot) && slot >= 0 && slot < maxSlots;
};

export interface BoardState {
  // Item ID -> count (how many of each item the player has)
  items: Record<string, number>;
  
  // Champion ID -> star level (1-4), undefined means not on board
  champions: Record<string, ChampionStarLevel>;
  
  // Variable augment slots (typically 3, but can be up to 4)
  augments: (string | undefined)[];
}

export interface BoardStateActions {
  // Item management
  addItem: (itemId: string) => void;
  removeItem: (itemId: string) => void;
  setItemCount: (itemId: string, count: number) => void;
  
  // Champion management  
  setChampionStars: (championId: string, stars: OptionalChampionStarLevel) => void;
  cycleChampionStars: (championId: string) => void;
  
  // Augment management
  setAugment: (slot: number, augmentId: string | undefined) => void;
  addAugmentSlot: () => void;
  removeAugmentSlot: () => void;
  clearAugments: () => void;
  
  // Utility actions
  clearBoard: () => void;
}

// Memoized selectors for performance optimization
export interface BoardStateSelectors {
  getItemTotal: () => number;
  getChampionCount: () => number;
  getActiveAugments: () => string[];
  getAugmentSlotCount: () => number;
  hasAnyItems: () => boolean;
  hasAnyChampions: () => boolean;
}

export type BoardStore = BoardState & BoardStateActions & BoardStateSelectors;

// Default empty board state
const defaultBoardState: BoardState = {
  items: {},
  champions: {},
  augments: [undefined, undefined, undefined] // Start with 3 slots by default
};

// Zustand store with persistence
export const useBoardState = create<BoardStore>()(
  persist(
    (set, get) => ({
      ...defaultBoardState,

      // Item management
      addItem: (itemId: string) => {
        set(produce((state) => {
          const currentCount = state.items[itemId] || 0;
          const newCount = currentCount + 1;
          if (isValidItemCount(newCount)) {
            state.items[itemId] = newCount;
          }
        }));
      },

      removeItem: (itemId: string) => {
        set(produce((state) => {
          const currentCount = state.items[itemId] || 0;
          if (currentCount <= 1) {
            delete state.items[itemId];
          } else {
            state.items[itemId] = currentCount - 1;
          }
        }));
      },

      setItemCount: (itemId: string, count: number) => {
        if (!isValidItemCount(count)) return;
        
        set(produce((state) => {
          if (count <= 0) {
            delete state.items[itemId];
          } else {
            state.items[itemId] = count;
          }
        }));
      },

      // Champion management
      setChampionStars: (championId: string, stars: OptionalChampionStarLevel) => {
        if (stars !== undefined && !isValidChampionStars(stars)) return;
        
        set(produce((state) => {
          if (stars === undefined) {
            delete state.champions[championId];
          } else {
            state.champions[championId] = stars;
          }
        }));
      },

      cycleChampionStars: (championId: string) => {
        set(produce((state) => {
          const currentStars = state.champions[championId];
          
          // Cycle: undefined -> 1 -> 2 -> 3 -> 4 -> undefined
          if (currentStars === undefined) {
            state.champions[championId] = 1;
          } else if (currentStars === 4) {
            delete state.champions[championId];
          } else {
            state.champions[championId] = (currentStars + 1) as ChampionStarLevel;
          }
        }));
      },

      // Augment management
      setAugment: (slot: number, augmentId: string | undefined) => {
        if (!isValidAugmentSlot(slot, get().augments.length)) return;
        
        set(produce((state) => {
          state.augments[slot] = augmentId;
        }));
      },

      addAugmentSlot: () => {
        set(produce((state) => {
          if (state.augments.length < 4) {
            state.augments.push(undefined);
          }
        }));
      },

      removeAugmentSlot: () => {
        set(produce((state) => {
          if (state.augments.length > 3) {
            state.augments.pop();
          }
        }));
      },

      clearAugments: () => {
        set(produce((state) => {
          state.augments = state.augments.map(() => undefined);
        }));
      },

      // Utility actions
      clearBoard: () => {
        set(produce((state) => {
          state.items = {};
          state.champions = {};
          state.augments = [undefined, undefined, undefined]; // Reset to default 3 slots
        }));
      },

      // Memoized selectors for performance
      getItemTotal: (): number => {
        return Object.values(get().items).reduce((sum, count) => sum + count, 0);
      },

      getChampionCount: (): number => {
        return Object.keys(get().champions).length;
      },

      getActiveAugments: (): string[] => {
        return get().augments.filter((augment): augment is string => augment !== undefined);
      },

      getAugmentSlotCount: (): number => {
        return get().augments.length;
      },

      hasAnyItems: (): boolean => {
        return Object.keys(get().items).length > 0;
      },

      hasAnyChampions: (): boolean => {
        return Object.keys(get().champions).length > 0;
      }
    }),
    {
      name: 'tft-board-state',
      version: 1,
    }
  )
);