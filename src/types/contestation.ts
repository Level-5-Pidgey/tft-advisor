// Contestation level indicates how many opposing players have a specific unit
export type ContestationLevel = 'low' | 'medium' | 'high' | 'very-high';

// Map of unit names to their contestation level
export type ContestedUnits = Record<string, ContestationLevel>;

// Visual styling configuration for contestation levels
export interface ContestationStyle {
	color: string;
	bgColor: string;
	borderColor: string;
	textColor: string;
	description: string;
	playerCount: string;
}

// Preset configurations for common lobby scenarios
export type ContestationPreset = 'reroll-lobby' | 'fast-8-lobby' | 'clear-all';

export interface ContestationPresetConfig {
	name: string;
	description: string;
	units: ContestedUnits;
}

// Unit importance classification for contestation scoring
export type UnitImportance = 'carry' | 'high-cost' | 'support';

// Contestation scoring configuration for the recommendation engine
export interface ContestationScoringConfig {
	// Base penalties by contestation level
	basePenalties: {
		lowPenalty: number; // 1-2 players
		mediumPenalty: number; // 3-4 players
		highPenalty: number; // 5-6 players
		veryHighPenalty: number; // 7+ players
	};

	// Multipliers by unit importance
	importanceMultipliers: {
		carry: number; // Units with items or 3* (most important)
		highCost: number; // 4-5 cost units (moderately important)
		support: number; // Low-medium cost units without items (least important)
	};
}
