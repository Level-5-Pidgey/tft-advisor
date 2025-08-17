import { ScraperManager, type AggregatedResult } from '../scrapers/ScraperManager';
import type { ScrapedComposition, ScrapedItemsTuple } from '../scrapers/BaseScraper';
import type { CompositionRecommendation } from '../../src/types/recommendation';
import type { AssetManager } from '../../src/services/assetManager';

export interface CompositionStats {
	totalCompositions: number;
	sourceBreakdown: Record<string, number>;
	lastUpdated: Date | null;
	tierBreakdown: Record<string, number>;
	playstyleBreakdown: Record<string, number>;
}

export class CompositionService {
	private scraperManager: ScraperManager;
	private isInitialized = false;

	private assetManager: AssetManager;

	constructor(assetManager: AssetManager) {
		this.assetManager = assetManager;
		this.scraperManager = new ScraperManager(assetManager, {
			enabledScrapers: ['metatft'],
			scrapeOnStartup: true,
			retryAttempts: 3,
			retryDelayMs: 1000,
		});
	}

	/**
	 * Initialize the composition service
	 * This will run scrapers on startup to populate initial data
	 */
	async initialize(): Promise<void> {
		if (this.isInitialized) {
			return;
		}

		console.log('[CompositionService] Initializing...');

		try {
			await this.scraperManager.initialize();
			this.isInitialized = true;
			console.log('[CompositionService] Initialization completed');
		} catch (error) {
			console.error('[CompositionService] Initialization failed:', error);
			// Mark as initialized anyway to prevent blocking the server
			// The service will work with empty data until manual refresh
			this.isInitialized = true;
			throw error;
		}
	}

	/**
	 * Get all available compositions
	 */
	getAllCompositions(): ScrapedComposition[] {
		return this.scraperManager.getCompositions();
	}

	/**
	 * Get compositions filtered by tier
	 */
	getCompositionsByTier(tier: string): ScrapedComposition[] {
		return this.getAllCompositions().filter(comp => comp.tier?.toLowerCase() === tier.toLowerCase());
	}

	/**
	 * Get compositions filtered by playstyle
	 */
	getCompositionsByPlaystyle(playstyle: string): ScrapedComposition[] {
		return this.getAllCompositions().filter(comp =>
			comp.playstyle?.toLowerCase().includes(playstyle.toLowerCase())
		);
	}

	/**
	 * Search compositions by name
	 */
	searchCompositions(query: string): ScrapedComposition[] {
		const lowerQuery = query.toLowerCase();
		return this.getAllCompositions().filter(
			comp =>
				comp.name.toLowerCase().includes(lowerQuery) ||
				comp.traits.some(trait => trait.name.toLowerCase().includes(lowerQuery))
		);
	}

	/**
	 * Get a specific composition by ID
	 */
	getCompositionById(id: string): ScrapedComposition | null {
		return this.getAllCompositions().find(comp => comp.id === id) || null;
	}

	/**
	 * Transform scraped compositions to recommendation format with scoring
	 * This method will be used by the RecommendationEngine
	 */
	transformToRecommendations(
		compositions: ScrapedComposition[],
		scores: Map<string, number>
	): CompositionRecommendation[] {
		return compositions.map(comp => {
			const score = scores.get(comp.id) || 0;

			return {
				id: comp.id,
				name: comp.name,
				score,
				tier: this.mapTier(comp.tier),
				playstyle: this.mapPlaystyle(comp.playstyle),
				units: {
					early: comp.units.early.map(unit => ({
						name: unit.name,
						stars: 1, // Early game units are always 1 star
						status: 'missing' as const, // Will be updated by recommendation engine
						items: [undefined, undefined, undefined], // Early game units don't have items
					})),
					late: comp.units.late.map(unit => ({
						name: unit.name,
						stars: this.validateStars(unit.stars),
						status: 'missing' as const, // Will be updated by recommendation engine
						position: unit.position,
						items: unit.items || [undefined, undefined, undefined], // Already in ScrapedItemsTuple format
					})),
				},
				traits: comp.traits,
				guideUrl: comp.guideUrl,
			};
		});
	}

	/**
	 * Get statistics about available compositions
	 */
	getCompositionStats(): CompositionStats {
		const compositions = this.getAllCompositions();
		const lastResult = this.scraperManager.getLastResult();

		// Count by source (based on ID prefixes or other indicators)
		const sourceBreakdown: Record<string, number> = {};
		const tierBreakdown: Record<string, number> = {};
		const playstyleBreakdown: Record<string, number> = {};

		for (const comp of compositions) {
			// Count by source (extract from ID or use a different method)
			const source = this.extractSourceFromId(comp.id);
			sourceBreakdown[source] = (sourceBreakdown[source] || 0) + 1;

			// Count by tier
			if (comp.tier) {
				const tier = comp.tier.toUpperCase();
				tierBreakdown[tier] = (tierBreakdown[tier] || 0) + 1;
			}

			// Count by playstyle
			if (comp.playstyle) {
				playstyleBreakdown[comp.playstyle] = (playstyleBreakdown[comp.playstyle] || 0) + 1;
			}
		}

		return {
			totalCompositions: compositions.length,
			sourceBreakdown,
			lastUpdated: lastResult?.lastUpdated || null,
			tierBreakdown,
			playstyleBreakdown,
		};
	}

	/**
	 * Manually refresh composition data
	 */
	async refreshCompositions(): Promise<AggregatedResult> {
		console.log('[CompositionService] Manual refresh requested');
		return this.scraperManager.refresh();
	}

	/**
	 * Check if composition data is being updated
	 */
	isUpdating(): boolean {
		return this.scraperManager.isInProgress();
	}

	/**
	 * Get the last scraping result with metadata
	 */
	getLastScrapeResult(): AggregatedResult | null {
		return this.scraperManager.getLastResult();
	}

	/**
	 * Check if the service is ready to serve data
	 */
	isReady(): boolean {
		return this.isInitialized;
	}

	// Helper methods for data transformation and validation

	/**
	 * Map tier strings to our standard format
	 */
	private mapTier(tier?: string): 'S' | 'A' | 'B' | 'C' | 'D' | undefined {
		if (!tier) return undefined;

		const normalized = tier.toUpperCase().trim();
		if (['S', 'A', 'B', 'C', 'D'].includes(normalized)) {
			return normalized as 'S' | 'A' | 'B' | 'C' | 'D';
		}

		return undefined;
	}

	/**
	 * Map playstyle strings to our standard format
	 */
	private mapPlaystyle(
		playstyle?: string
	): '4-cost Fast 8' | 'Reroll' | 'Loss Streak' | 'Win Streak' | 'Hyperroll' | 'Standard' | 'Flex' | undefined {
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

		// Try exact match first
		if (validPlaystyles.includes(playstyle as (typeof validPlaystyles)[number])) {
			return playstyle as (typeof validPlaystyles)[number];
		}

		// Try case-insensitive match
		const lowerPlaystyle = playstyle.toLowerCase();
		for (const valid of validPlaystyles) {
			if (valid.toLowerCase() === lowerPlaystyle) {
				return valid;
			}
		}

		return 'Standard';
	}

	/**
	 * Validate and normalize star levels
	 */
	private validateStars(stars: number): 1 | 2 | 3 | 4 {
		if (stars >= 1 && stars <= 4) {
			return stars as 1 | 2 | 3 | 4;
		}
		return 1; // Default to 1 star if invalid
	}

	/**
	 * Transform item arrays to our tuple format with CompItem structure
	 */
	private transformItems(items: string[]): ScrapedItemsTuple {
		const maxItems = 3;
		const transformedItems = items.slice(0, maxItems).map(itemName => ({
			name: itemName,
			status: 'missing' as const, // Default status, will be updated by scoring engine
		}));

		// Pad with undefined to match tuple type
		while (transformedItems.length < maxItems) {
			transformedItems.push(undefined);
		}

		return transformedItems as ScrapedItemsTuple;
	}

	/**
	 * Extract source name from composition ID
	 */
	private extractSourceFromId(id: string): string {
		if (id.startsWith('metatft_')) return 'MetaTFT';
		if (id.startsWith('tactics_')) return 'Tactics.tools';
		if (id.startsWith('academy_')) return 'TFT Academy';

		// Default fallback
		return 'Unknown';
	}
}
