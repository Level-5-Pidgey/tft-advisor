import { BaseScraper, type ScraperResult, type ScrapedComposition, type BaseScrapedData } from '../BaseScraper';
import type { AssetManager } from '../../../src/services/assetManager';

export class TacticsToolsScraper extends BaseScraper {
	protected readonly sourceName = 'Tactics.Tools';
	protected readonly baseUrl = 'https://tactics.tools/api/';

	constructor(assetManager: AssetManager) {
		super(assetManager);
	}

	/**
	 * Extract set number from Tactics.Tools API data
	 */
	protected getSetNumberFromScrapedData(scrapedData: BaseScrapedData): number | null {
		// Tactics.Tools might provide set info as "Set 15", "set_15", etc.
		const setData = scrapedData?.current_set || scrapedData?.set || scrapedData?.meta?.set;
		if (setData) {
			return this.extractSetNumberFromAPI(setData);
		}
		return null;
	}

	async scrapeCompositions(): Promise<ScraperResult> {
		try {
			// Example API call
			const rawData = await this.makeAPIRequest('/compositions');

			const compositions: ScrapedComposition[] = [];
			for (const comp of rawData.compositions) {
				// Use base class method to get set number
				const setNumber = this.getTFTSetNumber(rawData);

				const compName = this.prettifyCompName(comp.champions, setNumber);

				compositions.push({
					id: comp.id,
					name: compName,
					tier: comp.tier,
					// ... other fields
				});
			}

			return {
				success: true,
				compositions,
				timestamp: new Date(),
				source: this.sourceName,
			};
		} catch (error) {
			return this.handleError(error, 'scrapeCompositions');
		}
	}

	/**
	 * Create comp name from Tactics.Tools data format
	 */
	private prettifyCompName(champions: Array<{ name: string }>, setNumber?: number | null): string {
		if (!setNumber) {
			// Fallback without set-specific prefix removal
			return champions.map(c => c.name).join(' ');
		}

		// Remove TFT prefix and create name
		const prefix = `TFT${setNumber}_`;
		return champions
			.map(c => c.name.replace(prefix, ''))
			.slice(0, 2) // Take top 2 champions
			.join(' ');
	}
}
