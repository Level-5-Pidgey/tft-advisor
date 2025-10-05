import type { BoardState } from '../../src/stores/boardState';
import type { CompositionRecommendation, CompItem } from '../../src/types/recommendation';
import type { ScrapedComposition } from '../scrapers/BaseScraper';
import type { TFTData, TFTChampion } from '../../src/types/tft';
import type { ContestationScoringConfig } from '../../src/types/contestation';
import { findChampionByName } from '../../src/utils/assetLookup';
import { CompositionService } from './CompositionService';

// Helper types for improved component tracking
export interface ComponentPool {
	[componentName: string]: number; // Available count of each component
}

export interface ItemBuildResult {
	itemName: string;
	canBuild: boolean;
	hasComponents: number; // 0, 1, or 2 components available
	totalComponents: number; // Total components needed (usually 2)
}

export interface SimulatedItemBuilding {
	builtItems: Array<{ itemName: string; quantity: number }>;
	partialItems: Array<{ itemName: string; hasComponents: number; totalComponents: number }>;
	remainingComponents: ComponentPool;
}

export interface ScoringConfig {
	itemMatch: {
		exactMatch: number; // Points for having the exact item
		componentMatch: number; // Points for having components to build the item
		partialComponentMatch: number; // Points for having some (but not all) components
		wrongDamageType: number; // Penalty for wrong damage type items
		missingRadiantPenalty: number; // Heavy penalty for missing radiant items
		missingArtifactPenalty: number; // Heavy penalty for missing artifact items
	};
	unitMatch: {
		primaryCarry: number; // Points for having primary carry units (with 2-3 items)
		secondaryCarry: number; // Points for having secondary carry units (with 1 item)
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
	viabilityBonuses: {
		hasCarry: number; // Minimum score bonus when you own any primary carry
		hasCarryWithItems: number; // Additional bonus when carry has matching items
		damageTypeMatch: number; // Bonus for matching damage types (AD/AP/Tank)
	};
	weights: {
		carryItems: number; // Weight for items on carry units (highest priority)
		carryUnits: number; // Weight for carry units themselves
		supportItems: number; // Weight for items on support units
		supportUnits: number; // Weight for support units
		augments: number; // Weight multiplier for augment score
		contestation: number; // Weight multiplier for contestation score
	};
}

const DEFAULT_SCORING_CONFIG: ScoringConfig = {
	itemMatch: {
		exactMatch: 2,
		componentMatch: 1.5,
		partialComponentMatch: 0.2, // Small bonus for having some components
		wrongDamageType: -1,
		missingRadiantPenalty: -5,
		missingArtifactPenalty: -5,
	},
	unitMatch: {
		primaryCarry: 12, // 6x higher than old coreUnit score
		secondaryCarry: 6, // 3x higher than old coreUnit score
		coreUnit: 2,
		flexibleUnit: 1,
		starBonus: 1.0, // Doubled for carry importance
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
	viabilityBonuses: {
		hasCarry: 15, // Big boost just for having a carry
		hasCarryWithItems: 10, // Additional boost when carry has items
		damageTypeMatch: 5, // Bonus for item type compatibility
	},
	weights: {
		carryItems: 4.0, // Carry items are most important
		carryUnits: 3.0, // Carry units are second most important
		supportItems: 1.0, // Support items matter less
		supportUnits: 0.4, // Support units matter least
		augments: 0.8, // Reduced importance vs items/carries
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
			const recommendation = this.transformToRecommendation(composition, scoringResult, boardState);
			recommendations.push(recommendation);
		}

		return recommendations;
	}

	private scoreComposition(composition: ScrapedComposition, boardState: BoardState): ScoringResult {
		const itemScore = this.scoreItemsWithCarryWeights(composition, boardState);
		const unitScore = this.scoreUnits(composition, boardState);
		const augmentScore = this.scoreAugments(composition, boardState);
		const contestationScore = this.scoreContestation(composition, boardState);

		// Calculate viability bonuses
		const viabilityScore = this.calculateViabilityBonuses(composition, boardState);

		// Apply weights to core scores
		const weightedItemScore =
			itemScore.carryItemScore * this.config.weights.carryItems +
			itemScore.supportItemScore * this.config.weights.supportItems;
		const weightedUnitScore =
			itemScore.carryUnitScore * this.config.weights.carryUnits +
			itemScore.supportUnitScore * this.config.weights.supportUnits;
		const weightedAugmentScore = augmentScore.score * this.config.weights.augments;
		const weightedContestationScore = contestationScore.score * this.config.weights.contestation;

		// Calculate base compatibility score (sum of all weighted scores)
		const compatibilityScore =
			weightedItemScore + weightedUnitScore + weightedAugmentScore + weightedContestationScore;

		// Add viability bonuses (these provide minimum scores for key pieces)
		const scoreWithViability = compatibilityScore + viabilityScore;

		// Apply tier multiplier to the compatibility score
		const tierMultiplier = this.getTierMultiplier(composition);
		const baseScore = Math.max(1, scoreWithViability) * tierMultiplier; // Minimum score of 1 before multiplier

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
	 * Calculate viability bonuses based on key pieces owned
	 */
	private calculateViabilityBonuses(composition: ScrapedComposition, boardState: BoardState): number {
		let viabilityScore = 0;

		const { primaryCarries, secondaryCarries } = this.identifyCarryUnits(composition);

		// Check if player has any carry units
		const hasAnyCarry = [...primaryCarries, ...secondaryCarries].some(
			carryName => boardState.champions[carryName] > 0
		);

		if (hasAnyCarry) {
			viabilityScore += this.config.viabilityBonuses.hasCarry;

			// Check if carry has matching items
			const hasCarryWithItems = this.checkCarryItemMatch(composition, boardState, primaryCarries);
			if (hasCarryWithItems) {
				viabilityScore += this.config.viabilityBonuses.hasCarryWithItems;
			}
		}

		// Add damage type compatibility bonus
		const damageTypeScore = this.analyzeDamageTypeCompatibility(composition, boardState);
		if (damageTypeScore > 0) {
			viabilityScore += this.config.viabilityBonuses.damageTypeMatch * damageTypeScore;
		}

		return viabilityScore;
	}

	/**
	 * Check if any carry unit has matching items
	 */
	private checkCarryItemMatch(
		composition: ScrapedComposition,
		boardState: BoardState,
		primaryCarries: string[]
	): boolean {
		for (const unit of composition.units.late) {
			if (primaryCarries.includes(unit.name) && boardState.champions[unit.name] > 0) {
				// Check if this carry has any of its recommended items
				if (unit.items) {
					const neededItems = unit.items
						.filter((item): item is CompItem => item !== undefined)
						.map(item => item.name);

					for (const itemName of neededItems) {
						const playerItemCount = boardState.items[itemName] || 0;
						const canBuild = this.canBuildItemFromComponents(itemName, boardState);

						if (playerItemCount > 0 || canBuild) {
							return true;
						}
					}
				}
			}
		}
		return false;
	}

	/**
	 * Score items compatibility with carry/support weighting and quantity handling
	 */
	private scoreItemsWithCarryWeights(
		composition: ScrapedComposition,
		boardState: BoardState
	): {
		carryItemScore: number;
		supportItemScore: number;
		carryUnitScore: number;
		supportUnitScore: number;
		matches: Array<{ itemName: string; status: 'available' | 'has_components' | 'missing'; score: number }>;
	} {
		let carryItemScore = 0;
		let supportItemScore = 0;
		let carryUnitScore = 0;
		let supportUnitScore = 0;
		const matches: Array<{ itemName: string; status: 'available' | 'has_components' | 'missing'; score: number }> =
			[];

		const { primaryCarries, secondaryCarries } = this.identifyCarryUnits(composition);

		// Collect all required items with quantities and priorities
		const requiredItems: Array<{ itemName: string; quantity: number; priority: number; isCarry: boolean }> = [];
		const itemCounts: Record<string, { quantity: number; priority: number; isCarry: boolean }> = {};

		// Process late game units
		for (const unit of composition.units.late) {
			const isCarry = primaryCarries.includes(unit.name) || secondaryCarries.includes(unit.name);
			const priority = isCarry ? (primaryCarries.includes(unit.name) ? 10 : 5) : 1;

			if (unit.items) {
				const itemNames = unit.items
					.filter((item): item is CompItem => item !== undefined)
					.map(item => item.name);

				for (const itemName of itemNames) {
					if (itemCounts[itemName]) {
						itemCounts[itemName].quantity++;
						// Use highest priority for this item
						itemCounts[itemName].priority = Math.max(itemCounts[itemName].priority, priority);
						// Mark as carry if any instance is on a carry
						itemCounts[itemName].isCarry = itemCounts[itemName].isCarry || isCarry;
					} else {
						itemCounts[itemName] = { quantity: 1, priority, isCarry };
					}
				}
			}
		}

		// Convert to required items array
		for (const [itemName, info] of Object.entries(itemCounts)) {
			requiredItems.push({
				itemName,
				quantity: info.quantity,
				priority: info.priority,
				isCarry: info.isCarry,
			});
		}

		// Simulate optimal item building
		const simulation = this.simulateOptimalItemBuilding(requiredItems, boardState);

		// Score built items
		for (const builtItem of simulation.builtItems) {
			const itemInfo = itemCounts[builtItem.itemName];
			const scorePerItem = this.getItemScore(builtItem.itemName, 'available');
			const totalScore = scorePerItem * builtItem.quantity;

			if (itemInfo.isCarry) {
				carryItemScore += totalScore;
				// Bonus for having carry items when you own the carry
				const playerHasCarryUnit = this.playerHasAnyCarryUnit(primaryCarries, secondaryCarries, boardState);
				if (playerHasCarryUnit) {
					carryItemScore += totalScore * 0.5;
				}
			} else {
				supportItemScore += totalScore;
			}

			matches.push({
				itemName: builtItem.itemName,
				status: 'available',
				score: totalScore,
			});
		}

		// Score partial items (have some components)
		for (const partialItem of simulation.partialItems) {
			const itemInfo = itemCounts[partialItem.itemName];
			const partialScore =
				this.config.itemMatch.partialComponentMatch * (partialItem.hasComponents / partialItem.totalComponents);

			if (itemInfo.isCarry) {
				carryItemScore += partialScore;
			} else {
				supportItemScore += partialScore;
			}

			matches.push({
				itemName: partialItem.itemName,
				status: 'has_components',
				score: partialScore,
			});
		}

		// Add penalties for missing items
		for (const requiredItem of requiredItems) {
			const builtQuantity =
				simulation.builtItems.find(built => built.itemName === requiredItem.itemName)?.quantity || 0;
			const hasPartial = simulation.partialItems.some(partial => partial.itemName === requiredItem.itemName);

			if (builtQuantity < requiredItem.quantity && !hasPartial) {
				const missingQuantity = requiredItem.quantity - builtQuantity;
				const penaltyScore = this.getItemScore(requiredItem.itemName, 'missing') * missingQuantity;

				if (requiredItem.isCarry) {
					carryItemScore += penaltyScore; // Note: penaltyScore is negative
				} else {
					supportItemScore += penaltyScore;
				}

				matches.push({
					itemName: requiredItem.itemName,
					status: 'missing',
					score: penaltyScore,
				});
			}
		}

		// Add unit scores
		for (const unit of composition.units.late) {
			const isCarry = primaryCarries.includes(unit.name) || secondaryCarries.includes(unit.name);
			const playerHasUnit = (boardState.champions[unit.name] || 0) > 0;

			if (playerHasUnit) {
				const starBonus = (boardState.champions[unit.name] || 1) * this.config.unitMatch.starBonus;
				if (isCarry) {
					carryUnitScore +=
						(primaryCarries.includes(unit.name)
							? this.config.unitMatch.primaryCarry
							: this.config.unitMatch.secondaryCarry) + starBonus;
				} else {
					supportUnitScore += this.config.unitMatch.coreUnit + starBonus;
				}
			}
		}

		return { carryItemScore, supportItemScore, carryUnitScore, supportUnitScore, matches };
	}

	/**
	 * Get score for a single item based on its status
	 */
	private getItemScore(itemName: string, status: 'available' | 'has_components' | 'missing'): number {
		switch (status) {
			case 'available':
				return this.config.itemMatch.exactMatch;
			case 'has_components':
				return this.config.itemMatch.componentMatch;
			case 'missing': {
				const itemType = this.isSpecialItem(itemName);
				if (itemType === 'radiant') {
					return this.config.itemMatch.missingRadiantPenalty;
				} else if (itemType === 'artifact') {
					return this.config.itemMatch.missingArtifactPenalty;
				}
				return -0.5;
			} // Small penalty for missing normal items
		}
	}

	/**
	 * Check if player has any carry unit from the composition
	 */
	private playerHasAnyCarryUnit(
		primaryCarries: string[],
		secondaryCarries: string[],
		boardState: BoardState
	): boolean {
		return [...primaryCarries, ...secondaryCarries].some(carryName => (boardState.champions[carryName] || 0) > 0);
	}

	/**
	 * Create a component pool from the player's board state
	 */
	private createComponentPool(boardState: BoardState): ComponentPool {
		const pool: ComponentPool = {};
		for (const [itemName, count] of Object.entries(boardState.items)) {
			if (count > 0) {
				// Store both ID and display name for flexible lookup
				pool[itemName] = count;

				// Also map display name if we have asset data
				if (this.assetData) {
					const item = Object.values(this.assetData.items).find(
						item => item.id === itemName || item.name === itemName
					);
					if (item && item.name && item.name !== itemName) {
						pool[item.name] = count;
					}
				}
			}
		}
		return pool;
	}

	/**
	 * Get components needed to build an item
	 */
	private getItemComponents(itemName: string): string[] {
		if (!this.assetData) {
			// console.warn(`[RecommendationEngine] No asset data available for ${itemName}`);
			return [];
		}

		const item = Object.values(this.assetData.items).find(item => item.name === itemName || item.id === itemName);
		if (!item || !item.composition || item.composition.length === 0) {
			// console.warn(`[RecommendationEngine] No composition found for item: ${itemName}`);
			return [];
		}

		const components = item.composition
			.map(componentId => {
				const component = Object.values(this.assetData!.items).find(
					comp => comp.id === componentId || comp.name === componentId
				);
				return component?.name || componentId;
			})
			.filter(name => name); // Filter out empty/undefined names

		// console.log(`[RecommendationEngine] Components for ${itemName}:`, components);
		return components;
	}

	/**
	 * Check if an item can be built from available components
	 */
	private canBuildFromPool(itemName: string, pool: ComponentPool): ItemBuildResult {
		const components = this.getItemComponents(itemName);

		if (components.length === 0) {
			return {
				itemName,
				canBuild: false,
				hasComponents: 0,
				totalComponents: 0,
			};
		}

		let availableComponents = 0;
		for (const componentName of components) {
			// Check display name first
			if (pool[componentName] > 0) {
				availableComponents++;
			} else {
				// Try to find by ID if display name doesn't work
				if (this.assetData) {
					const item = Object.values(this.assetData.items).find(item => item.name === componentName);
					if (item && item.id && pool[item.id] > 0) {
						availableComponents++;
					}
				}
			}
		}

		return {
			itemName,
			canBuild: availableComponents === components.length,
			hasComponents: availableComponents,
			totalComponents: components.length,
		};
	}

	/**
	 * Try to build an item from the component pool, consuming components
	 */
	private tryBuildItem(itemName: string, pool: ComponentPool): boolean {
		const result = this.canBuildFromPool(itemName, pool);
		if (!result.canBuild) {
			return false;
		}

		// Consume components - handle both ID and display name
		const components = this.getItemComponents(itemName);
		for (const componentName of components) {
			if (pool[componentName] > 0) {
				pool[componentName] = Math.max(0, pool[componentName] - 1);
			} else {
				// Try to find by ID if display name doesn't work
				if (this.assetData) {
					const item = Object.values(this.assetData.items).find(item => item.name === componentName);
					if (item && item.id && pool[item.id] > 0) {
						pool[item.id] = Math.max(0, pool[item.id] - 1);
					}
				}
			}
		}

		return true;
	}

	/**
	 * Simulate optimal item building from player's components
	 */
	private simulateOptimalItemBuilding(
		requiredItems: Array<{ itemName: string; quantity: number; priority: number }>,
		boardState: BoardState
	): SimulatedItemBuilding {
		const pool = this.createComponentPool(boardState);
		const builtItems: Array<{ itemName: string; quantity: number }> = [];
		const partialItems: Array<{ itemName: string; hasComponents: number; totalComponents: number }> = [];

		// Debug logs (uncomment if needed for troubleshooting)
		// console.log(`[RecommendationEngine] Starting simulation with pool:`, pool);
		// console.log(`[RecommendationEngine] Required items:`, requiredItems);

		// Sort by priority (carry items first)
		const sortedItems = [...requiredItems].sort((a, b) => b.priority - a.priority);

		// First, account for items player already has
		for (const { itemName, quantity } of sortedItems) {
			const playerHas = boardState.items[itemName] || 0;
			if (playerHas > 0) {
				builtItems.push({ itemName, quantity: Math.min(playerHas, quantity) });
				// console.log(`[RecommendationEngine] Player has ${playerHas} ${itemName}`);
			}
		}

		// Then try to build remaining items from components
		for (const { itemName, quantity } of sortedItems) {
			const alreadyBuilt = builtItems.find(built => built.itemName === itemName)?.quantity || 0;
			const remainingNeeded = quantity - alreadyBuilt;

			// console.log(`[RecommendationEngine] Trying to build ${remainingNeeded} more ${itemName}`);

			for (let i = 0; i < remainingNeeded; i++) {
				if (this.tryBuildItem(itemName, pool)) {
					const existing = builtItems.find(built => built.itemName === itemName);
					if (existing) {
						existing.quantity++;
					} else {
						builtItems.push({ itemName, quantity: 1 });
					}
					// console.log(`[RecommendationEngine] Successfully built ${itemName}, pool after:`, pool);
				} else {
					// console.log(`[RecommendationEngine] Could not build ${itemName}, missing components`);
				}
			}
		}

		// Track partial matches for items we couldn't build
		for (const { itemName, quantity } of sortedItems) {
			const builtQuantity = builtItems.find(built => built.itemName === itemName)?.quantity || 0;
			if (builtQuantity < quantity) {
				const result = this.canBuildFromPool(itemName, pool);
				if (result.hasComponents > 0) {
					partialItems.push({
						itemName,
						hasComponents: result.hasComponents,
						totalComponents: result.totalComponents,
					});
					// console.log(`[RecommendationEngine] Partial match for ${itemName}: ${result.hasComponents}/${result.totalComponents}`);
				}
			}
		}

		// console.log(`[RecommendationEngine] Final result - Built:`, builtItems, 'Partial:', partialItems);

		return {
			builtItems,
			partialItems,
			remainingComponents: pool,
		};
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

		// Identify carry roles in the composition
		const { primaryCarries, secondaryCarries } = this.identifyCarryUnits(composition);

		// Score late game units with role-based multipliers
		const lateGameUnits = composition.units.late;

		for (const unit of lateGameUnits) {
			let baseScore: number;
			let isCarry = false;

			// Determine base score based on unit role
			if (primaryCarries.includes(unit.name)) {
				baseScore = this.config.unitMatch.primaryCarry;
				isCarry = true;
			} else if (secondaryCarries.includes(unit.name)) {
				baseScore = this.config.unitMatch.secondaryCarry;
				isCarry = true;
			} else {
				baseScore = this.config.unitMatch.coreUnit;
			}

			const unitScore = this.scoreIndividualUnit(unit, boardState, baseScore, isCarry);
			totalScore += unitScore.score;
			matches.push({
				unitName: unit.name,
				status: unitScore.status,
				score: unitScore.score,
			});
		}

		// Add small bonus for early game units (all treated as support, no missing penalty)
		for (const unit of composition.units.early) {
			const unitWithStars = { ...unit, stars: 1 as const }; // Early game units default to 1 star
			const unitScore = this.scoreIndividualUnit(
				unitWithStars,
				boardState,
				this.config.unitMatch.earlyGameBonus,
				false
			);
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
		baseScore?: number,
		isCarry: boolean = false
	): {
		score: number;
		status: 'owned' | 'missing' | 'upgradable';
	} {
		const playerUnitStars = boardState.champions[unit.name];

		if (!playerUnitStars) {
			// Player doesn't have this unit
			let missingScore = 0;

			// Apply missing penalty only for core units (not carries or early game units)
			if (!isCarry && baseScore === this.config.unitMatch.coreUnit) {
				missingScore = this.config.unitMatch.missingPenalty;
			}

			return {
				score: missingScore,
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
	 * Identify carry units in a composition based on items
	 */
	private identifyCarryUnits(composition: ScrapedComposition): {
		primaryCarries: string[];
		secondaryCarries: string[];
		supportUnits: string[];
	} {
		const primaryCarries: string[] = [];
		const secondaryCarries: string[] = [];
		const supportUnits: string[] = [];

		// Analyze late game units (most important)
		for (const unit of composition.units.late) {
			const itemCount = unit.items?.filter(item => item !== undefined).length || 0;

			if (itemCount >= 2) {
				primaryCarries.push(unit.name);
			} else if (itemCount === 1) {
				secondaryCarries.push(unit.name);
			} else {
				supportUnits.push(unit.name);
			}
		}

		// Add early game units as support
		for (const unit of composition.units.early) {
			supportUnits.push(unit.name);
		}

		return { primaryCarries, secondaryCarries, supportUnits };
	}

	/**
	 * Analyze damage type compatibility between player items and composition
	 */
	private analyzeDamageTypeCompatibility(composition: ScrapedComposition, boardState: BoardState): number {
		// Simple heuristic: count AD/AP/Tank items player has
		const playerItems = Object.keys(boardState.items).filter(item => boardState.items[item] > 0);

		// Get items needed by the composition
		const compItems: string[] = [];
		for (const unit of composition.units.late) {
			if (unit.items) {
				const itemNames = unit.items
					.filter((item): item is CompItem => item !== undefined)
					.map(item => item.name);
				compItems.push(...itemNames);
			}
		}

		if (compItems.length === 0 || playerItems.length === 0) {
			return 0;
		}

		// Basic damage type classification (would be better with actual item data)
		const adKeywords = ['Blade', 'Edge', 'Sword', 'Flail', 'Red Buff'];
		const apKeywords = ['Void', 'Shojin', 'Blue Buff', 'Gauntlet', 'Rabadon', 'Seraph', 'Spark'];
		const tankKeywords = ['Vest', 'Heart', 'Vow', 'Armor', 'Plate', 'Dragon', 'Gargoyle'];

		const countItemsMatchingKeywords = (items: string[], keywords: string[]): number =>
			items.filter(item => keywords.some(keyword => item.toLowerCase().includes(keyword.toLowerCase()))).length;

		const playerAD = countItemsMatchingKeywords(playerItems, adKeywords);
		const playerAP = countItemsMatchingKeywords(playerItems, apKeywords);
		const playerTank = countItemsMatchingKeywords(playerItems, tankKeywords);

		const compAD = countItemsMatchingKeywords(compItems, adKeywords);
		const compAP = countItemsMatchingKeywords(compItems, apKeywords);
		const compTank = countItemsMatchingKeywords(compItems, tankKeywords);

		// Calculate compatibility score
		let compatibilityScore = 0;
		if (compAD > 0 && playerAD > 0) compatibilityScore += Math.min(playerAD, compAD);
		if (compAP > 0 && playerAP > 0) compatibilityScore += Math.min(playerAP, compAP);
		if (compTank > 0 && playerTank > 0) compatibilityScore += Math.min(playerTank, compTank);

		return compatibilityScore;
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
		scoringResult: ScoringResult,
		boardState?: BoardState
	): CompositionRecommendation {
		// Create unit status lookup maps
		const unitStatusMap = new Map<string, 'owned' | 'missing' | 'upgradable'>();
		for (const match of scoringResult.unitMatches) {
			unitStatusMap.set(match.unitName, match.status);
		}

		// Build item status tracking for proper quantity handling
		const itemQuantityMap = boardState 
			? this.buildItemQuantityMap(composition, boardState)
			: this.buildItemQuantityMapFromScoringResult(composition, scoringResult);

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
						itemQuantityMap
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
	 * Build item quantity map for proper status assignment using board state
	 */
	private buildItemQuantityMap(
		composition: ScrapedComposition,
		boardState: BoardState
	): Map<string, { available: number; hasComponents: number; total: number }> {
		const itemQuantityMap = new Map<string, { available: number; hasComponents: number; total: number }>();
		
		// Collect all required items with quantities
		const itemCounts: Record<string, number> = {};
		
		// Process late game units to count required items
		for (const unit of composition.units.late) {
			if (unit.items) {
				const itemNames = unit.items
					.filter((item): item is CompItem => item !== undefined)
					.map(item => item.name);
				
				for (const itemName of itemNames) {
					itemCounts[itemName] = (itemCounts[itemName] || 0) + 1;
				}
			}
		}
		
		// For each required item, determine how many we have in each status
		for (const [itemName, quantity] of Object.entries(itemCounts)) {
			const playerHas = boardState.items[itemName] || 0;
			const canBuildFromComponents = this.canBuildItemFromComponents(itemName, boardState);
			
			let available = Math.min(playerHas, quantity);
			let hasComponents = 0;
			let remaining = quantity - available;
			
			// Check if we can build additional copies from components
			if (remaining > 0 && canBuildFromComponents) {
				// For now, assume we can build 1 more from components if we have them
				// This is a simplification - ideally we'd do a full component simulation
				hasComponents = Math.min(remaining, 1);
			}
			
			itemQuantityMap.set(itemName, {
				available,
				hasComponents,
				total: quantity
			});
		}
		
		return itemQuantityMap;
	}

	/**
	 * Build item quantity map from scoring result for proper status assignment
	 */
	private buildItemQuantityMapFromScoringResult(
		composition: ScrapedComposition,
		scoringResult: ScoringResult
	): Map<string, { available: number; hasComponents: number; total: number }> {
		const itemQuantityMap = new Map<string, { available: number; hasComponents: number; total: number }>();
		
		// Collect all required items with quantities from the composition
		const itemCounts: Record<string, number> = {};
		
		// Process late game units to count required items
		for (const unit of composition.units.late) {
			if (unit.items) {
				const itemNames = unit.items
					.filter((item): item is CompItem => item !== undefined)
					.map(item => item.name);
				
				for (const itemName of itemNames) {
					itemCounts[itemName] = (itemCounts[itemName] || 0) + 1;
				}
			}
		}
		
		// For each required item, determine status counts based on scoring results
		for (const [itemName, totalNeeded] of Object.entries(itemCounts)) {
			// Find all matches for this item in scoring results
			const availableMatches = scoringResult.itemMatches.filter(
				match => match.itemName === itemName && match.status === 'available'
			);
			const componentMatches = scoringResult.itemMatches.filter(
				match => match.itemName === itemName && match.status === 'has_components'
			);
			
			// Use simulated building results if available, otherwise use simple logic
			// This is a simplified approach - the scoring already did the complex simulation
			let available = 0;
			let hasComponents = 0;
			
			// Get the available count from scoring matches - need to examine the actual boardState that was used
			// For now, try to infer from matches. This is a limitation of current approach
			if (availableMatches.length > 0) {
				// We know at least some are available, but we don't know how many from just the match
				// Let's estimate conservatively - if we have any match, assume 1 available
				available = 1;
			}
			if (componentMatches.length > 0 && totalNeeded > available) {
				hasComponents = Math.min(totalNeeded - available, 1);
			}
			
			// If we have more specific information from the scoring, we'd use it here
			// For now, this provides the basic functionality to fix the greying issue
			
			itemQuantityMap.set(itemName, {
				available,
				hasComponents,
				total: totalNeeded
			});
		}
		
		return itemQuantityMap;
	}

	/**
	 * Transform items with status information, handling quantities properly
	 */
	private transformItemsWithStatus(
		items: string[],
		itemQuantityMap: Map<string, { available: number; hasComponents: number; total: number }>
	): [CompItem?, CompItem?, CompItem?] {
		const maxItems = 3;
		const itemInstanceCount = new Map<string, number>();
		
		const transformedItems: (CompItem | undefined)[] = items.slice(0, maxItems).map(itemName => {
			// Track which instance of this item we're processing
			const currentInstance = (itemInstanceCount.get(itemName) || 0) + 1;
			itemInstanceCount.set(itemName, currentInstance);
			
			const quantities = itemQuantityMap.get(itemName);
			let status: 'available' | 'has_components' | 'missing' = 'missing';
			
			if (quantities) {
				if (currentInstance <= quantities.available) {
					// We have this copy available
					status = 'available';
				} else if (currentInstance <= quantities.available + quantities.hasComponents) {
					// We can build this copy with components
					status = 'has_components';
				} else {
					// This copy is missing
					status = 'missing';
				}
			}
			
			return {
				name: itemName,
				status,
			};
		});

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
