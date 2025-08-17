// Efficient asset lookup utilities that avoid O(n) searches
import type { TFTData, TFTChampion, TFTItem, TFTAugment } from '../types/tft';

// Cache for efficient lookups
let championNameMap: Map<string, TFTChampion> | null = null;
let itemNameMap: Map<string, TFTItem> | null = null;
let augmentNameMap: Map<string, TFTAugment> | null = null;

/**
 * Create name-based lookup maps for efficient champion searching
 */
function createChampionNameMap(champions: Record<string, TFTChampion>): Map<string, TFTChampion> {
	const nameMap = new Map<string, TFTChampion>();

	for (const champion of Object.values(champions)) {
		// Add by name (primary lookup)
		nameMap.set(champion.name, champion);

		// Add by ID (secondary lookup)
		nameMap.set(champion.id, champion);

		// Extract clean name from ID if it follows TFT pattern (TFTSet15_ChampionName)
		const cleanNameMatch = champion.id.match(/TFT.*?_(.+)$/);
		if (cleanNameMatch) {
			nameMap.set(cleanNameMatch[1], champion);
		}
	}

	return nameMap;
}

/**
 * Create name-based lookup maps for efficient item searching
 */
function createItemNameMap(items: Record<string, TFTItem>): Map<string, TFTItem> {
	const nameMap = new Map<string, TFTItem>();

	for (const item of Object.values(items)) {
		// Add by name (primary lookup)
		nameMap.set(item.name, item);

		// Add by ID (secondary lookup)
		nameMap.set(item.id, item);
	}

	return nameMap;
}

/**
 * Create name-based lookup maps for efficient augment searching
 */
function createAugmentNameMap(augments: Record<string, TFTAugment>): Map<string, TFTAugment> {
	const nameMap = new Map<string, TFTAugment>();

	for (const augment of Object.values(augments)) {
		// Add by name (primary lookup)
		nameMap.set(augment.name, augment);

		// Add by ID (secondary lookup)
		nameMap.set(augment.id, augment);
	}

	return nameMap;
}

/**
 * Initialize or refresh lookup maps when asset data changes
 */
export function initializeAssetLookup(assets: TFTData): void {
	championNameMap = createChampionNameMap(assets.champions);
	itemNameMap = createItemNameMap(assets.items);
	augmentNameMap = createAugmentNameMap(assets.augments);
}

/**
 * Efficiently find champion by name or ID - O(1) lookup
 */
export function findChampionByName(name: string): TFTChampion | null {
	if (!championNameMap) {
		console.warn('Champion name map not initialized. Call initializeAssetLookup() first.');
		return null;
	}

	return championNameMap.get(name) || null;
}

/**
 * Efficiently find item by name or ID - O(1) lookup
 */
export function findItemByName(name: string): TFTItem | null {
	if (!itemNameMap) {
		console.warn('Item name map not initialized. Call initializeAssetLookup() first.');
		return null;
	}

	return itemNameMap.get(name) || null;
}

/**
 * Efficiently find augment by name or ID - O(1) lookup
 */
export function findAugmentByName(name: string): TFTAugment | null {
	if (!augmentNameMap) {
		console.warn('Augment name map not initialized. Call initializeAssetLookup() first.');
		return null;
	}

	return augmentNameMap.get(name) || null;
}

/**
 * Check if lookup maps are initialized
 */
export function isAssetLookupInitialized(): boolean {
	return championNameMap !== null && itemNameMap !== null && augmentNameMap !== null;
}

/**
 * Clear lookup maps (useful for memory cleanup)
 */
export function clearAssetLookup(): void {
	championNameMap = null;
	itemNameMap = null;
	augmentNameMap = null;
}
