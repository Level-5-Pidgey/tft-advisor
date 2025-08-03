import {createContext, useEffect, useState, type ReactNode, useCallback} from 'react';
import { apiService } from '../services/apiService';
import type {TFTData, DownloadProgress} from '../types/tft';
import { cleanupTempDirectories } from '../utils/tempCleanup';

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
    const [cancelController, setCancelController] = useState<AbortController | null>(null);
    const [stats, setStats] = useState({
        version: null as string | null,
        itemCount: 0,
        championCount: 0,
        lastUpdated: null as Date | null
    });

    // Check if backend is available
    const checkBackendHealth = async (): Promise<boolean> => {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout
            
            const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001'}${import.meta.env.VITE_API_HEALTH_ENDPOINT || '/health'}`, {
                signal: controller.signal,
                headers: {
                    'Content-Type': 'application/json',
                },
            });
            
            clearTimeout(timeoutId);
            
            if (!response.ok) {
                console.warn(`❌ Backend health check failed: ${response.status} ${response.statusText}. Make sure the server is running with 'bun run dev:server'`);
                return false;
            }
            
            const data = await response.json();
            console.log('✅ Backend health check successful:', data);
            return true;
        } catch (error) {
            if (error instanceof Error && error.name === 'AbortError') {
                console.warn('⏱️ Backend health check timed out after 5 seconds. Server may be starting up or not running.');
            } else {
                console.warn('❌ Backend health check failed. Server may not be running. Error:', error);
            }
            return false;
        }
    };

    const loadAssets = useCallback(async (forceUpdate = false) => {
        try {
            console.log('🚀 Starting asset loading process...');
            setLoading(true);
            setError(null);
            
            // Create abort controller for cancellation
            const controller = new AbortController();
            setCancelController(controller);

            // Report progress
            setProgress({
                downloaded: 0,
                total: 0,
                percentage: 10,
                stage: 'downloading',
                message: 'Checking backend connection...'
            });

            // Check if backend is available
            console.log('🔍 Checking backend health...');
            const backendAvailable = await checkBackendHealth();
            if (!backendAvailable) {
                throw new Error('Backend server is not available. Please ensure the backend server is running on the configured port. Run: bun run dev:server');
            }
            console.log('✅ Backend is healthy');

            setProgress({
                downloaded: 0,
                total: 0,
                percentage: 30,
                stage: 'downloading',
                message: 'Loading asset status...'
            });

            // Get current asset status
            console.log('📊 Getting asset status...');
            const status = await apiService.getAssetStatus();
            console.log('📊 Asset status:', status);

            // Check if operation was cancelled
            if (controller.signal.aborted) {
                return;
            }

            // If we need to update or assets aren't initialized
            if (forceUpdate || !status.initialized) {
                setProgress({
                    downloaded: 0,
                    total: 0,
                    percentage: 50,
                    stage: 'downloading',
                    message: 'Updating assets...'
                });

                console.log('🔄 Calling updateAssets...');
                const updateResult = await apiService.updateAssets();
                console.log('🔄 Update result:', updateResult);
                
                if (!updateResult.success) {
                    throw new Error(updateResult.error || 'Failed to update assets');
                }
            }

            setProgress({
                downloaded: 0,
                total: 0,
                percentage: 80,
                stage: 'downloading',
                message: 'Loading asset data...'
            });

            // Load the actual asset data
            const data = await apiService.getAssetData();
            const updatedStatus = await apiService.getAssetStatus();

            setAssets(data);
            setStats({
                version: updatedStatus.version,
                itemCount: updatedStatus.itemCount,
                championCount: updatedStatus.championCount,
                lastUpdated: updatedStatus.lastUpdated ? new Date(updatedStatus.lastUpdated) : null
            });

            setProgress({
                downloaded: 0,
                total: 0,
                percentage: 100,
                stage: 'complete',
                message: 'Assets loaded successfully!'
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
            setCancelController(null);
        }
    }, [loadingMode]);

    const retryAssets = useCallback(async () => {
        setError(null);
        await loadAssets(true);
    }, [loadAssets]);

    const cancelAssets = useCallback(() => {
        if (cancelController) {
            cancelController.abort();
            setLoading(false);
            setProgress(null);
            setCancelController(null);
        }
    }, [cancelController]);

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
            console.log('🧹 Cleaning up old temporary files...');
            const result = await cleanupTempDirectories('./temp', {
                maxAge: 24 * 60 * 60 * 1000, // 24 hours
                keepLatest: 2, // Keep latest 2 directories
                dryRun: false
            });
            
            if (result.deletedDirectories.length > 0) {
                console.log(`✅ Cleanup complete: removed ${result.deletedDirectories.length} old directories`);
            } else {
                console.log('✅ No cleanup needed');
            }
            
            if (result.errors.length > 0) {
                console.warn('⚠️ Some cleanup errors occurred:', result.errors);
            }
        } catch (error) {
            console.warn('⚠️ Temp cleanup failed:', error);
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
            if (cancelController) {
                cancelController.abort();
            }
        };
    }, []); // Remove dependencies to prevent re-runs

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
        setLoadingMode
    };

    return (
        <AssetContext.Provider value={value}>
            {children}
        </AssetContext.Provider>
    );
}