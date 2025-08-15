import { useState, useCallback } from 'react';
import type { CompositionRecommendation, CompUnit } from '../types/recommendation';

interface ComponentPriorityRequest {
	units: {
		early: CompUnit[];
		late: CompUnit[];
	};
	playerItems?: string[]; // Item IDs the player owns
	playerComponents?: string[]; // Component IDs the player has
}

interface ComponentPriorityResponse {
	componentPriority: string[];
	success: boolean;
	calculation?: {
		itemsNeeded: string[];
		componentsNeeded: string[];
		playerItems: string[];
		playerComponents: string[];
	};
}

export function useComponentPriority() {
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<Error | null>(null);

	const calculatePriority = useCallback(
		async (
			composition: CompositionRecommendation,
			playerItems: string[] = [],
			playerComponents: string[] = []
		): Promise<string[]> => {
			setLoading(true);
			setError(null);

			try {
				const requestBody: ComponentPriorityRequest = {
					units: composition.units,
					playerItems,
					playerComponents,
				};

				const response = await fetch('/api/compositions/component-priority', {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify(requestBody),
				});

				if (!response.ok) {
					throw new Error(`HTTP error! status: ${response.status}`);
				}

				const data: ComponentPriorityResponse = await response.json();
				return data.componentPriority;
			} catch (err) {
				const errorObj = err instanceof Error ? err : new Error('Failed to calculate component priority');
				setError(errorObj);
				return [];
			} finally {
				setLoading(false);
			}
		},
		[]
	);

	return { calculatePriority, loading, error };
}
