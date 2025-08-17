import type { CompositionRecommendation } from '../../../types/recommendation';

/**
 * Calculate component priority for a composition using the backend API.
 * This replaces the local calculation that relied on missing crafting data.
 *
 * @param composition The composition to analyze
 * @param playerItems Items and components the player already owns (Record<string, number>)
 * @returns Ordered array of component IDs by priority (most needed first)
 */
export async function calculateComponentPriority(
	composition: CompositionRecommendation,
	playerItems: Record<string, number> = {}
): Promise<string[]> {
	try {
		// Convert Record<string, number> to array of item IDs (flattened by count)
		const playerItemsArray = Object.entries(playerItems).flatMap(([itemId, count]) => Array(count).fill(itemId));

		// Convert the units to the format expected by the API
		// The API expects units.items to be an array of string IDs, but our frontend uses CompItem objects
		const apiUnits = {
			early: composition.units.early.map(unit => ({
				...unit,
				items: unit.items.filter(item => item !== null && item !== undefined).map(item => item.name),
			})),
			late: composition.units.late.map(unit => ({
				...unit,
				items: unit.items.filter(item => item !== null && item !== undefined).map(item => item.name),
			})),
		};

		const response = await fetch('/api/compositions/component-priority', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({
				units: apiUnits,
				playerItems: playerItemsArray,
			}),
		});

		if (!response.ok) {
			throw new Error(`HTTP error! status: ${response.status}`);
		}

		const data = await response.json();
		return data.componentPriority || [];
	} catch (error) {
		console.error('Failed to calculate component priority:', error);
		return []; // Return empty array as fallback
	}
}

/**
 * Get component status based on player's current inventory
 *
 * @param componentId The component to check
 * @param playerComponents Current components the player owns
 * @returns Status for display (available, missing)
 */
export function getComponentStatus(
	componentId: string,
	playerComponents: Record<string, number>
): 'available' | 'missing' {
	const count = playerComponents[componentId] || 0;
	return count > 0 ? 'available' : 'missing';
}
