import type { CompositionRecommendation } from '../../src/types/recommendation';

export interface ScrapedItem {
	name: string;
	status: 'missing';
}

export type ScrapedItemsTuple = [ScrapedItem?, ScrapedItem?, ScrapedItem?];

export interface ScrapedComposition {
	id: string;
	name: string;
	tier?: string;
	playstyle?: string;
	units: {
		early: Array<{
			name: string;
			stars: number;
			items?: string[];
		}>;
		late: Array<{
			name: string;
			stars: number;
			items?: string[];
			position?: { x: number; y: number };
		}>;
	};
	traits: Array<{
		name: string;
		level: number;
	}>;
	guideUrl?: string;
}

export interface ScraperResult {
	success: boolean;
	compositions: ScrapedComposition[];
	error?: string;
	timestamp: Date;
	source: string;
}

export abstract class BaseScraper {
	protected abstract readonly sourceName: string;
	protected abstract readonly baseUrl: string;

	/**
	 * Main method to scrape compositions from the data source
	 * Should be implemented by each specific scraper
	 */
	abstract scrapeCompositions(): Promise<ScraperResult>;

	/**
	 * Transform scraped data to our internal CompositionRecommendation format
	 * Common logic that can be shared across scrapers
	 */
	protected transformToCompositionRecommendation(
		scraped: ScrapedComposition,
		score: number = 0
	): CompositionRecommendation {
		return {
			id: scraped.id,
			name: scraped.name,
			score,
			tier: this.mapTier(scraped.tier),
			playstyle: this.mapPlaystyle(scraped.playstyle),
			units: {
				early: scraped.units.early.map(unit => ({
					name: unit.name,
					stars: this.validateStars(unit.stars),
					status: 'missing' as const, // Default status, will be updated by scoring engine
					items: this.transformItems(unit.items || []),
				})),
				late: scraped.units.late.map(unit => ({
					name: unit.name,
					stars: this.validateStars(unit.stars),
					status: 'missing' as const, // Default status, will be updated by scoring engine
					position: unit.position,
					items: this.transformItems(unit.items || []),
				})),
			},
			traits: scraped.traits,
			guideUrl: scraped.guideUrl,
		};
	}

	/**
	 * Map tier strings from different sources to our standard format
	 */
	private mapTier(tier?: string): 'S' | 'A' | 'B' | 'C' | 'D' | undefined {
		if (!tier) return undefined;

		const normalized = tier.toUpperCase().trim();
		if (['S', 'A', 'B', 'C', 'D'].includes(normalized)) {
			return normalized as 'S' | 'A' | 'B' | 'C' | 'D';
		}

		// Handle numeric tiers (1 = S, 2 = A, etc.)
		const numericMap: Record<string, 'S' | 'A' | 'B' | 'C' | 'D'> = {
			'1': 'S',
			'2': 'A',
			'3': 'B',
			'4': 'C',
			'5': 'D',
		};

		return numericMap[normalized];
	}

	/**
	 * Map playstyle strings from different sources to our standard format
	 */
	private mapPlaystyle(
		playstyle?: string
	): '4-cost Fast 8' | 'Reroll' | 'Loss Streak' | 'Win Streak' | 'Hyperroll' | 'Standard' | 'Flex' | undefined {
		if (!playstyle) return undefined;

		const normalized = playstyle.toLowerCase().trim();

		// Direct mappings
		const mappings: Record<string, string> = {
			'4-cost fast 8': '4-cost Fast 8',
			'fast 8': '4-cost Fast 8',
			reroll: 'Reroll',
			'loss streak': 'Loss Streak',
			'lose streak': 'Loss Streak',
			'win streak': 'Win Streak',
			hyperroll: 'Hyperroll',
			'hyper roll': 'Hyperroll',
			standard: 'Standard',
			flex: 'Flex',
			flexible: 'Flex',
		};

		return mappings[normalized] || 'Standard';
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
	 * Common error handling for scrapers
	 */
	protected handleError(error: unknown, context: string): ScraperResult {
		const errorMessage = error instanceof Error ? error.message : 'Unknown error';
		console.error(`[${this.sourceName}] Error in ${context}:`, errorMessage);

		return {
			success: false,
			compositions: [],
			error: `${context}: ${errorMessage}`,
			timestamp: new Date(),
			source: this.sourceName,
		};
	}

	/**
	 * Validate scraped composition data
	 */
	protected validateComposition(composition: unknown): composition is ScrapedComposition {
		return (
			composition &&
			typeof composition.id === 'string' &&
			typeof composition.name === 'string' &&
			composition.units &&
			Array.isArray(composition.units.early) &&
			Array.isArray(composition.units.late) &&
			Array.isArray(composition.traits)
		);
	}
}
