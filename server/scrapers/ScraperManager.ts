import { MetaTFTScraper } from './metatft/MetaTFTScraper';
import type { BaseScraper, ScrapedComposition, ScraperResult } from './BaseScraper';
import type { AssetManager } from '../../src/services/assetManager';

export interface ScraperManagerConfig {
	enabledScrapers: string[];
	scrapeOnStartup: boolean;
	retryAttempts: number;
	retryDelayMs: number;
}

export interface AggregatedResult {
	success: boolean;
	totalCompositions: number;
	compositions: ScrapedComposition[];
	sources: string[];
	errors: Array<{
		source: string;
		error: string;
	}>;
	lastUpdated: Date;
}

export class ScraperManager {
	private scrapers: Map<string, BaseScraper> = new Map();
	private lastScrapeResult: AggregatedResult | null = null;
	private isScrapingInProgress = false;
	private config: ScraperManagerConfig;

	private assetManager: AssetManager;

	constructor(assetManager: AssetManager, config: Partial<ScraperManagerConfig> = {}) {
		this.assetManager = assetManager;
		this.config = {
			enabledScrapers: ['metatft'],
			scrapeOnStartup: true,
			retryAttempts: 3,
			retryDelayMs: 1000,
			...config,
		};

		this.initializeScrapers();
	}

	/**
	 * Initialize all available scrapers
	 */
	private initializeScrapers(): void {
		// Register available scrapers
		this.scrapers.set('metatft', new MetaTFTScraper(this.assetManager));

		// TODO: Add more scrapers here as they're implemented
		// this.scrapers.set('tactics.tools', new TacticsToolsScraper(this.assetManager));
		// this.scrapers.set('tftacademy', new TFTAcademyScraper(this.assetManager));

		console.log(`[ScraperManager] Initialized ${this.scrapers.size} scrapers:`, Array.from(this.scrapers.keys()));
	}

	/**
	 * Run initial scraping on startup
	 */
	async initialize(): Promise<void> {
		if (this.config.scrapeOnStartup) {
			console.log('[ScraperManager] Running initial scrape on startup...');
			try {
				await this.scrapeAll();
				console.log(
					`[ScraperManager] Initial scrape completed. Found ${this.lastScrapeResult?.totalCompositions || 0} compositions.`
				);
			} catch (error) {
				console.error('[ScraperManager] Initial scrape failed:', error);
				// Don't throw - allow the server to start even if scraping fails
			}
		}
	}

	/**
	 * Scrape compositions from all enabled scrapers
	 */
	async scrapeAll(): Promise<AggregatedResult> {
		if (this.isScrapingInProgress) {
			throw new Error('Scraping is already in progress');
		}

		this.isScrapingInProgress = true;

		try {
			const results: ScraperResult[] = [];
			const errors: Array<{ source: string; error: string }> = [];

			// Run scrapers in parallel for better performance
			const scrapePromises = this.config.enabledScrapers.map(async scraperName => {
				const scraper = this.scrapers.get(scraperName);
				if (!scraper) {
					console.warn(`[ScraperManager] Scraper '${scraperName}' not found`);
					return null;
				}

				return this.runScraperWithRetry(scraper, scraperName);
			});

			const scraperResults = await Promise.allSettled(scrapePromises);

			// Process results
			for (const result of scraperResults) {
				if (result.status === 'fulfilled' && result.value) {
					const scraperResult = result.value;
					results.push(scraperResult);

					if (!scraperResult.success) {
						errors.push({
							source: scraperResult.source,
							error: scraperResult.error || 'Unknown error',
						});
					}
				} else if (result.status === 'rejected') {
					console.error('[ScraperManager] Scraper promise rejected:', result.reason);
					errors.push({
						source: 'unknown',
						error: result.reason instanceof Error ? result.reason.message : 'Promise rejected',
					});
				}
			}

			// Aggregate compositions from all successful scrapers
			const allCompositions: ScrapedComposition[] = [];
			const successfulSources: string[] = [];

			for (const result of results) {
				if (result.success) {
					allCompositions.push(...result.compositions);
					successfulSources.push(result.source);
				}
			}

			// Remove duplicates based on composition name and normalize IDs
			const uniqueCompositions = this.deduplicateCompositions(allCompositions);

			const aggregatedResult: AggregatedResult = {
				success: successfulSources.length > 0,
				totalCompositions: uniqueCompositions.length,
				compositions: uniqueCompositions,
				sources: successfulSources,
				errors,
				lastUpdated: new Date(),
			};

			this.lastScrapeResult = aggregatedResult;

			console.log(`[ScraperManager] Scraping completed:`, {
				success: aggregatedResult.success,
				totalCompositions: aggregatedResult.totalCompositions,
				sources: aggregatedResult.sources,
				errorCount: errors.length,
			});

			return aggregatedResult;
		} finally {
			this.isScrapingInProgress = false;
		}
	}

	/**
	 * Run a single scraper with retry logic
	 */
	private async runScraperWithRetry(scraper: BaseScraper, scraperName: string): Promise<ScraperResult> {
		let lastError: Error | null = null;

		for (let attempt = 1; attempt <= this.config.retryAttempts; attempt++) {
			try {
				console.log(
					`[ScraperManager] Running ${scraperName} scraper (attempt ${attempt}/${this.config.retryAttempts})`
				);

				const result = await scraper.scrapeCompositions();

				if (result.success) {
					console.log(
						`[ScraperManager] ${scraperName} scraper succeeded: ${result.compositions.length} compositions`
					);
					return result;
				} else {
					console.warn(`[ScraperManager] ${scraperName} scraper returned unsuccessful result:`, result.error);
					// For unsuccessful results, don't retry - return the result as-is
					return result;
				}
			} catch (error) {
				lastError = error instanceof Error ? error : new Error(String(error));
				console.error(`[ScraperManager] ${scraperName} scraper attempt ${attempt} failed:`, lastError.message);

				// Wait before retrying (except on last attempt)
				if (attempt < this.config.retryAttempts) {
					await this.delay(this.config.retryDelayMs * attempt); // Exponential backoff
				}
			}
		}

		// All attempts failed
		return {
			success: false,
			compositions: [],
			error: lastError?.message || 'All retry attempts failed',
			timestamp: new Date(),
			source: scraperName,
		};
	}

	/**
	 * Remove duplicate compositions based on name similarity
	 */
	private deduplicateCompositions(compositions: ScrapedComposition[]): ScrapedComposition[] {
		const uniqueComps = new Map<string, ScrapedComposition>();

		for (const comp of compositions) {
			// Create a normalized key for deduplication
			const key = this.normalizeCompositionName(comp.name);

			// If we haven't seen this composition, add it
			if (!uniqueComps.has(key)) {
				uniqueComps.set(key, comp);
			} else {
				// If we have seen it, keep the one with more complete data
				const existing = uniqueComps.get(key)!;
				if (this.isMoreCompleteComposition(comp, existing)) {
					uniqueComps.set(key, comp);
				}
			}
		}

		return Array.from(uniqueComps.values());
	}

	/**
	 * Normalize composition name for deduplication
	 */
	private normalizeCompositionName(name: string): string {
		return name
			.toLowerCase()
			.replace(/[^a-z0-9]/g, '') // Remove special characters
			.trim();
	}

	/**
	 * Determine if one composition has more complete data than another
	 */
	private isMoreCompleteComposition(comp1: ScrapedComposition, comp2: ScrapedComposition): boolean {
		const score1 = this.calculateCompletenessScore(comp1);
		const score2 = this.calculateCompletenessScore(comp2);
		return score1 > score2;
	}

	/**
	 * Calculate a score representing how complete a composition's data is
	 */
	private calculateCompletenessScore(comp: ScrapedComposition): number {
		let score = 0;

		// Basic info
		if (comp.tier) score += 1;
		if (comp.playstyle) score += 1;
		if (comp.guideUrl) score += 1;

		// Units
		score += comp.units.early.length;
		score += comp.units.late.length;

		// Items on units (only late game units have items)
		for (const unit of comp.units.late) {
			if (unit.items && unit.items.length > 0) score += unit.items.length;
		}

		// Traits
		score += comp.traits.length;

		return score;
	}

	/**
	 * Get the last scraping result
	 */
	getLastResult(): AggregatedResult | null {
		return this.lastScrapeResult;
	}

	/**
	 * Check if scraping is currently in progress
	 */
	isInProgress(): boolean {
		return this.isScrapingInProgress;
	}

	/**
	 * Get all available compositions
	 */
	getCompositions(): ScrapedComposition[] {
		return this.lastScrapeResult?.compositions || [];
	}

	/**
	 * Get compositions count
	 */
	getCompositionsCount(): number {
		return this.lastScrapeResult?.totalCompositions || 0;
	}

	/**
	 * Manually trigger a fresh scrape
	 */
	async refresh(): Promise<AggregatedResult> {
		console.log('[ScraperManager] Manual refresh requested');
		return this.scrapeAll();
	}

	/**
	 * Utility method for delays
	 */
	private delay(ms: number): Promise<void> {
		return new Promise(resolve => setTimeout(resolve, ms));
	}
}
