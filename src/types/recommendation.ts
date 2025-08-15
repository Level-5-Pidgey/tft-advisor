import { ChampionStarLevel } from './champion.ts';

export type CompositionRecommendation = {
	id: string;
	name: string;
	score: number;
	units: {
		early: CompUnit[];
		late: CompUnit[];
	};
	traits: TraitInfo[];
};

interface CompUnit {
	name: string;
	stars: ChampionStarLevel;
	status: 'owned' | 'missing' | 'upgradable';
	position?: { x: number; y: number };
	items: CompItem[];
}

interface CompItem {
	name: string;
	status: 'available' | 'has_components' | 'missing';
	targetUnit: string;
	alternatives: string[];
}

interface TraitInfo {
	name: string;
	level: number;
}
