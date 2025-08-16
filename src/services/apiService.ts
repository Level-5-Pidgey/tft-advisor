import type { TFTData, TFTItem, TFTChampion, TFTTrait, TFTAugment, DownloadProgress } from '../types/tft';
import type { CompositionRecommendation } from '../types/recommendation';
import type { BoardState } from '../stores/boardState';
import {
	isAssetStatus,
	isUpdateResult,
	isTFTData,
	isHealthResponse,
	isImagePathResponse,
	isDownloadProgress,
	ValidationError,
} from '../utils/validation';

const API_BASE_URL = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001'}${import.meta.env.VITE_API_PREFIX || '/api'}`;
const HEALTH_URL = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001'}${import.meta.env.VITE_API_HEALTH_ENDPOINT || '/health'}`;

interface AssetStatus {
	initialized: boolean;
	isUpdating: boolean;
	version: string | null;
	lastUpdated: Date | null;
	itemCount: number;
	championCount: number;
	traitCount: number;
	augmentCount: number;
	cacheSize: string;
	isValid: boolean;
}

interface UpdateResult {
	success: boolean;
	version?: string;
	fromCache?: boolean;
	error?: string;
}

interface RecommendationResponse {
	success: boolean;
	recommendations: CompositionRecommendation[];
	metadata: {
		maxResults: number;
		minScore: number;
		totalFound: number;
		timestamp: string;
	};
	error?: string;
}

interface CompositionStats {
	totalCompositions: number;
	sourceBreakdown: Record<string, number>;
	lastUpdated: string | null;
	tierBreakdown: Record<string, number>;
	playstyleBreakdown: Record<string, number>;
}

interface CompositionStatsResponse {
	success: boolean;
	stats: CompositionStats;
	error?: string;
}

interface CompositionHealthResponse {
	ready: boolean;
	updating: boolean;
	compositionsCount: number;
	lastUpdated: string | null;
	sources: string[];
	errors: Array<{
		source: string;
		error: string;
	}>;
	error?: string;
}

class ApiService {
	async getAssetStatus(): Promise<AssetStatus> {
		const response = await fetch(`${API_BASE_URL}/assets/status`);
		if (!response.ok) {
			throw new Error(`Failed to get asset status: ${response.statusText}`);
		}
		const data = await response.json();
		if (!isAssetStatus(data)) {
			throw new ValidationError('Invalid asset status response', 'AssetStatus', data);
		}
		return data;
	}

	async updateAssets(): Promise<UpdateResult> {
		const response = await fetch(`${API_BASE_URL}/assets/update`, {
			method: 'POST',
		});
		if (!response.ok) {
			throw new Error(`Failed to update assets: ${response.statusText}`);
		}
		const data = await response.json();
		if (!isUpdateResult(data)) {
			throw new ValidationError('Invalid update result response', 'UpdateResult', data);
		}
		return data;
	}

	streamAssetUpdate(
		onProgress: (progress: DownloadProgress) => void,
		onComplete: (result: UpdateResult) => void,
		onError: (error: Error) => void
	): () => void {
		const eventSource = new EventSource(`${API_BASE_URL}/assets/update/stream`);

		eventSource.onopen = () => {
			console.log('SSE connection opened');
		};

		eventSource.onmessage = event => {
			try {
				const data = JSON.parse(event.data);

				switch (data.type) {
					case 'connected':
						console.log('Connected to update stream:', data.message);
						break;
					case 'progress':
						if (!isDownloadProgress(data.data)) {
							console.warn('Invalid progress data received:', data.data);
							onError(new ValidationError('Invalid progress data', 'DownloadProgress', data.data));
							return;
						}
						onProgress(data.data);
						break;
					case 'complete':
						onComplete(data.data);
						eventSource.close();
						break;
					case 'error':
						onError(new Error(data.data.error || 'Update failed'));
						eventSource.close();
						break;
					default:
						console.warn('Unknown SSE message type:', data.type);
				}
			} catch (err) {
				console.error('Failed to parse SSE message:', err);
				onError(new Error('Failed to parse server message'));
			}
		};

		eventSource.onerror = event => {
			console.error('SSE connection error:', event);
			onError(new Error('Connection to server lost'));
			eventSource.close();
		};

		// Return cleanup function
		return () => {
			eventSource.close();
		};
	}

	async getAssetData(): Promise<TFTData> {
		const response = await fetch(`${API_BASE_URL}/assets/data`);
		if (!response.ok) {
			throw new Error(`Failed to get asset data: ${response.statusText}`);
		}
		const data = await response.json();
		if (!isTFTData(data)) {
			throw new ValidationError('Invalid TFT data response', 'TFTData', data);
		}
		return data;
	}

	async getItems(): Promise<Record<string, TFTItem>> {
		const data = await this.getAssetData();
		return data.items;
	}

	async getChampions(): Promise<Record<string, TFTChampion>> {
		const data = await this.getAssetData();
		return data.champions;
	}

	async getTraits(): Promise<Record<string, TFTTrait>> {
		const data = await this.getAssetData();
		return data.traits;
	}

	async getAugments(): Promise<Record<string, TFTAugment>> {
		const data = await this.getAssetData();
		return data.augments;
	}

	async getImagePath(type: 'items' | 'champions' | 'traits' | 'augments', id: string): Promise<string | null> {
		const response = await fetch(`${API_BASE_URL}/assets/images/${type}/${id}`);
		if (!response.ok) {
			if (response.status === 404) {
				return null;
			}
			throw new Error(`Failed to get image path: ${response.statusText}`);
		}
		const data = await response.json();
		if (!isImagePathResponse(data)) {
			throw new ValidationError('Invalid image path response', 'ImagePathResponse', data);
		}
		return data.imagePath;
	}

	async checkHealth(): Promise<{ status: string; timestamp: string }> {
		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

		try {
			const response = await fetch(HEALTH_URL, {
				signal: controller.signal,
				headers: {
					'Content-Type': 'application/json',
				},
			});

			clearTimeout(timeoutId);

			if (!response.ok) {
				throw new Error(`Health check failed: ${response.statusText}`);
			}

			const data = await response.json();
			if (!isHealthResponse(data)) {
				throw new ValidationError('Invalid health response', 'HealthResponse', data);
			}
			return data;
		} catch (error) {
			clearTimeout(timeoutId);
			throw error;
		}
	}

	async getRecommendations(
		boardState: BoardState,
		maxResults: number = 5,
		minScore: number = 0
	): Promise<CompositionRecommendation[]> {
		const response = await fetch(`${API_BASE_URL}/recommendations`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({
				boardState,
				maxResults,
				minScore,
			}),
		});

		if (!response.ok) {
			throw new Error(`Failed to get recommendations: ${response.statusText}`);
		}

		const data: RecommendationResponse = await response.json();

		if (!data.success) {
			throw new Error(data.error || 'Failed to get recommendations');
		}

		return data.recommendations;
	}

	async getCompositionStats(): Promise<CompositionStats> {
		const response = await fetch(`${API_BASE_URL}/compositions/stats`);

		if (!response.ok) {
			throw new Error(`Failed to get composition stats: ${response.statusText}`);
		}

		const data: CompositionStatsResponse = await response.json();

		if (!data.success) {
			throw new Error(data.error || 'Failed to get composition stats');
		}

		return data.stats;
	}

	async refreshCompositions(): Promise<{ success: boolean; message?: string }> {
		try {
			const response = await fetch(`${API_BASE_URL}/compositions/refresh`, {
				method: 'POST',
			});

			if (!response.ok) {
				throw new Error(`Failed to refresh compositions: ${response.statusText}`);
			}

			const data = await response.json();
			return {
				success: data.success,
				message: data.success
					? `Refreshed ${data.result?.totalCompositions || 0} compositions`
					: data.error || 'Refresh failed',
			};
		} catch (error) {
			console.warn('Composition refresh request failed:', error);
			return {
				success: false,
				message: error instanceof Error ? error.message : 'Unknown error',
			};
		}
	}

	async getCompositionHealth(): Promise<CompositionHealthResponse> {
		const response = await fetch(`${API_BASE_URL}/compositions/health`);

		if (!response.ok) {
			throw new Error(`Failed to get composition health: ${response.statusText}`);
		}

		const data: CompositionHealthResponse = await response.json();
		return data;
	}

	async cleanupTempFiles(): Promise<{ success: boolean; message?: string }> {
		try {
			const response = await fetch(`${API_BASE_URL}/assets/cleanup`, {
				method: 'POST',
			});
			if (!response.ok) {
				throw new Error(`Failed to cleanup temp files: ${response.statusText}`);
			}
			const data = await response.json();
			return data;
		} catch (error) {
			console.warn('Temp cleanup request failed:', error);
			// Don't throw error for cleanup failures - they're not critical
			return { success: false, message: error instanceof Error ? error.message : 'Unknown error' };
		}
	}
}

export const apiService = new ApiService();
export type { AssetStatus, UpdateResult, CompositionStats, CompositionHealthResponse };
