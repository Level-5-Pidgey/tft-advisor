// Champion-related type definitions

// Star levels for champions (1-4 stars possible)
export type ChampionStarLevel = 1 | 2 | 3 | 4;

// Optional star level (when champion is not on board)
export type OptionalChampionStarLevel = ChampionStarLevel | undefined;

// Legacy 3-star support for components that haven't been updated yet
export type LegacyChampionStarLevel = 1 | 2 | 3;
