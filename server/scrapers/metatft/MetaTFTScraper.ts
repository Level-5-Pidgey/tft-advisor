import { BaseScraper } from '../BaseScraper';
import type {
	ScraperResult,
	ScrapedComposition,
	ScrapedItemsTuple,
	BaseScrapedData,
	ScrapedUnit,
	EndgameScrapedUnit,
	Traits,
} from '../BaseScraper';
import type { ClusterDetails, MetaTftCompsData, MetaTftCompName } from './compData';
import type { AssetManager } from '../../../src/services/assetManager';
import type { MetaTftCompDetails, EarlyOption, EarlyOptionsDictionary, MetaTftPositioning } from './compDetails';

export class MetaTFTScraper extends BaseScraper {
	protected readonly sourceName = 'MetaTFT';
	protected readonly baseUrl = 'https://api-hc.metatft.com/';

	constructor(assetManager: AssetManager) {
		super(assetManager);
	}

	/**
	 * Extract set number from MetaTFT API data
	 */
	protected getSetNumberFromScrapedData(scrapedData: BaseScrapedData): number | null {
		// MetaTFT provides tft_set in format "TFTSet15"
		const tftSetData = scrapedData?.tft_set || (scrapedData as MetaTftCompsData)?.results?.data?.tft_set;
		if (tftSetData) {
			return this.extractSetNumberFromAPI(tftSetData);
		}
		return null;
	}

	/**
	 * Scrape team compositions from MetaTFT
	 * This is the main entry point for the MetaTFT scraper
	 */
	async scrapeCompositions(): Promise<ScraperResult> {
		try {
			// TODO: Implement MetaTFT API integration
			// The MetaTFT scraper should:
			// 1. Fetch composition data from MetaTFT's API or web scraping
			// 2. Parse the response data into our ScrapedComposition format
			// 3. Handle pagination if the API supports it
			// 4. Apply rate limiting to avoid overwhelming their servers

			const compositions = await this.fetchCompositionsFromAPI();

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
	 * Fetch compositions from MetaTFT API with improved error handling and validation
	 */
	private async fetchCompositionsFromAPI(): Promise<ScrapedComposition[]> {
		try {
			// Step 1: Fetch main composition data
			const rawData = await this.makeAPIRequest<MetaTftCompsData>('/tft-comps-api/comps_data');

			if (!this.isValidCompsData(rawData)) {
				throw new Error('Invalid composition data received from MetaTFT API');
			}

			const { cluster_details: rawComps, cluster_id: clusterId } = rawData.results.data;
			const compositions: ScrapedComposition[] = [];

			// Step 2: Process each composition with parallel detail fetching
			const compositionEntries = Object.entries(rawComps);
			const batchSize = 5; // Process in batches to avoid overwhelming the API

			for (let i = 0; i < compositionEntries.length; i += batchSize) {
				const batch = compositionEntries.slice(i, i + batchSize);

				// Fetch details for batch in parallel
				const batchPromises = batch.map(async ([key, clusterDetails]) => {
					try {
						const compDetails = await this.makeAPIRequest<MetaTftCompDetails>(
							`/tft-comps-api/comp_details?comp=${key}&cluster_id=${clusterId}`
						);

						return this.buildComposition(key, clusterDetails, compDetails, clusterId, rawData);
					} catch (error) {
						console.warn(`[${this.sourceName}] Failed to process composition ${key}:`, error);
						return null; // Skip failed compositions
					}
				});

				const batchResults = await Promise.all(batchPromises);

				// Add successful compositions to the result
				for (const composition of batchResults) {
					if (composition) {
						compositions.push(composition);
					}
				}
			}

			console.info(
				`[${this.sourceName}] Successfully processed ${compositions.length}/${compositionEntries.length} compositions`
			);
			return compositions;
		} catch (error) {
			console.error(`[${this.sourceName}] Failed to fetch compositions:`, error);
			throw error;
		}
	}

	/**
	 * Parse traits from MetaTFT traits_string format with enhanced validation
	 * Converts comma-separated string like "TFT15_OldMentor_4, TFT15_Duelist_3" into [{name: "TFT15_OldMentor", level: 4}, ...]
	 */
	private parseTraitsFromString(traitsString: string): Traits {
		if (!traitsString) {
			console.warn(`[${this.sourceName}] Invalid traits string provided:`, traitsString);
			return [];
		}

		const traits: Traits = [];
		const traitStrings = traitsString
			.split(',')
			.map(str => str.trim())
			.filter(Boolean);

		for (const traitStr of traitStrings) {
			const parsedTrait = this.parseTraitString(traitStr);
			if (parsedTrait) {
				traits.push(parsedTrait);
			}
		}

		return traits;
	}

	/**
	 * Parse a single trait string with validation
	 */
	private parseTraitString(traitStr: string): { name: string; level: number } | null {
		const lastUnderscoreIndex = traitStr.lastIndexOf('_');

		if (lastUnderscoreIndex === -1) {
			console.warn(`[${this.sourceName}] Invalid trait format (no underscore): ${traitStr}`);
			return null;
		}

		const traitName = traitStr.substring(0, lastUnderscoreIndex);
		const levelStr = traitStr.substring(lastUnderscoreIndex + 1);
		const level = parseInt(levelStr, 10);

		// Validate trait name and level
		if (!traitName.trim()) {
			console.warn(`[${this.sourceName}] Empty trait name: ${traitStr}`);
			return null;
		}

		if (isNaN(level) || level < 1 || level > 10) {
			console.warn(`[${this.sourceName}] Invalid trait level: ${levelStr} in ${traitStr}`);
			return null;
		}

		return { name: traitName, level };
	}

	/**
	 * Gets the best average placement opener composition for this endgame comp, ideally at the searchStartLevel.
	 * @param earlyOptions Data pulled of the most common early game units for this composition.
	 * @param searchStartLevel The level to ideally find early game compositions for.
	 */
	private getEarlyGameUnits(
		earlyOptions: EarlyOptionsDictionary | undefined,
		searchStartLevel: number
	): ScrapedUnit[] {
		if (!earlyOptions || typeof earlyOptions !== 'object') {
			console.warn(`[${this.sourceName}] Invalid early options provided`);
			return [];
		}

		const validEntries = Object.entries(earlyOptions)
			.map(([level, options]): { level: number; options: EarlyOption[] } | null => {
				const levelNum = parseInt(level, 10);
				if (isNaN(levelNum) || !Array.isArray(options)) {
					return null;
				}
				return { level: levelNum, options };
			})
			.filter((entry): entry is { level: number; options: EarlyOption[] } => entry !== null)
			.sort((a, b) => a.level - b.level); // Sort by level for more predictable selection

		// Find the first level >= searchStartLevel, or fallback to the highest available level
		const targetEntry =
			validEntries.find(({ level }) => level >= searchStartLevel) || validEntries[validEntries.length - 1];

		if (!targetEntry || targetEntry.options.length === 0) {
			return [];
		}

		// Find the option with the best (lowest) average placement
		const bestOption = targetEntry.options.reduce((best, current) => {
			return current.avg < best.avg ? current : best;
		});

		if (!bestOption?.unit_list) {
			console.warn(`[${this.sourceName}] Invalid unit list in early option:`, bestOption);
			return [];
		}

		// Parse unit list and validate unit names
		return bestOption.unit_list
			.split('&')
			.map(unitName => unitName.trim())
			.filter(unitName => unitName.length > 0)
			.map((unitName): ScrapedUnit => ({ name: unitName }));
	}

	/**
	 * Create a ScrapedItemsTuple from an array of item names
	 * Takes up to 3 items and pads with undefined as needed
	 */
	private createItemsTuple(itemNames?: string[]): ScrapedItemsTuple {
		if (!itemNames || itemNames.length === 0) {
			return [undefined, undefined, undefined];
		}

		// Take first 3 items and pad with undefined
		const items: ScrapedItemsTuple = [undefined, undefined, undefined];
		for (let i = 0; i < Math.min(3, itemNames.length); i++) {
			items[i] = {
				name: itemNames[i],
				status: 'missing', // Default status, will be updated by RecommendationEngine
			};
		}
		return items;
	}

	/**
	 * Parse ClusterDetails to generate endgame units with star levels and item builds
	 * @param clusterDetails The cluster data containing units, stars, and builds
	 * @param positioning Positioning statistics for this composition.
	 * @returns Array of EndgameScrapedUnit with proper star levels and items
	 */
	private getEndgameUnits(clusterDetails: ClusterDetails, positioning?: MetaTftPositioning): EndgameScrapedUnit[] {
		// Parse units_string into array of unit names
		const coreUnits = clusterDetails.units_string
			.split(',')
			.map(name => name.trim())
			.filter(name => name); // Remove empty strings

		if (coreUnits.length === 0) {
			return [];
		}

		// Remove duplicates while preserving order
		const uniqueUnits = [...new Set(coreUnits)];

		// Create a Set of 3-star units for quick lookup
		const threeStarUnits = new Set(clusterDetails.stars);

		// Create a map of unit builds for quick lookup
		// Only include builds for units that are in the core composition
		const uniqueUnitsSet = new Set(uniqueUnits);
		const unitBuilds = new Map(
			clusterDetails.builds
				.filter(build => uniqueUnitsSet.has(build.unit))
				.map(build => [build.unit, build.buildName])
		);

		// Assign positions to units based on positioning data
		const unitPositions = this.assignUnitPositions(uniqueUnits, positioning);

		// Map each unique core unit to EndgameScrapedUnit
		return uniqueUnits.map(unitName => ({
			name: unitName,
			stars: threeStarUnits.has(unitName) ? 3 : 2,
			items: this.createItemsTuple(unitBuilds.get(unitName)),
			position: unitPositions.get(unitName),
		}));
	}

	/**
	 * Convert MetaTFT cell string (e.g., "cell_1") to x/y coordinates
	 * TFT board is 7x4 grid: cell_1 = front-left (0,0), cell_28 = back-right (6,3)
	 * MetaTFT counts from front to back, but we need to flip Y for proper TFT positioning
	 * @param cell Cell string in format "cell_#"
	 * @returns Position coordinates or null if invalid
	 */
	private cellToPosition(cell: string): { x: number; y: number } | null {
		// Extract number from cell string (e.g., "cell_15" -> 15)
		const match = cell.match(/^cell_(\d+)$/);
		if (!match) {
			return null;
		}

		const cellNumber = parseInt(match[1], 10);

		// Validate cell number is within valid range (1-28)
		if (cellNumber < 1 || cellNumber > 28) {
			return null;
		}

		// Convert to 0-based index
		const index = cellNumber - 1;

		// Calculate x/y coordinates (7 columns, 4 rows)
		const x = index % 7;
		const rawY = Math.floor(index / 7);

		// Flip Y coordinate: front row (rawY=0) becomes y=0, back row (rawY=3) becomes y=3
		// But MetaTFT seems to count cell_1 as front-left, so we need to invert
		const y = 3 - rawY;

		return { x, y };
	}

	/**
	 * Assign positions to units based on MetaTFT positioning data
	 * Handles conflicts by using most frequent positions first
	 * @param units Array of unit names
	 * @param positioning MetaTFT positioning data
	 * @returns Map of unit names to their assigned positions
	 */
	private assignUnitPositions(
		units: string[],
		positioning?: MetaTftPositioning
	): Map<string, { x: number; y: number }> {
		const unitPositions = new Map<string, { x: number; y: number }>();
		const occupiedPositions = new Set<string>();

		// Early return if no positioning data is available
		if (!positioning || typeof positioning !== 'object' || !positioning.units) {
			return unitPositions;
		}

		// Process each unit
		for (const unitName of units) {
			const unitData = positioning.units[unitName];

			// Skip if no positioning data for this unit
			if (
				!unitData ||
				!unitData.positions ||
				!Array.isArray(unitData.positions) ||
				unitData.positions.length === 0
			) {
				continue;
			}

			// Get all position options for this unit, sorted by count (most frequent first)
			const positionOptions: Array<{ position: { x: number; y: number }; count: number }> = [];

			for (const posData of unitData.positions) {
				const pos = this.cellToPosition(posData.cell);
				if (pos) {
					positionOptions.push({ position: pos, count: posData.count });
				}
			}

			// Sort by count (highest first)
			positionOptions.sort((a, b) => b.count - a.count);

			// Find first available position
			for (const option of positionOptions) {
				const posKey = `${option.position.x},${option.position.y}`;

				if (!occupiedPositions.has(posKey)) {
					unitPositions.set(unitName, option.position);
					occupiedPositions.add(posKey);
					break;
				}
			}
		}

		return unitPositions;
	}

	/**
	 * Create a prettified composition name from MetaTFT name details
	 * Groups by type and selects highest scoring entry, removes TFT prefix
	 */
	private prettifyCompName(nameDetails: MetaTftCompName[], scrapedData?: BaseScrapedData): string {
		const setNumber = this.getTFTSetNumber(scrapedData);

		if (!setNumber) {
			// Fallback to regex-based prefix removal if no set number available
			console.warn('[MetaTFTScraper] No set number available, using regex fallback');
			return nameDetails.map(detail => detail.name.replace(/^TFT\d+_/, '')).join(' ');
		}

		const prefix = `TFT${setNumber}_`;

		// Group by type and find highest scoring entry for each type
		const groupedByType = nameDetails.reduce(
			(groups, detail) => {
				if (!groups[detail.type]) {
					groups[detail.type] = [];
				}
				groups[detail.type].push(detail);
				return groups;
			},
			{} as Record<string, MetaTftCompName[]>
		);

		// Select highest scoring entry for each type
		const selectedByType: Record<string, MetaTftCompName> = {};
		for (const [type, details] of Object.entries(groupedByType)) {
			selectedByType[type] = details.reduce((highest, current) =>
				current.score > highest.score ? current : highest
			);
		}

		// Build name string in order: Augment -> Trait -> Unit
		const nameOrder = ['augment', 'trait', 'unit'] as const;
		const nameParts: string[] = [];

		for (const type of nameOrder) {
			if (selectedByType[type]) {
				// Remove TFT prefix from name
				const cleanName = selectedByType[type].name.replace(prefix, '');
				nameParts.push(cleanName);
			}
		}

		return nameParts.join(' ');
	}

	/**
	 * Validate MetaTFT composition data structure
	 */
	private isValidCompsData(data: unknown): data is MetaTftCompsData {
		if (!data || typeof data !== 'object') {
			return false;
		}

		const typedData = data as Partial<MetaTftCompsData>;
		return Boolean(
			typedData.results &&
				typeof typedData.results === 'object' &&
				typedData.results.data &&
				typeof typedData.results.data === 'object' &&
				typedData.results.data.cluster_details &&
				typeof typedData.results.data.cluster_details === 'object' &&
				typeof typedData.cluster_id === 'number'
		);
	}

	/**
	 * Build a single composition with error handling
	 */
	private buildComposition(
		key: string,
		clusterDetails: ClusterDetails,
		compDetails: MetaTftCompDetails | undefined,
		clusterId: number,
		rawData: MetaTftCompsData
	): ScrapedComposition {
		// Validate required data
		if (!clusterDetails || !clusterDetails.name || !Array.isArray(clusterDetails.name)) {
			throw new Error(`Invalid cluster details for composition ${key}`);
		}

		// Build composition with fallbacks
		return {
			guideUrl: `https://www.metatft.com/comps`,
			id: `${key}_${clusterId}`, // More readable ID format
			name: this.prettifyCompName(clusterDetails.name, rawData),
			playstyle: this.inferPlaystyle(clusterDetails),
			tier: this.calculateTier(clusterDetails),
			traits: this.parseTraitsFromString(clusterDetails.traits_string || ''),
			units: {
				early: this.getEarlyGameUnits(compDetails?.results?.early_options, 5),
				late: this.getEndgameUnits(clusterDetails, compDetails?.results?.positioning),
			},
		};
	}

	/**
	 * Infer playstyle from cluster data patterns
	 */
	private inferPlaystyle(clusterDetails: ClusterDetails): string {
		// Analyze unit costs and composition patterns to infer playstyle
		const coreUnits = clusterDetails.units_string?.split(',').map(u => u.trim()) || [];
		const threeStarUnits = clusterDetails.stars || [];

		// Simple heuristics for playstyle detection
		if (threeStarUnits.length >= 2) {
			return 'Reroll';
		}
		if (coreUnits.length <= 4) {
			return 'Hyperroll';
		}
		return 'Standard';
	}

	/**
	 * Calculate tier based on performance metrics
	 */
	private calculateTier(clusterDetails: ClusterDetails): string {
		const avgPlacement = clusterDetails.overall?.avg;
		const playCount = clusterDetails.overall?.count;

		// Only assign tier if we have sufficient data
		if (typeof avgPlacement !== 'number' || typeof playCount !== 'number' || playCount < 100) {
			return '';
		}

		// Tier based on average placement
		if (avgPlacement <= 3.5) return 'S';
		if (avgPlacement <= 4.0) return 'A';
		if (avgPlacement <= 4.5) return 'B';
		if (avgPlacement <= 5.0) return 'C';
		return 'D';
	}
}
