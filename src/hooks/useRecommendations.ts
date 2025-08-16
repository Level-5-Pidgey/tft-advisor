import { useState, useEffect, useCallback } from 'react';
import { apiService } from '../services/apiService';
import type { CompositionRecommendation } from '../types/recommendation';
import type { BoardState } from '../stores/boardState';

export interface UseRecommendationsOptions {
	maxResults?: number;
	minScore?: number;
	autoRefresh?: boolean;
	debounceMs?: number;
}

export interface UseRecommendationsState {
	recommendations: CompositionRecommendation[];
	isLoading: boolean;
	error: Error | null;
	lastUpdated: Date | null;
	isInitialized: boolean;
}

export interface UseRecommendationsActions {
	fetchRecommendations: (boardState: BoardState) => Promise<void>;
	retry: () => void;
	clearError: () => void;
}

export type UseRecommendationsReturn = UseRecommendationsState & UseRecommendationsActions;

export function useRecommendations(
	boardState: BoardState,
	options: UseRecommendationsOptions = {}
): UseRecommendationsReturn {
	const { maxResults = 5, minScore = 0, autoRefresh = true, debounceMs = 1000 } = options;

	const [state, setState] = useState<UseRecommendationsState>({
		recommendations: [],
		isLoading: false,
		error: null,
		lastUpdated: null,
		isInitialized: false,
	});

	const [lastBoardState, setLastBoardState] = useState<BoardState | null>(null);
	const [debounceTimer, setDebounceTimer] = useState<NodeJS.Timeout | null>(null);

	/**
	 * Fetch recommendations from the API
	 */
	const fetchRecommendations = useCallback(
		async (currentBoardState: BoardState) => {
			try {
				setState(prev => ({ ...prev, isLoading: true, error: null }));

				const recommendations = await apiService.getRecommendations(currentBoardState, maxResults, minScore);

				setState(prev => ({
					...prev,
					recommendations,
					isLoading: false,
					lastUpdated: new Date(),
					isInitialized: true,
				}));

				setLastBoardState(currentBoardState);
			} catch (error) {
				console.error('[useRecommendations] Error fetching recommendations:', error);
				setState(prev => ({
					...prev,
					isLoading: false,
					error: error instanceof Error ? error : new Error('Unknown error'),
					isInitialized: true,
				}));
			}
		},
		[maxResults, minScore]
	);

	/**
	 * Retry the last failed request
	 */
	const retry = useCallback(() => {
		if (lastBoardState) {
			fetchRecommendations(lastBoardState);
		} else {
			fetchRecommendations(boardState);
		}
	}, [fetchRecommendations, lastBoardState, boardState]);

	/**
	 * Clear the current error
	 */
	const clearError = useCallback(() => {
		setState(prev => ({ ...prev, error: null }));
	}, []);

	/**
	 * Check if board state has meaningful changes that warrant a new request
	 */
	const hasMeaningfulChanges = useCallback((current: BoardState, previous: BoardState | null): boolean => {
		if (!previous) return true;

		// Check if items changed
		const currentItemKeys = Object.keys(current.items);
		const previousItemKeys = Object.keys(previous.items);

		if (currentItemKeys.length !== previousItemKeys.length) return true;

		for (const itemId of currentItemKeys) {
			if (current.items[itemId] !== previous.items[itemId]) return true;
		}

		// Check if champions changed
		const currentChampionKeys = Object.keys(current.champions);
		const previousChampionKeys = Object.keys(previous.champions);

		if (currentChampionKeys.length !== previousChampionKeys.length) return true;

		for (const championId of currentChampionKeys) {
			if (current.champions[championId] !== previous.champions[championId]) return true;
		}

		// Check if augments changed
		if (current.augments.length !== previous.augments.length) return true;

		for (let i = 0; i < current.augments.length; i++) {
			if (current.augments[i] !== previous.augments[i]) return true;
		}

		return false;
	}, []);

	/**
	 * Auto-refresh effect when board state changes
	 */
	useEffect(() => {
		if (!autoRefresh) return;

		// Check if this is a meaningful change
		if (!hasMeaningfulChanges(boardState, lastBoardState)) {
			return;
		}

		// Clear existing timer
		if (debounceTimer) {
			clearTimeout(debounceTimer);
		}

		// Set up debounced request
		const timer = setTimeout(() => {
			fetchRecommendations(boardState);
		}, debounceMs);

		setDebounceTimer(timer);

		// Cleanup
		return () => {
			if (timer) {
				clearTimeout(timer);
			}
		};
	}, [
		boardState,
		autoRefresh,
		debounceMs,
		fetchRecommendations,
		hasMeaningfulChanges,
		lastBoardState,
	]);

	/**
	 * Initial fetch effect
	 */
	useEffect(() => {
		// Only do initial fetch if we haven't initialized yet and have some board state
		if (
			!state.isInitialized &&
			(Object.keys(boardState.items).length > 0 ||
				Object.keys(boardState.champions).length > 0 ||
				boardState.augments.some(aug => aug !== undefined))
		) {
			fetchRecommendations(boardState);
		}
	}, [boardState, state.isInitialized, fetchRecommendations]);

	/**
	 * Cleanup effect
	 */
	useEffect(() => {
		return () => {
			if (debounceTimer) {
				clearTimeout(debounceTimer);
			}
		};
	}, [debounceTimer]);

	return {
		// State
		recommendations: state.recommendations,
		isLoading: state.isLoading,
		error: state.error,
		lastUpdated: state.lastUpdated,
		isInitialized: state.isInitialized,

		// Actions
		fetchRecommendations,
		retry,
		clearError,
	};
}

/**
 * Hook for managing composition service health
 */
export function useCompositionHealth() {
	const [health, setHealth] = useState<{
		ready: boolean;
		updating: boolean;
		compositionsCount: number;
		lastUpdated: Date | null;
		sources: string[];
		errors: Array<{ source: string; error: string }>;
		isLoading: boolean;
		error: Error | null;
	}>({
		ready: false,
		updating: false,
		compositionsCount: 0,
		lastUpdated: null,
		sources: [],
		errors: [],
		isLoading: false,
		error: null,
	});

	const checkHealth = useCallback(async () => {
		try {
			setHealth(prev => ({ ...prev, isLoading: true, error: null }));

			const healthResponse = await apiService.getCompositionHealth();

			setHealth(prev => ({
				...prev,
				ready: healthResponse.ready,
				updating: healthResponse.updating,
				compositionsCount: healthResponse.compositionsCount,
				lastUpdated: healthResponse.lastUpdated ? new Date(healthResponse.lastUpdated) : null,
				sources: healthResponse.sources,
				errors: healthResponse.errors,
				isLoading: false,
			}));
		} catch (error) {
			setHealth(prev => ({
				...prev,
				isLoading: false,
				error: error instanceof Error ? error : new Error('Unknown error'),
			}));
		}
	}, []);

	const refreshCompositions = useCallback(async () => {
		try {
			setHealth(prev => ({ ...prev, updating: true }));

			const result = await apiService.refreshCompositions();

			if (result.success) {
				// Refresh health status after successful refresh
				await checkHealth();
			} else {
				throw new Error(result.message || 'Refresh failed');
			}
		} catch (error) {
			setHealth(prev => ({
				...prev,
				updating: false,
				error: error instanceof Error ? error : new Error('Unknown error'),
			}));
		}
	}, [checkHealth]);

	// Check health on mount
	useEffect(() => {
		checkHealth();
	}, [checkHealth]);

	return {
		...health,
		checkHealth,
		refreshCompositions,
	};
}
