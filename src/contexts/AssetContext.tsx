import { createContext, useEffect, useState, useRef, type ReactNode, useCallback } from 'react';
import { apiService } from '../services/apiService';
import { initializeAssetLookup } from '../utils/assetLookup';
import type { TFTData, DownloadProgress } from '../types/tft';

interface AssetContextType {
	assets: TFTData | null;
	loading: boolean;
	error: Error | null;
	progress: DownloadProgress | null;
	refresh: () => Promise<void>;
	retry: () => Promise<void>;
	cancel: () => void;
	getItemImagePath: (itemId: string) => Promise<string | null>;
	getChampionImagePath: (championId: string) => Promise<string | null>;
	getAugmentImagePath: (augmentId: string) => Promise<string | null>;
	getTraitImagePath: (traitId: string) => Promise<string | null>;
	stats: {
		version: string | null;
		itemCount: number;
		championCount: number;
		lastUpdated: Date | null;
	};
	loadingMode: 'overlay' | 'minimal' | 'hidden';
	setLoadingMode: (mode: 'overlay' | 'minimal' | 'hidden') => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export const AssetContext = createContext<AssetContextType | undefined>(undefined);

interface AssetProviderProps {
	children: ReactNode;
}

export function AssetProvider({ children }: AssetProviderProps) {
	const [assets, setAssets] = useState<TFTData | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<Error | null>(null);
	const [progress, setProgress] = useState<DownloadProgress | null>(null);
	const [loadingMode, setLoadingMode] = useState<'overlay' | 'minimal' | 'hidden'>('overlay');
	const cancelControllerRef = useRef<AbortController | null>(null);
	const [stats, setStats] = useState({
		version: null as string | null,
		itemCount: 0,
		championCount: 0,
		lastUpdated: null as Date | null,
	});

	const loadAssets = useCallback(
		async (forceUpdate = false) => {
			try {
				console.log('🚀 Starting asset loading process...');
				setLoading(true);
				setError(null);

				// Create abort controller for cancellation
				const controller = new AbortController();
				cancelControllerRef.current = controller;

				// Report progress
				setProgress({
					downloaded: 0,
					total: 0,
					percentage: 10,
					stage: 'downloading',
					message: 'Checking backend connection...',
				});

				setProgress({
					downloaded: 0,
					total: 0,
					percentage: 30,
					stage: 'downloading',
					message: 'Loading asset status...',
				});

				// Get current asset status
				console.log('📊 Getting asset status...');
				const status = await apiService.getAssetStatus();
				console.log('📊 Asset status:', status);

				// Check if operation was cancelled
				if (controller.signal.aborted) {
					return;
				}

				// If server is already updating, connect to SSE stream to show progress
				if (status.isUpdating) {
					console.log('🔄 Server is already updating assets, connecting to stream...');

					await new Promise<void>((resolve, reject) => {
						const cleanupStream = apiService.streamAssetUpdate(
							progress => {
								// Check if operation was cancelled
								if (controller.signal.aborted) {
									return;
								}
								console.log('📊 Progress update:', progress);
								setProgress(progress);
							},
							result => {
								console.log('✅ Update completed:', result);
								if (result.success) {
									resolve();
								} else {
									reject(new Error(result.error || 'Update failed'));
								}
							},
							error => {
								console.error('❌ Update error:', error);
								reject(error);
							}
						);

						// Store cleanup function for cancellation
						controller.signal.addEventListener('abort', () => {
							cleanupStream();
							reject(new Error('Update cancelled'));
						});
					});
				}
				// If we need to update or assets aren't initialized
				else if (forceUpdate || !status.initialized) {
					setProgress({
						downloaded: 0,
						total: 0,
						percentage: 5,
						stage: 'connecting',
						message: 'Starting asset update...',
					});

					console.log('🔄 Starting streaming asset update...');

					// Use streaming API for real-time progress
					await new Promise<void>((resolve, reject) => {
						const cleanupStream = apiService.streamAssetUpdate(
							progress => {
								// Check if operation was cancelled
								if (controller.signal.aborted) {
									return;
								}

								console.log('📊 Progress update:', progress);
								setProgress(progress);
							},
							result => {
								console.log('✅ Update completed:', result);
								if (result.success) {
									resolve();
								} else {
									reject(new Error(result.error || 'Update failed'));
								}
							},
							error => {
								console.error('❌ Update error:', error);
								reject(error);
							}
						);

						// Store cleanup function for cancellation
						controller.signal.addEventListener('abort', () => {
							cleanupStream();
							reject(new Error('Update cancelled'));
						});
					});
				}

				setProgress({
					downloaded: 0,
					total: 0,
					percentage: 80,
					stage: 'downloading',
					message: 'Loading asset data...',
				});

				// Load the actual asset data
				const data = await apiService.getAssetData();
				const updatedStatus = await apiService.getAssetStatus();

				setAssets(data);

				// Initialize efficient lookup maps
				initializeAssetLookup(data);

				setStats({
					version: updatedStatus.version,
					itemCount: updatedStatus.itemCount,
					championCount: updatedStatus.championCount,
					lastUpdated: updatedStatus.lastUpdated ? new Date(updatedStatus.lastUpdated) : null,
				});

				setProgress({
					downloaded: 0,
					total: 0,
					percentage: 100,
					stage: 'complete',
					message: 'Assets loaded successfully!',
				});

				// Auto-switch to minimal mode after successful load if currently in overlay mode
				if (loadingMode === 'overlay') {
					setLoadingMode('hidden');
				}
			} catch (err) {
				if (err instanceof Error && err.name === 'AbortError') {
					// Operation was cancelled, don't set error
					return;
				}

				// Create a more descriptive error
				let errorMessage = 'Failed to load assets';
				if (err instanceof Error) {
					errorMessage = err.message;
				} else if (typeof err === 'string') {
					errorMessage = err;
				} else if (err && typeof err === 'object' && 'toString' in err) {
					errorMessage = err.toString();
				}

				setError(new Error(errorMessage));
			} finally {
				setLoading(false);
				setProgress(null);
				cancelControllerRef.current = null;
			}
		},
		[loadingMode]
	);

	const retryAssets = useCallback(async () => {
		setError(null);
		await loadAssets(true);
	}, [loadAssets]);

	const cancelAssets = useCallback(() => {
		if (cancelControllerRef.current) {
			cancelControllerRef.current.abort();
			setLoading(false);
			setProgress(null);
			cancelControllerRef.current = null;
		}
	}, []);

	const getItemImagePath = async (itemId: string) => {
		return await apiService.getImagePath('items', itemId);
	};

	const getChampionImagePath = async (championId: string) => {
		return await apiService.getImagePath('champions', championId);
	};

	const getAugmentImagePath = async (augmentId: string) => {
		return await apiService.getImagePath('augments', augmentId);
	};

	const getTraitImagePath = async (traitId: string) => {
		return await apiService.getImagePath('traits', traitId);
	};

	const cleanupOldTempFiles = useCallback(async () => {
		try {
			console.log('🧹 Requesting server to clean up old temporary files...');
			// Request server to handle cleanup since it has filesystem access
			await apiService.cleanupTempFiles();
			console.log('✅ Server cleanup request completed');
		} catch (error) {
			console.warn('⚠️ Server temp cleanup request failed:', error);
		}
	}, []);

	useEffect(() => {
		let mounted = true;

		const initializeAssets = async () => {
			if (mounted) {
				// Clean up old temp files before loading assets
				await cleanupOldTempFiles();
				await loadAssets();
			}
		};

		initializeAssets();

		// Cleanup function to cancel any ongoing requests when component unmounts
		return () => {
			mounted = false;
			if (cancelControllerRef.current) {
				cancelControllerRef.current.abort();
			}
		};
	}, [cleanupOldTempFiles, loadAssets]); // Remove cancelController to prevent infinite loop

	const value: AssetContextType = {
		assets,
		loading,
		error,
		progress,
		refresh: () => loadAssets(true),
		retry: retryAssets,
		cancel: cancelAssets,
		getItemImagePath,
		getChampionImagePath,
		getAugmentImagePath,
		getTraitImagePath,
		stats,
		loadingMode,
		setLoadingMode,
	};

	return <AssetContext.Provider value={value}>{children}</AssetContext.Provider>;
}
