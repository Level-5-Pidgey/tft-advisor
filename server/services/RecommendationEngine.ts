import type { BoardState } from '../../src/stores/boardState';
import type { CompositionRecommendation, CompItem } from '../../src/types/recommendation';
import type { ScrapedComposition } from '../scrapers/BaseScraper';
import { CompositionService } from './CompositionService';

export interface ScoringConfig {
	itemMatch: {
		exactMatch: number; // Points for having the exact item
		componentMatch: number; // Points for having components to build the item
		wrongDamageType: number; // Penalty for wrong damage type items
	};
	unitMatch: {
		coreUnit: number; // Points for having core units
		flexibleUnit: number; // Points for having flexible units
		starBonus: number; // Additional points per star level
		missingPenalty: number; // Penalty for missing core units
	};
	augmentMatch: {
		directMatch: number; // Points for augment directly supporting comp
		traitSynergy: number; // Points for augment synergizing with traits
		antiSynergy: number; // Penalty for conflicting augments
	};
	weights: {
		items: number; // Weight multiplier for item score
		units: number; // Weight multiplier for unit score
		augments: number; // Weight multiplier for augment score
	};
}

const DEFAULT_SCORING_CONFIG: ScoringConfig = {
	itemMatch: {
		exactMatch: 2,
		componentMatch: 1,
		wrongDamageType: -1,
	},
	unitMatch: {
		coreUnit: 2,
		flexibleUnit: 1,
		starBonus: 0.5,
		missingPenalty: -1,
	},
	augmentMatch: {
		directMatch: 3,
		traitSynergy: 1,
		antiSynergy: -2,
	},
	weights: {
		items: 1.0,
		units: 1.5, // Units are more important than items
		augments: 1.2,
	},
};

export interface ScoringResult {
	totalScore: number;
	breakdown: {
		itemScore: number;
		unitScore: number;
		augmentScore: number;
		baseScore: number;
	};
	itemMatches: Array<{
		itemName: string;
		status: 'available' | 'has_components' | 'missing';
		score: number;
	}>;
	unitMatches: Array<{
		unitName: string;
		status: 'owned' | 'missing' | 'upgradable';
		score: number;
	}>;
}

export class RecommendationEngine {
	private compositionService: CompositionService;
	private config: ScoringConfig;

	constructor(compositionService: CompositionService, config: Partial<ScoringConfig> = {}) {
		this.compositionService = compositionService;
		this.config = { ...DEFAULT_SCORING_CONFIG, ...config };
	}

	/**
	 * Get personalized recommendations based on player's current board state
	 */
	async getRecommendations(
		boardState: BoardState,
		maxResults: number = 5,
		minScore: number = 0
	): Promise<CompositionRecommendation[]> {
		// Get all available compositions
		const compositions = this.compositionService.getAllCompositions();

		if (compositions.length === 0) {
			console.warn('[RecommendationEngine] No compositions available');
			return [];
		}

		// Score each composition against the board state
		const scoredCompositions: Array<{
			composition: ScrapedComposition;
			scoringResult: ScoringResult;
		}> = [];

		for (const composition of compositions) {
			const scoringResult = this.scoreComposition(composition, boardState);

			if (scoringResult.totalScore >= minScore) {
				scoredCompositions.push({ composition, scoringResult });
			}
		}

		// Sort by score (highest first)
		scoredCompositions.sort((a, b) => b.scoringResult.totalScore - a.scoringResult.totalScore);

		// Take top results
		const topCompositions = scoredCompositions.slice(0, maxResults);

		// Transform to recommendation format with updated unit/item statuses
		const recommendations: CompositionRecommendation[] = [];

		for (const { composition, scoringResult } of topCompositions) {
			const recommendation = this.transformToRecommendation(composition, scoringResult);
			recommendations.push(recommendation);
		}

		return recommendations;
	}

	/**
	 * Score a single composition against the player's board state
	 */
	private scoreComposition(composition: ScrapedComposition, boardState: BoardState): ScoringResult {
		const itemScore = this.scoreItems(composition, boardState);
		const unitScore = this.scoreUnits(composition, boardState);
		const augmentScore = this.scoreAugments(composition, boardState);

		// Apply weights
		const weightedItemScore = itemScore.score * this.config.weights.items;
		const weightedUnitScore = unitScore.score * this.config.weights.units;
		const weightedAugmentScore = augmentScore.score * this.config.weights.augments;

		// Base score for tier (if available)
		const baseScore = this.getBaseScore(composition);

		const totalScore = Math.max(0, weightedItemScore + weightedUnitScore + weightedAugmentScore + baseScore);

		return {
			totalScore,
			breakdown: {
				itemScore: weightedItemScore,
				unitScore: weightedUnitScore,
				augmentScore: weightedAugmentScore,
				baseScore,
			},
			itemMatches: itemScore.matches,
			unitMatches: unitScore.matches,
		};
	}

	/**
	 * Score items compatibility
	 */
	private scoreItems(
		composition: ScrapedComposition,
		boardState: BoardState
	): {
		score: number;
		matches: Array<{ itemName: string; status: 'available' | 'has_components' | 'missing'; score: number }>;
	} {
		let totalScore = 0;
		const matches: Array<{ itemName: string; status: 'available' | 'has_components' | 'missing'; score: number }> =
			[];

		// Collect all items needed from the composition
		const allUnits = [...composition.units.early, ...composition.units.late];
		const itemsNeeded: string[] = [];

		for (const unit of allUnits) {
			if (unit.items) {
				itemsNeeded.push(...unit.items);
			}
		}

		// Score each item
		for (const itemName of itemsNeeded) {
			const itemScore = this.scoreIndividualItem(itemName, boardState);
			totalScore += itemScore.score;
			matches.push({
				itemName,
				status: itemScore.status,
				score: itemScore.score,
			});
		}

		return { score: totalScore, matches };
	}

	/**
	 * Score a single item against player's inventory
	 */
	private scoreIndividualItem(
		itemName: string,
		boardState: BoardState
	): {
		score: number;
		status: 'available' | 'has_components' | 'missing';
	} {
		// Check if player has the exact item
		const playerItemCount = boardState.items[itemName] || 0;
		if (playerItemCount > 0) {
			return {
				score: this.config.itemMatch.exactMatch,
				status: 'available',
			};
		}

		// TODO: Check if player has components to build the item
		// This would require access to item composition data from the asset manager
		// For MVP, we'll skip component checking and mark everything else as missing

		return {
			score: 0, // No penalty for missing items in MVP
			status: 'missing',
		};
	}

	/**
	 * Score units compatibility
	 */
	private scoreUnits(
		composition: ScrapedComposition,
		boardState: BoardState
	): {
		score: number;
		matches: Array<{ unitName: string; status: 'owned' | 'missing' | 'upgradable'; score: number }>;
	} {
		let totalScore = 0;
		const matches: Array<{ unitName: string; status: 'owned' | 'missing' | 'upgradable'; score: number }> = [];

		// Focus on late game units for scoring (they're more important)
		const lateGameUnits = composition.units.late;

		for (const unit of lateGameUnits) {
			const unitScore = this.scoreIndividualUnit(unit, boardState);
			totalScore += unitScore.score;
			matches.push({
				unitName: unit.name,
				status: unitScore.status,
				score: unitScore.score,
			});
		}

		return { score: totalScore, matches };
	}

	/**
	 * Score a single unit against player's board
	 */
	private scoreIndividualUnit(
		unit: { name: string; stars: number },
		boardState: BoardState
	): {
		score: number;
		status: 'owned' | 'missing' | 'upgradable';
	} {
		const playerUnitStars = boardState.champions[unit.name];

		if (!playerUnitStars) {
			// Player doesn't have this unit
			return {
				score: 0, // No penalty for missing units in MVP
				status: 'missing',
			};
		}

		// Player has the unit
		let score = this.config.unitMatch.coreUnit;

		// Bonus for star level
		score += playerUnitStars * this.config.unitMatch.starBonus;

		// Determine status
		let status: 'owned' | 'missing' | 'upgradable';
		if (playerUnitStars >= unit.stars) {
			status = 'owned';
		} else {
			status = 'upgradable';
			// Small bonus for having the unit even if it needs upgrading
			score += this.config.unitMatch.flexibleUnit;
		}

		return { score, status };
	}

	/**
	 * Score augments compatibility
	 */
	private scoreAugments(
		composition: ScrapedComposition,
		boardState: BoardState
	): {
		score: number;
	} {
		let totalScore = 0;
		const playerAugments = boardState.augments.filter(aug => aug !== undefined) as string[];

		if (playerAugments.length === 0) {
			return { score: 0 };
		}

		// TODO: Implement augment scoring based on trait synergies
		// This would require augment data and trait relationships
		// For MVP, we'll assign a small positive score for having any augments
		totalScore = playerAugments.length * 0.5;

		return { score: totalScore };
	}

	/**
	 * Get base score for composition tier
	 */
	private getBaseScore(composition: ScrapedComposition): number {
		if (!composition.tier) return 0;

		const tierScores: Record<string, number> = {
			S: 10,
			A: 7,
			B: 5,
			C: 3,
			D: 1,
		};

		return tierScores[composition.tier.toUpperCase()] || 0;
	}

	/**
	 * Transform composition and scoring result to recommendation format
	 */
	private transformToRecommendation(
		composition: ScrapedComposition,
		scoringResult: ScoringResult
	): CompositionRecommendation {
		// Create unit status lookup maps
		const unitStatusMap = new Map<string, 'owned' | 'missing' | 'upgradable'>();
		for (const match of scoringResult.unitMatches) {
			unitStatusMap.set(match.unitName, match.status);
		}

		const itemStatusMap = new Map<string, 'available' | 'has_components' | 'missing'>();
		for (const match of scoringResult.itemMatches) {
			itemStatusMap.set(match.itemName, match.status);
		}

		return {
			id: composition.id,
			name: composition.name,
			score: Math.round(scoringResult.totalScore),
			tier: this.mapTier(composition.tier),
			playstyle: this.mapPlaystyle(composition.playstyle),
			units: {
				early: composition.units.early.map(unit => ({
					name: unit.name,
					stars: this.validateStars(unit.stars),
					status: unitStatusMap.get(unit.name) || 'missing',
					items: this.transformItemsWithStatus(unit.items || [], itemStatusMap),
				})),
				late: composition.units.late.map(unit => ({
					name: unit.name,
					stars: this.validateStars(unit.stars),
					status: unitStatusMap.get(unit.name) || 'missing',
					position: unit.position,
					items: this.transformItemsWithStatus(unit.items || [], itemStatusMap),
				})),
			},
			traits: composition.traits,
			guideUrl: composition.guideUrl,
		};
	}

	/**
	 * Transform items with status information
	 */
	private transformItemsWithStatus(
		items: string[],
		statusMap: Map<string, 'available' | 'has_components' | 'missing'>
	): [CompItem?, CompItem?, CompItem?] {
		const maxItems = 3;
		const transformedItems = items.slice(0, maxItems).map(itemName => ({
			name: itemName,
			status: statusMap.get(itemName) || 'missing',
		}));

		// Pad with undefined to match tuple type
		while (transformedItems.length < maxItems) {
			transformedItems.push(undefined);
		}

		return transformedItems as [CompItem?, CompItem?, CompItem?];
	}

	// Helper methods for data validation and mapping

	private mapTier(tier?: string): 'S' | 'A' | 'B' | 'C' | 'D' | undefined {
		if (!tier) return undefined;
		const normalized = tier.toUpperCase().trim();
		return (['S', 'A', 'B', 'C', 'D'] as const).includes(normalized as 'S' | 'A' | 'B' | 'C' | 'D')
			? (normalized as 'S' | 'A' | 'B' | 'C' | 'D')
			: undefined;
	}

	private mapPlaystyle(
		playstyle?: string
	): '4-cost Fast 8' | 'Reroll' | 'Loss Streak' | 'Win Streak' | 'Hyperroll' | 'Standard' | 'Flex' | undefined {
		// Use the same mapping logic as CompositionService
		if (!playstyle) return undefined;

		const validPlaystyles = [
			'4-cost Fast 8',
			'Reroll',
			'Loss Streak',
			'Win Streak',
			'Hyperroll',
			'Standard',
			'Flex',
		] as const;

		for (const valid of validPlaystyles) {
			if (valid.toLowerCase() === playstyle.toLowerCase()) {
				return valid;
			}
		}

		return 'Standard';
	}

	private validateStars(stars: number): 1 | 2 | 3 | 4 {
		if (stars >= 1 && stars <= 4) {
			return stars as 1 | 2 | 3 | 4;
		}
		return 1;
	}
}
