import type { CompositionRecommendation, CompItem } from '../../src/types/recommendation';
import type { AssetManager } from '../../src/services/assetManager';
import { detectTFTSetNumber } from '../../src/services/assetManager/assetParser';

// Base interface for scraped data - can be extended by specific scrapers
export interface BaseScrapedData {
	tft_set?: string;
	set?: string;
	current_set?: string;
	meta?: {
		set?: string;
	};
	[key: string]: unknown;
}

export type ScrapedItemsTuple = [CompItem?, CompItem?, CompItem?];

export type Traits = Array<{
	name: string;
	level: number;
}>;

export interface ScrapedUnit {
	name: string;
}

export interface EndgameScrapedUnit extends ScrapedUnit {
	items?: ScrapedItemsTuple;
	stars: number;
	position?: { x: number; y: number };
}

export interface ScrapedComposition {
	id: string;
	name: string;
	tier?: string;
	playstyle?: string;
	units: {
		early: ScrapedUnit[];
		late: EndgameScrapedUnit[];
	};
	traits: Traits;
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

	protected assetManager: AssetManager;

	constructor(assetManager: AssetManager) {
		this.assetManager = assetManager;
	}

	/**
	 * Main method to scrape compositions from the data source
	 * Should be implemented by each specific scraper
	 */
	abstract scrapeCompositions(): Promise<ScraperResult>;

	/**
	 * Extract TFT set number from various API formats
	 * Handles different naming conventions across scraper APIs
	 */
	protected extractSetNumberFromAPI(apiSetData: string): number | null {
		if (!apiSetData) return null;

		// Common patterns across different APIs
		const patterns = [
			/TFTSet(\d+)/i, // MetaTFT: "TFTSet15"
			/set[\s_-]?(\d+)/i, // Tactics.Tools: "Set 15", "set_15", "set-15"
			/s(\d+)/i, // Short format: "S15"
			/(\d+)/, // Just digits: "15"
		];

		for (const pattern of patterns) {
			const match = apiSetData.match(pattern);
			if (match) {
				const setNumber = parseInt(match[1] || match[0], 10);

				// Validate reasonable set number
				if (setNumber >= 1 && setNumber <= 50) {
					console.info(`[${this.sourceName}] Extracted set number ${setNumber} from API data: ${apiSetData}`);
					return setNumber;
				}
			}
		}

		console.warn(`[${this.sourceName}] Could not parse set number from API data: ${apiSetData}`);
		return null;
	}

	/**
	 * Extract set number from scraper-specific data format
	 * Should be implemented by each scraper based on their API response format
	 * @param scrapedData - The raw data from the scraper's API
	 * @returns Set number or null if cannot be parsed
	 */
	protected abstract getSetNumberFromScrapedData(scrapedData: BaseScrapedData): number | null;

	/**
	 * Get TFT set number with fallback chain:
	 * 1. AssetManager version (most reliable)
	 * 2. Scraper-specific data extraction
	 * 3. Return null if all methods fail
	 */
	protected getTFTSetNumber(scrapedData?: BaseScrapedData): number | null {
		// Try AssetManager first (most reliable)
		const version = this.assetManager.getCurrentVersion();
		if (version) {
			return detectTFTSetNumber(version);
		}

		// Fallback to scraper-specific extraction
		if (scrapedData) {
			const setNumber = this.getSetNumberFromScrapedData(scrapedData);
			if (setNumber) {
				console.info(`[${this.sourceName}] Using set number ${setNumber} from scraper data`);
				return setNumber;
			}
		}

		console.warn(`[${this.sourceName}] Could not determine set number from any source`);
		return null;
	}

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
					stars: 1,
					items: [undefined, undefined, undefined], // Items are not relevant on early units
					status: 'missing' as const, // Default status, will be updated by scoring engine
				})),
				late: scraped.units.late.map(unit => ({
					name: unit.name,
					stars: this.validateStars(unit.stars),
					status: 'missing' as const, // Default status, will be updated by scoring engine
					position: unit.position,
					items: this.transformItemsToCompItem(unit.items || [undefined, undefined, undefined]),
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

		// Direct mappings with strict typing
		const mappings = {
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
		} as const;

		return mappings[normalized as keyof typeof mappings] || 'Standard';
	}

	/**
	 * Validate and normalize star levels
	 */
	protected validateStars(stars: number): 1 | 2 | 3 | 4 {
		if (stars >= 1 && stars <= 4) {
			return stars as 1 | 2 | 3 | 4;
		}
		return 1; // Default to 1 star if invalid
	}

	/**
	 * Pass through items as they're already in the correct CompItem format
	 */
	private transformItemsToCompItem(items: ScrapedItemsTuple): [CompItem?, CompItem?, CompItem?] {
		return items;
	}

	/**
	 * Make HTTP request with JSON parsing that returns undefined on parse failure
	 */
	protected async makeAPIRequest<T = unknown>(
		endpoint: string,
		options?: {
			method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
			body?: string;
			timeout?: number;
		}
	): Promise<T | undefined> {
		const url = `${this.baseUrl}${endpoint}`;
		const { method = 'GET', body, timeout = 10000 } = options || {};

		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), timeout);

		try {
			const response = await fetch(url, {
				method,
				headers: {
					'User-Agent': 'TFT-Advisor/1.0',
					Accept: 'application/json',
					'Content-Type': 'application/json',
				},
				body,
				signal: controller.signal,
			});

			clearTimeout(timeoutId);

			if (!response.ok) {
				throw new Error(`HTTP ${response.status}: ${response.statusText}`);
			}

			try {
				const data = await response.json();
				return data as T;
			} catch (parseError) {
				// JSON parsing failed but request was successful - return undefined
				console.warn(`[${this.sourceName}] Failed to parse JSON response from ${url}:`, parseError);
				return undefined;
			}
		} catch (error) {
			clearTimeout(timeoutId);

			if (error instanceof Error) {
				if (error.name === 'AbortError') {
					throw new Error(`Request timeout after ${timeout}ms`);
				}
				throw error;
			}

			throw new Error('Unknown error occurred during API request');
		}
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
}
