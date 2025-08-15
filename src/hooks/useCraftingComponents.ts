import { useEffect, useState } from 'react';

interface CraftingComponentsResponse {
	itemId: string;
	components: string[];
	success: boolean;
}

export function useCraftingComponents(itemId: string | undefined) {
	const [components, setComponents] = useState<string[]>([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<Error | null>(null);

	useEffect(() => {
		if (!itemId) {
			setComponents([]);
			return;
		}

		const fetchComponents = async () => {
			setLoading(true);
			setError(null);

			try {
				const response = await fetch(`/api/items/${encodeURIComponent(itemId)}/components`);

				if (!response.ok) {
					throw new Error(`HTTP error! status: ${response.status}`);
				}

				const data: CraftingComponentsResponse = await response.json();
				setComponents(data.components);
			} catch (err) {
				setError(err instanceof Error ? err : new Error('Failed to fetch crafting components'));
				setComponents([]);
			} finally {
				setLoading(false);
			}
		};

		fetchComponents();
	}, [itemId]);

	return { components, loading, error };
}
