import type { ChampionStarLevel } from './champion';

// Playstyle tags for compositions
export type PlaystyleTag =
	| '4-cost Fast 8'
	| 'Reroll'
	| 'Loss Streak'
	| 'Win Streak'
	| 'Hyperroll'
	| 'Standard'
	| 'Flex';

// Tier classification based on score
export type CompositionTier = 'S' | 'A' | 'B' | 'C' | 'D';

export type CompositionRecommendation = {
	id: string;
	name: string;
	score: number;
	tier?: CompositionTier; // Calculated from score
	playstyle?: PlaystyleTag;
	units: {
		early: CompUnit[];
		late: CompUnit[];
	};
	traits: TraitInfo[];
	componentPriority?: string[]; // Calculated ordered list of component IDs
	guideUrl?: string; // Link to original guide
};

export interface CompUnit {
	name: string;
	stars: ChampionStarLevel;
	status: 'owned' | 'missing' | 'upgradable';
	position?: { x: number; y: number };
	items: [CompItem?, CompItem?, CompItem?]; // Tuple enforcing max 3 completed items
}

export interface CompItem {
	name: string;
	status: 'available' | 'has_components' | 'missing';
	alternatives?: string[]; // For tooltip display
}

interface TraitInfo {
	name: string;
	level: number;
}
