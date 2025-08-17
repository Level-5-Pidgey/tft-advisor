import type { TFTItem, TFTChampion, TFTTrait, TFTAugment, TFTData, DownloadProgress } from '../../types/tft';
import { ParseError } from '../../types/tft';
import { FileUtils } from '../../utils/fileUtils';

// Constants
export const TUTORIAL_ASSET_IDENTIFIER = 'TFTTutorial_';

// Helper function to check if an asset is a tutorial asset
export const isTutorialAsset = (id: string, assetId?: string, imagePath?: string): boolean => {
	return (
		id.includes(TUTORIAL_ASSET_IDENTIFIER) ||
		(assetId?.includes(TUTORIAL_ASSET_IDENTIFIER) ?? false) ||
		(imagePath?.includes(TUTORIAL_ASSET_IDENTIFIER) ?? false)
	);
};

// Helper function to detect TFT set number from Riot version string
export const detectTFTSetNumber = (version: string): number => {
	// Extract major version number (e.g., "15.16.1" → 15)
	const major = parseInt(version.split('.')[0]);

	// Validate that it's a reasonable set number (TFT started with Set 1)
	if (isNaN(major) || major < 1 || major > 50) {
		console.warn(`Detected unusual TFT set number: ${major} from version ${version}, defaulting to 15`);
		return 15; // Default to current known set
	}

	return major;
};

interface RiotTFTItem {
	id: string;
	name: string;
	description: string;
	image: {
		full: string;
		sprite: string;
		group: string;
		x: number;
		y: number;
		w: number;
		h: number;
	};
	tags?: string[];
	stats?: Record<string, number>;
	depth?: number;
	from?: string[];
	into?: string[];
}

interface RiotTFTChampion {
	id: string;
	name: string;
	tier?: number; // This is what the JSON actually uses instead of "cost"
	cost?: number; // Might exist in some formats
	image: {
		full: string;
		sprite: string;
		group: string;
		x: number;
		y: number;
		w: number;
		h: number;
	};
	traits?: string[];
	stats?: {
		hp: number;
		mana: number;
		initialMana: number;
		damage: number;
		dps: number;
		range: number;
		attackSpeed: number;
		critChance: number;
		critMultiplier: number;
		armor: number;
		magicResist: number;
	};
	ability?: {
		name: string;
		description: string;
		icon: string;
		stats: Record<string, number[]>;
	};
}

interface RiotTFTTrait {
	id: string;
	name: string;
	description: string;
	type: string;
	sets: Array<{
		style: number;
		min: number;
		max?: number;
	}>;
	image: {
		full: string;
		sprite: string;
		group: string;
		x: number;
		y: number;
		w: number;
		h: number;
	};
}

interface RiotTFTAugment {
	id: string;
	name: string;
	description: string;
	tier?: number | string; // Can be number (1,2,3) or string ('silver','gold','prismatic')
	image: {
		full: string;
		sprite: string;
		group: string;
		x: number;
		y: number;
		w: number;
		h: number;
	};
	associatedTraits?: string[];
}

// MetaTFT data interfaces
interface MetaTFTItem {
	apiName: string;
	name: string;
	composition?: string[]; // Array of component item IDs
}

interface MetaTFTResponse {
	items: MetaTFTItem[];
}

// Helper function to construct MetaTFT URL for a specific set
const getMetaTFTUrl = (setNumber: number): string => {
	return `https://data.metatft.com/lookups/TFTSet${setNumber}_latest_en_us.json`;
};

// Helper function to normalize item IDs for mapping
const normalizeItemId = (id: string): string => {
	// Remove common prefixes to standardize matching
	return id.replace(/^TFT_Item_|^TFT15_Item_|^TFT\d+_Item_/i, '').toLowerCase();
};

// Helper function to fetch MetaTFT composition data
const fetchMetaTFTData = async (setNumber: number): Promise<Record<string, string[]>> => {
	const url = getMetaTFTUrl(setNumber);
	console.log(`Fetching MetaTFT composition data from: ${url}`);

	try {
		const response = await fetch(url);
		if (!response.ok) {
			throw new Error(`HTTP error! status: ${response.status}`);
		}

		const data = (await response.json()) as MetaTFTResponse;
		const compositionMap: Record<string, string[]> = {};

		// Process items and build composition map
		for (const item of data.items) {
			if (item.composition && item.composition.length > 0) {
				// Normalize the item ID for easier matching with Riot data
				const normalizedId = normalizeItemId(item.apiName);
				compositionMap[normalizedId] = item.composition;

				// Also store with original ID as fallback
				compositionMap[item.apiName] = item.composition;
			}
		}

		console.log(`Successfully fetched composition data for ${Object.keys(compositionMap).length} items`);
		return compositionMap;
	} catch (error) {
		console.warn(`Failed to fetch MetaTFT data for set ${setNumber}:`, error);
		return {};
	}
};

export class AssetParser {
	private onProgress?: (progress: DownloadProgress) => void;

	constructor(onProgress?: (progress: DownloadProgress) => void) {
		this.onProgress = onProgress;
	}

	async parseAssets(extractedDir: string, version: string): Promise<TFTData> {
		this.reportProgress({
			downloaded: 0,
			total: 5,
			percentage: 0,
			stage: 'processing',
			message: 'Starting asset parsing...',
		});

		try {
			// Parse all data files
			const [items, champions, traits, augments] = await Promise.all([
				this.parseItems(extractedDir),
				this.parseChampions(extractedDir),
				this.parseTraits(extractedDir),
				this.parseAugments(extractedDir),
			]);

			this.reportProgress({
				downloaded: 4,
				total: 5,
				percentage: 80,
				stage: 'processing',
				message: 'Fetching item composition data...',
			});

			// Detect TFT set number and fetch MetaTFT composition data
			const setNumber = detectTFTSetNumber(version);
			console.log(`Detected TFT Set ${setNumber} from version ${version}`);

			const metaTFTCompositions = await fetchMetaTFTData(setNumber);

			// Merge composition data into items
			const enhancedItems = this.mergeCompositionData(items, metaTFTCompositions);

			this.reportProgress({
				downloaded: 5,
				total: 5,
				percentage: 100,
				stage: 'processing',
				message: 'Asset parsing completed',
			});

			return {
				version,
				items: enhancedItems,
				champions,
				traits,
				augments,
			};
		} catch (error) {
			throw new ParseError(
				`Failed to parse assets: ${error instanceof Error ? error.message : String(error)}`,
				extractedDir
			);
		}
	}

	private async parseItems(extractedDir: string): Promise<Record<string, TFTItem>> {
		this.reportProgress({
			downloaded: 1,
			total: 4,
			percentage: 25,
			stage: 'processing',
			message: 'Parsing items...',
		});

		const itemsPath = FileUtils.joinPath(extractedDir, 'data', 'en_AU', 'tft-item.json');

		try {
			const rawData = await FileUtils.readJsonFile<{ data: Record<string, RiotTFTItem> }>(itemsPath);

			if (!rawData || !rawData.data) {
				throw new ParseError('Invalid items data structure', itemsPath);
			}

			const items: Record<string, TFTItem> = {};

			for (const [id, item] of Object.entries(rawData.data)) {
				// Skip tutorial assets
				if (isTutorialAsset(id, item.id, item.image?.full)) {
					continue;
				}

				items[id] = {
					id: item.id,
					name: item.name,
					description: item.description,
					image: item.image,
					tags: item.tags || [],
					stats: item.stats || {},
					depth: item.depth || 0,
					from: item.from || [],
					into: item.into || [],
					isComponent: this.isComponentItem(item.name),
					isCompleted: this.isCompletedItem(item.name),
				};
			}

			return items;
		} catch (error) {
			throw new ParseError(
				`Failed to parse items from ${itemsPath}: ${error instanceof Error ? error.message : String(error)}`,
				itemsPath
			);
		}
	}

	private async parseChampions(extractedDir: string): Promise<Record<string, TFTChampion>> {
		this.reportProgress({
			downloaded: 2,
			total: 4,
			percentage: 50,
			stage: 'processing',
			message: 'Parsing champions...',
		});

		const championsPath = FileUtils.joinPath(extractedDir, 'data', 'en_AU', 'tft-champion.json');
		console.log(`Looking for champions file at: ${championsPath}`);

		try {
			if (!(await FileUtils.pathExists(championsPath))) {
				console.warn('Champions file not found, returning empty champions object');
				return {};
			}

			console.log('Champions file found, reading contents...');
			const rawData = await FileUtils.readJsonFile<{ data: Record<string, RiotTFTChampion> }>(championsPath);
			console.log(`Raw champions data keys:`, Object.keys(rawData || {}));

			if (!rawData || !rawData.data) {
				console.warn('Invalid champions data structure - no data property');
				console.log('Available properties:', Object.keys(rawData || {}));
				return {};
			}

			console.log(`Found ${Object.keys(rawData.data).length} champions in data`);

			const champions: Record<string, TFTChampion> = {};
			for (const [id, champion] of Object.entries(rawData.data)) {
				// Skip tutorial assets
				if (isTutorialAsset(id, champion.id, champion.image?.full)) {
					continue;
				}

				// Map tier to cost (tier is what the JSON actually uses)
				const cost = champion.cost || champion.tier || 1;

				champions[id] = {
					id: champion.id,
					name: champion.name,
					cost: cost,
					image: champion.image,
					traits: champion.traits || [],
					stats: champion.stats || {
						hp: 0,
						mana: 0,
						initialMana: 0,
						damage: 0,
						dps: 0,
						range: 0,
						attackSpeed: 0,
						critChance: 0,
						critMultiplier: 0,
						armor: 0,
						magicResist: 0,
					},
					ability: champion.ability || {
						name: '',
						description: '',
						icon: '',
						stats: {},
					},
				};
			}

			return champions;
		} catch (error) {
			throw new ParseError(
				`Failed to parse champions from ${championsPath}: ${error instanceof Error ? error.message : String(error)}`,
				championsPath
			);
		}
	}

	private async parseTraits(extractedDir: string): Promise<Record<string, TFTTrait>> {
		this.reportProgress({
			downloaded: 3,
			total: 4,
			percentage: 75,
			stage: 'processing',
			message: 'Parsing traits...',
		});

		// Try to find traits data - it might be in different files depending on the version
		const possiblePaths = [
			FileUtils.joinPath(extractedDir, 'data', 'en_AU', 'tft-trait.json'),
			FileUtils.joinPath(extractedDir, 'data', 'en_AU', 'tft-champion.json'), // Sometimes traits are in champion file
		];

		for (const traitsPath of possiblePaths) {
			try {
				if (!(await FileUtils.pathExists(traitsPath))) {
					continue;
				}

				const rawData = await FileUtils.readJsonFile<{
					data?: Record<string, RiotTFTTrait>;
					sets?: Record<string, unknown>; // Alternative structure
				}>(traitsPath);

				if (!rawData) {
					continue;
				}

				let traitsData: Record<string, RiotTFTTrait> = {};

				// Try different data structures
				if (rawData.data) {
					traitsData = rawData.data;
				} else if (rawData.sets) {
					// Convert sets format to traits format if needed
					// This is a fallback for different data structures
					continue;
				}

				const traits: Record<string, TFTTrait> = {};

				for (const [id, trait] of Object.entries(traitsData)) {
					traits[id] = {
						id: trait.id,
						name: trait.name,
						description: trait.description,
						type: trait.type,
						sets: trait.sets,
						image: trait.image,
					};
				}

				return traits;
			} catch (error) {
				console.warn(`Failed to parse traits from ${traitsPath}:`, error);
				continue;
			}
		}

		// If no traits file found, return empty object
		console.warn('No traits data found, returning empty traits object');
		return {};
	}

	private async parseAugments(extractedDir: string): Promise<Record<string, TFTAugment>> {
		this.reportProgress({
			downloaded: 4,
			total: 4,
			percentage: 100,
			stage: 'processing',
			message: 'Parsing augments...',
		});

		const augmentsPath = FileUtils.joinPath(extractedDir, 'data', 'en_AU', 'tft-augments.json');
		console.log(`Looking for augments file at: ${augmentsPath}`);

		try {
			// Augments might not exist in all versions
			if (!(await FileUtils.pathExists(augmentsPath))) {
				console.warn('Augments file not found, returning empty augments object');
				return {};
			}

			console.log('Augments file found, reading contents...');

			const rawData = await FileUtils.readJsonFile<{ data: Record<string, RiotTFTAugment> }>(augmentsPath);

			if (!rawData || !rawData.data) {
				console.warn('Invalid augments data structure, returning empty augments object');
				return {};
			}

			const augments: Record<string, TFTAugment> = {};

			for (const [id, augment] of Object.entries(rawData.data)) {
				// Skip tutorial assets
				if (isTutorialAsset(id, augment.id, augment.image?.full)) {
					continue;
				}

				// Determine tier from source data or fallback to image filename
				let tier: 'silver' | 'gold' | 'prismatic' = 'silver';

				// First, try to use the tier field from the source data
				if (augment.tier) {
					if (typeof augment.tier === 'string') {
						// If tier is already a string, use it directly
						const tierValue = augment.tier.toLowerCase();
						if (tierValue === 'silver' || tierValue === 'gold' || tierValue === 'prismatic') {
							tier = tierValue as 'silver' | 'gold' | 'prismatic';
						}
					} else if (typeof augment.tier === 'number') {
						// If tier is a number, convert it
						if (augment.tier === 1) tier = 'silver';
						else if (augment.tier === 2) tier = 'gold';
						else if (augment.tier === 3) tier = 'prismatic';
					}
				} else {
					// Fallback: Extract tier from image filename (roman numerals)
					const imageFilename = augment.image?.full || '';
					if (imageFilename.includes('_III')) {
						tier = 'prismatic';
					} else if (imageFilename.includes('_II')) {
						tier = 'gold';
					} else if (imageFilename.includes('_I')) {
						tier = 'silver';
					}
				}

				augments[id] = {
					id: augment.id,
					name: augment.name,
					description: augment.description,
					tier,
					image: augment.image,
					associatedTraits: augment.associatedTraits || [],
				};
			}

			return augments;
		} catch (error) {
			console.warn(`Failed to parse augments from ${augmentsPath}:`, error);
			return {}; // Return empty object instead of throwing, as augments are optional
		}
	}

	private reportProgress(progress: DownloadProgress): void {
		if (this.onProgress) {
			this.onProgress(progress);
		}
	}

	private isComponentItem(itemName: string): boolean {
		// TFT basic components (the 9 core component items)
		const basicComponents = [
			'B.F. Sword',
			'Recurve Bow',
			'Needlessly Large Rod',
			'Tear of the Goddess',
			"Giant's Belt",
			'Chain Vest',
			'Negatron Cloak',
			'Sparring Gloves',
			'Spatula',
		];

		return basicComponents.includes(itemName);
	}

	private isCompletedItem(itemName: string): boolean {
		// Radiant items are completed items with enhanced stats
		if (itemName.startsWith('Radiant ')) {
			return true;
		}

		// Components are not completed items
		if (this.isComponentItem(itemName)) {
			return false;
		}

		// Consumable/support items are typically not "completed" in the traditional sense
		if (
			itemName.includes('Duplicator') ||
			itemName.includes('Remover') ||
			itemName.includes('Neeko') ||
			itemName.includes('Training') ||
			itemName.includes('Armory') ||
			itemName.includes('Reforger')
		) {
			return false;
		}

		// Everything else that's not a component is likely a completed item
		// This includes items built from 2 components like Bloodthirster, Infinity Edge, etc.
		return true;
	}

	async validateParsedData(data: TFTData): Promise<boolean> {
		try {
			// Check if we have at least some items and champions
			const itemCount = Object.keys(data.items).length;
			const championCount = Object.keys(data.champions).length;

			if (itemCount === 0) {
				console.warn('No items found in parsed data');
				return false;
			}

			if (championCount === 0) {
				console.warn('No champions found in parsed data');
				return false;
			}

			// Basic validation - check if data has required properties
			const sampleItem = Object.values(data.items)[0];
			if (!sampleItem || !sampleItem.name || !sampleItem.image) {
				console.warn('Sample item missing required properties');
				return false;
			}

			const sampleChampion = Object.values(data.champions)[0];
			console.log(`Champion validation - Total champions: ${championCount}`);
			console.log(`Sample champion:`, JSON.stringify(sampleChampion, null, 2));

			if (!sampleChampion) {
				console.warn('No sample champion found');
				return false;
			}

			if (!sampleChampion.name) {
				console.warn('Sample champion missing name property');
				return false;
			}

			if (!sampleChampion.cost && sampleChampion.cost !== 0) {
				console.warn(
					`Sample champion missing cost property. Available properties: ${Object.keys(sampleChampion)}`
				);
				return false;
			}

			if (!sampleChampion.traits) {
				console.warn('Sample champion missing traits property');
				return false;
			}

			console.info(
				`Parsed data validation passed: ${itemCount} items, ${championCount} champions, ${Object.keys(data.traits).length} traits, ${Object.keys(data.augments).length} augments`
			);
			return true;
		} catch (error) {
			console.warn('Data validation failed:', error);
			return false;
		}
	}

	/** Merge MetaTFT composition data into Riot items */
	private mergeCompositionData(
		riotItems: Record<string, TFTItem>,
		metaCompositions: Record<string, string[]>
	): Record<string, TFTItem> {
		const enhancedItems = { ...riotItems };
		let matchedCount = 0;
		const totalCompositions = Object.keys(metaCompositions).length;

		console.log(
			`Attempting to merge ${totalCompositions} composition recipes into ${Object.keys(riotItems).length} Riot items`
		);

		// Try multiple matching strategies
		for (const [riotId, riotItem] of Object.entries(enhancedItems)) {
			// Strategy 1: Direct ID match
			if (metaCompositions[riotId]) {
				enhancedItems[riotId] = { ...riotItem, composition: metaCompositions[riotId] };
				matchedCount++;
				continue;
			}

			// Strategy 2: Normalized ID match
			const normalizedRiotId = normalizeItemId(riotId);
			if (metaCompositions[normalizedRiotId]) {
				enhancedItems[riotId] = { ...riotItem, composition: metaCompositions[normalizedRiotId] };
				matchedCount++;
				continue;
			}

			// Strategy 3: Name-based matching (case-insensitive)
			const riotName = riotItem.name.toLowerCase().trim();
			for (const [metaId, composition] of Object.entries(metaCompositions)) {
				// Extract name from MetaTFT ID if possible or try direct name comparison
				const potentialNames = [
					metaId.toLowerCase(),
					normalizeItemId(metaId).toLowerCase(),
					metaId
						.replace(/tft\d*_item_/gi, '')
						.replace(/_/g, ' ')
						.toLowerCase(),
				];

				if (potentialNames.some(name => name.includes(riotName) || riotName.includes(name))) {
					enhancedItems[riotId] = { ...riotItem, composition };
					matchedCount++;
					break;
				}
			}
		}

		console.log(
			`Successfully matched ${matchedCount} items with composition data out of ${totalCompositions} available compositions`
		);

		// Log some examples for debugging
		const itemsWithCompositions = Object.entries(enhancedItems).filter(([, item]) => item.composition);
		console.log(
			`Sample items with compositions:`,
			itemsWithCompositions.slice(0, 3).map(([id, item]) => ({
				id,
				name: item.name,
				composition: item.composition,
			}))
		);

		return enhancedItems;
	}
}
