import type { BoardState } from '../../src/stores/boardState';
import type { CompositionRecommendation, CompItem } from '../../src/types/recommendation';
import type { ScrapedComposition } from '../scrapers/BaseScraper';
import type { TFTData, TFTChampion } from '../../src/types/tft';
import type { ContestationScoringConfig } from '../../src/types/contestation';
import { findChampionByName } from '../../src/utils/assetLookup';
import { CompositionService } from './CompositionService';

export interface ScoringConfig {
	itemMatch: {
		exactMatch: number; // Points for having the exact item
		componentMatch: number; // Points for having components to build the item
		wrongDamageType: number; // Penalty for wrong damage type items
		missingRadiantPenalty: number; // Heavy penalty for missing radiant items
		missingArtifactPenalty: number; // Heavy penalty for missing artifact items
	};
	unitMatch: {
		coreUnit: number; // Points for having core units
		flexibleUnit: number; // Points for having flexible units
		starBonus: number; // Additional points per star level
		missingPenalty: number; // Penalty for missing core units
		earlyGameBonus: number; // Small bonus for having early game units
	};
	augmentMatch: {
		directMatch: number; // Points for augment directly supporting comp
		traitSynergy: number; // Points for augment synergizing with traits
		antiSynergy: number; // Penalty for conflicting augments
	};
	contestation: ContestationScoringConfig; // Penalties for contested units
	tierMultipliers: {
		S: number; // Multiplier for S-tier compositions
		A: number; // Multiplier for A-tier compositions
		B: number; // Multiplier for B-tier compositions
		C: number; // Multiplier for C-tier compositions
		D: number; // Multiplier for D-tier compositions
	};
	weights: {
		items: number; // Weight multiplier for item score
		units: number; // Weight multiplier for unit score
		augments: number; // Weight multiplier for augment score
		contestation: number; // Weight multiplier for contestation score
	};
}

const DEFAULT_SCORING_CONFIG: ScoringConfig = {
	itemMatch: {
		exactMatch: 2,
		componentMatch: 1.5,
		wrongDamageType: -1,
		missingRadiantPenalty: -5,
		missingArtifactPenalty: -5,
	},
	unitMatch: {
		coreUnit: 2,
		flexibleUnit: 1,
		starBonus: 0.5,
		missingPenalty: -1,
		earlyGameBonus: 0.3,
	},
	augmentMatch: {
		directMatch: 3,
		traitSynergy: 1,
		antiSynergy: -2,
	},
	contestation: {
		basePenalties: {
			contestedPenalty: -15, // Strong penalty for contested units
		},
		importanceMultipliers: {
			carry: 2.0, // Carry units get 2x penalty
			highCost: 1.5, // High cost units get 1.5x penalty
			support: 0.8, // Support units get 0.8x penalty
		},
	},
	tierMultipliers: {
		S: 2.5, // S-tier gets 150% bonus (2.5x total score)
		A: 2.0, // A-tier gets 100% bonus (2.0x total score)
		B: 1.5, // B-tier gets 50% bonus (1.5x total score)
		C: 1.1, // C-tier gets 10% bonus (1.1x total score)
		D: 0.8, // D-tier gets 20% penalty (0.8x total score)
	},
	weights: {
		items: 1.5,
		units: 1.0,
		augments: 1.2,
		contestation: 1.0,
	},
};

export interface ScoringResult {
	totalScore: number;
	breakdown: {
		itemScore: number;
		unitScore: number;
		augmentScore: number;
		contestationScore: number;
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
		contestationLevel?: string;
		contestationPenalty?: number;
	}>;
}

export class RecommendationEngine {
	private compositionService: CompositionService;
	private config: ScoringConfig;
	private assetData: TFTData | null;

	constructor(
		compositionService: CompositionService,
		assetData: TFTData | null = null,
		config: Partial<ScoringConfig> = {}
	) {
		this.compositionService = compositionService;
		this.assetData = assetData;
		this.config = { ...DEFAULT_SCORING_CONFIG, ...config };
	}

	async getRecommendations(
		boardState: BoardState,
		maxResults: number = 5,
		minScore: number = 0
	): Promise<CompositionRecommendation[]> {
		const compositions = this.compositionService.getAllCompositions();

		if (compositions.length === 0) {
			console.warn('[RecommendationEngine] No compositions available');
			return [];
		}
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

		scoredCompositions.sort((a, b) => b.scoringResult.totalScore - a.scoringResult.totalScore);

		const topCompositions = scoredCompositions.slice(0, maxResults);
		const recommendations: CompositionRecommendation[] = [];

		for (const { composition, scoringResult } of topCompositions) {
			const recommendation = this.transformToRecommendation(composition, scoringResult);
			recommendations.push(recommendation);
		}

		return recommendations;
	}

	private scoreComposition(composition: ScrapedComposition, boardState: BoardState): ScoringResult {
		const itemScore = this.scoreItems(composition, boardState);
		const unitScore = this.scoreUnits(composition, boardState);
		const augmentScore = this.scoreAugments(composition, boardState);
		const contestationScore = this.scoreContestation(composition, boardState);

		// Apply weights
		const weightedItemScore = itemScore.score * this.config.weights.items;
		const weightedUnitScore = unitScore.score * this.config.weights.units;
		const weightedAugmentScore = augmentScore.score * this.config.weights.augments;
		const weightedContestationScore = contestationScore.score * this.config.weights.contestation;

		// Calculate base compatibility score (sum of all weighted scores)
		const compatibilityScore =
			weightedItemScore + weightedUnitScore + weightedAugmentScore + weightedContestationScore;

		// Apply tier multiplier to the compatibility score
		const tierMultiplier = this.getTierMultiplier(composition);
		const baseScore = Math.max(1, compatibilityScore) * tierMultiplier; // Minimum score of 1 before multiplier

		const totalScore = Math.max(0, baseScore);

		return {
			totalScore,
			breakdown: {
				itemScore: weightedItemScore,
				unitScore: weightedUnitScore,
				augmentScore: weightedAugmentScore,
				contestationScore: weightedContestationScore,
				baseScore: totalScore, // Now represents final score after tier multiplier
			},
			itemMatches: itemScore.matches,
			unitMatches: unitScore.matches.map(match => ({
				...match,
				contestationLevel: boardState.contestedUnits?.[match.unitName],
				contestationPenalty: contestationScore.unitPenalties[match.unitName] || 0,
			})),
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
		const allUnits = [...composition.units.late];
		const itemsNeeded: string[] = [];

		for (const unit of allUnits) {
			if (unit.items) {
				// Extract item names from CompItem objects, filtering out undefined items
				const itemNames = unit.items
					.filter((item): item is CompItem => item !== undefined)
					.map(item => item.name);
				itemsNeeded.push(...itemNames);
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
	 * Check if player has enough components to build a specific item
	 */
	private canBuildItemFromComponents(itemName: string, boardState: BoardState): boolean {
		if (!this.assetData) {
			return false;
		}

		// Find the item in asset data by name
		const item = Object.values(this.assetData.items).find(item => item.name === itemName || item.id === itemName);

		if (!item || !item.composition || item.composition.length === 0) {
			return false;
		}

		// Check if player has all required components
		for (const componentId of item.composition) {
			// Find component by ID or name
			const component = Object.values(this.assetData.items).find(
				comp => comp.id === componentId || comp.name === componentId
			);

			if (!component) {
				continue; // Skip unknown components
			}

			const playerComponentCount = boardState.items[component.name] || 0;
			if (playerComponentCount === 0) {
				return false; // Missing required component
			}
		}

		return true; // Player has all required components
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

		// Check item type for special handling
		const itemType = this.isSpecialItem(itemName);

		// Radiant, Artifact, and Ornn items cannot be built from components
		if (itemType === 'radiant' || itemType === 'artifact') {
			// Apply heavy penalty for missing special items
			const penalty =
				itemType === 'radiant'
					? this.config.itemMatch.missingRadiantPenalty
					: this.config.itemMatch.missingArtifactPenalty; // Use artifact penalty for both artifact and ornn items

			return {
				score: penalty,
				status: 'missing',
			};
		}

		// For normal items, check if player has components to build it
		if (this.canBuildItemFromComponents(itemName, boardState)) {
			return {
				score: this.config.itemMatch.componentMatch,
				status: 'has_components',
			};
		}

		return {
			score: -0.5, // Small penalty for missing normal items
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
		const earlyGameUnits = composition.units.early;

		for (const unit of lateGameUnits) {
			const unitScore = this.scoreIndividualUnit(unit, boardState);
			totalScore += unitScore.score;
			matches.push({
				unitName: unit.name,
				status: unitScore.status,
				score: unitScore.score,
			});
		}

		// Add small bonus for early game units
		for (const unit of earlyGameUnits) {
			const unitWithStars = { ...unit, stars: 1 as const }; // Early game units default to 1 star
			const unitScore = this.scoreIndividualUnit(unitWithStars, boardState, this.config.unitMatch.earlyGameBonus);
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
		boardState: BoardState,
		baseScore?: number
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

		// Player has the unit - use provided base score or default coreUnit score
		let score = baseScore !== undefined ? baseScore : this.config.unitMatch.coreUnit;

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
		_composition: ScrapedComposition,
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
	 * Score contestation penalties for composition units
	 */
	private scoreContestation(
		composition: ScrapedComposition,
		boardState: BoardState
	): {
		score: number;
		unitPenalties: Record<string, number>;
	} {
		let totalScore = 0;
		const unitPenalties: Record<string, number> = {};

		// Focus on late game units for contestation penalties (they're more important)
		const lateGameUnits = composition.units.late;

		for (const unit of lateGameUnits) {
			const contestationLevel = boardState.contestedUnits?.[unit.name];

			if (contestationLevel === 'contested') {
				// Get base penalty for contested units
				const basePenalty = this.config.contestation.basePenalties.contestedPenalty;

				// Classify unit importance and get appropriate multiplier
				const importance = this.classifyUnitImportance(unit);
				// Map importance to config key
				const importanceKey = importance === 'high-cost' ? 'highCost' : importance;
				const importanceMultiplier =
					this.config.contestation.importanceMultipliers[
						importanceKey as keyof typeof this.config.contestation.importanceMultipliers
					];

				// Calculate final penalty
				const penalty = basePenalty * importanceMultiplier;

				totalScore += penalty;
				unitPenalties[unit.name] = penalty;
			}
		}

		return { score: totalScore, unitPenalties };
	}

	/**
	 * Find champion data efficiently using O(1) lookup
	 */
	private findChampionInAssets(championName: string): TFTChampion | null {
		// Use efficient O(1) lookup instead of O(n) search
		return findChampionByName(championName);
	}

	/**
	 * Classify unit importance for contestation scoring
	 */
	private classifyUnitImportance(unit: {
		name: string;
		stars: number;
		items?: unknown[]; // Accept unknown items structure
	}): 'carry' | 'high-cost' | 'support' {
		// Get unit cost from asset data if available
		let unitCost = 1; // Default to lowest cost
		const championData = this.findChampionInAssets(unit.name);
		if (championData) {
			unitCost = championData.cost;
		}

		// Check if unit is a carry (has items or is 3-star)
		const hasItems =
			unit.items && Array.isArray(unit.items) && unit.items.some(item => item !== null && item !== undefined);
		const isThreeStar = unit.stars >= 3;

		if (hasItems || isThreeStar) {
			return 'carry';
		}

		// Check if unit is high cost (4-5 cost)
		if (unitCost >= 4) {
			return 'high-cost';
		}

		// Otherwise, it's a support unit
		return 'support';
	}

	/**
	 * Get tier multiplier for composition tier
	 */
	private getTierMultiplier(composition: ScrapedComposition): number {
		if (!composition.tier) return 1.0; // No tier info = neutral multiplier

		const tier = composition.tier.toUpperCase() as keyof typeof this.config.tierMultipliers;
		return this.config.tierMultipliers[tier] || 1.0;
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

		// Filter out units that don't have valid images
		const filteredEarlyUnits = composition.units.early.filter(unit => this.hasValidImage(unit.name));
		const filteredLateUnits = composition.units.late.filter(unit => this.hasValidImage(unit.name));

		return {
			id: composition.id,
			name: composition.name,
			score: Math.round(scoringResult.totalScore),
			tier: this.mapTier(composition.tier),
			playstyle: this.mapPlaystyle(composition.playstyle),
			units: {
				early: filteredEarlyUnits.map(unit => ({
					name: unit.name,
					stars: 1,
					status: unitStatusMap.get(unit.name) || 'missing',
					items: [],
				})),
				late: filteredLateUnits.map(unit => ({
					name: unit.name,
					stars: this.validateStars(unit.stars),
					status: unitStatusMap.get(unit.name) || 'missing',
					position: unit.position,
					items: this.transformItemsWithStatus(
						unit.items
							? unit.items.filter((item): item is CompItem => item !== undefined).map(item => item.name)
							: [],
						itemStatusMap
					),
				})),
			},
			traits: composition.traits,
			guideUrl: composition.guideUrl,
		};
	}

	/**
	 * Check if a unit has a valid image in the asset data
	 */
	/**
	 * Check if a unit has a valid image in the asset data
	 */
	private hasValidImage(unitName: string): boolean {
		if (!this.assetData) {
			// If no asset data available, allow all units (fallback behavior)
			return true;
		}

		// Look for champion by name in the asset data
		const champion = Object.values(this.assetData.champions).find(
			champ => champ.name === unitName || champ.id === unitName
		);

		return champion?.image?.full !== undefined;
	}

	/**
	 * Transform items with status information
	 */
	private transformItemsWithStatus(
		items: string[],
		statusMap: Map<string, 'available' | 'has_components' | 'missing'>
	): [CompItem?, CompItem?, CompItem?] {
		const maxItems = 3;
		const transformedItems: (CompItem | undefined)[] = items.slice(0, maxItems).map(itemName => ({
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

	/**
	 * Identify if an item is a special type (radiant, artifact, ornn)
	 */
	private isSpecialItem(itemName: string): 'radiant' | 'artifact' | 'normal' {
		// Check if item is radiant (contains "Radiant" in name)
		if (itemName.includes('Radiant')) {
			return 'radiant';
		}

		// Check if item is artifact using name patterns and asset data
		if (itemName.includes('Artifact') || itemName.includes('Ornn')) {
			return 'artifact';
		}

		return 'normal';
	}
}
