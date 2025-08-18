import { useMemo, useState } from 'react';
import Fuse from 'fuse.js';
import { type TFTData, type TFTItem, type TFTChampion, type TFTAugment } from '../types/tft';
import { useDebounce } from './useDebounce';

export type SearchResultType = 'item' | 'champion' | 'augment';

export interface SearchResult {
	id: string;
	name: string;
	type: SearchResultType;
	data: TFTItem | TFTChampion | TFTAugment;
	category?: string; // For items: "component" | "completed", for champions: cost tier, for augments: tier
}

interface UseUnifiedSearchProps {
	data: TFTData;
	searchTerm: string;
	maxResults?: number;
}

interface UseUnifiedSearchReturn {
	results: SearchResult[];
	isSearching: boolean;
	hasResults: boolean;
}

export function useUnifiedSearch({ data, searchTerm, maxResults = 20 }: UseUnifiedSearchProps): UseUnifiedSearchReturn {
	const [isSearching, setIsSearching] = useState(false);
	const debouncedSearchTerm = useDebounce(searchTerm, 300);

	// Create unified search data and Fuse instance
	const { fuse } = useMemo(() => {
		const searchData: SearchResult[] = [];

		// Add items to search data (exclude _HR variants to avoid duplicates)
		Object.entries(data.items).forEach(([key, item]) => {
			// Skip _HR (High Resolution) variants as they're duplicates with same names
			if (key.includes('_HR')) return;
			// Skip items with blank names (placeholders, empty slots, etc.)
			if (!item.name || item.name.trim() === '') return;
			// Skip consumable/utility items that aren't part of team compositions
			if (
				key.includes('Consumable') ||
				key.includes('Assist') ||
				key.includes('Training') ||
				key.includes('Dummy')
			)
				return;

			searchData.push({
				id: key, // Use the key from data.items, not item.id
				name: item.name,
				type: 'item',
				data: item,
				category: item.isCompleted ? 'completed' : item.isComponent ? 'component' : 'basic',
			});
		});

		// Add champions to search data (deduplicate by name, keeping only one per cost)
		const championsByName = new Map<string, { champion: TFTChampion; key: string }[]>();
		Object.entries(data.champions).forEach(([key, champion]) => {
			if (!championsByName.has(champion.name)) {
				championsByName.set(champion.name, []);
			}
			championsByName.get(champion.name)!.push({ champion, key });
		});

		// For each champion name, only include one per cost tier (prefer the first one found)
		championsByName.forEach(championEntries => {
			const championsByCost = new Map<number, { champion: TFTChampion; key: string }>();
			championEntries.forEach(({ champion, key }) => {
				if (!championsByCost.has(champion.cost)) {
					championsByCost.set(champion.cost, { champion, key });
				}
			});

			championsByCost.forEach(({ champion, key }) => {
				searchData.push({
					id: key, // Use the key from data.champions, not champion.id
					name: champion.name,
					type: 'champion',
					data: champion,
					category: `${champion.cost} cost`,
				});
			});
		});

		// Add augments to search data
		Object.entries(data.augments).forEach(([key, augment]) => {
			searchData.push({
				id: key, // Use the key from data.augments, not augment.id
				name: augment.name,
				type: 'augment',
				data: augment,
				category: augment.tier,
			});
		});

		// Create Fuse instance for fuzzy search
		const fuseOptions = {
			keys: [
				{ name: 'name', weight: 0.7 },
				{ name: 'category', weight: 0.2 },
				{ name: 'type', weight: 0.1 },
			],
			threshold: 0.4,
			includeScore: true,
			minMatchCharLength: 1,
		};

		const fuse = new Fuse(searchData, fuseOptions);

		return { searchData, fuse };
	}, [data]);

	// Perform search
	const results = useMemo(() => {
		if (!debouncedSearchTerm.trim()) {
			setIsSearching(false);
			return [];
		}

		setIsSearching(true);

		const fuseResults = fuse.search(debouncedSearchTerm, { limit: maxResults });
		const searchResults = fuseResults.map(result => result.item);

		// Sort results by type preference: items first, then champions, then augments
		const typeOrder: Record<SearchResultType, number> = {
			item: 0,
			champion: 1,
			augment: 2,
		};

		const sortedResults = searchResults.sort((a, b) => {
			// First by type
			const typeComparison = typeOrder[a.type] - typeOrder[b.type];
			if (typeComparison !== 0) return typeComparison;

			// Then by name alphabetically within type
			return a.name.localeCompare(b.name);
		});

		setIsSearching(false);
		return sortedResults;
	}, [debouncedSearchTerm, fuse, maxResults]);

	return {
		results,
		isSearching,
		hasResults: results.length > 0,
	};
}
