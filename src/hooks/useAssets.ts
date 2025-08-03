import { useCallback, useEffect, useState } from 'react';
import { getAssetManager } from '../services/assetManager';
import type {DownloadProgress, TFTData} from "../types/tft.ts";

interface UseAssetsReturn {
    assets: TFTData | null;
    loading: boolean;
    error: Error | null;
    progress: DownloadProgress | null;
    refresh: () => Promise<void>;
    checkForUpdates: () => Promise<{ 
        hasUpdate: boolean; 
        currentVersion: string; 
        cachedVersion: string | null; 
    }>;
    stats: {
        version: string | null;
        itemCount: number;
        championCount: number;
        traitCount: number;
        augmentCount: number;
        lastUpdated: Date | null;
    };
}

export function useAssets(): UseAssetsReturn {
    const [assets, setAssets] = useState<TFTData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);
    const [progress, setProgress] = useState<DownloadProgress | null>(null);
    const [stats, setStats] = useState({
        version: null as string | null,
        itemCount: 0,
        championCount: 0,
        traitCount: 0,
        augmentCount: 0,
        lastUpdated: null as Date | null,
    });

    const assetManager = getAssetManager({
        cacheDirectory: './src/assets/extracted',
        enableProgressTracking: true
    }, (progress) => {
        setProgress(progress);
    });

    const loadAssets = useCallback(async (forceUpdate = false) => {
        try {
            setLoading(true);
            setError(null);

            const result = forceUpdate
                ? await assetManager.updateAssets(true)
                : await assetManager.initialize();

            if (result.success) {
                const data = await assetManager.getAssets();
                const assetStats = await assetManager.getAssetStats();

                setAssets(data);
                setStats({
                    version: assetStats.version,
                    itemCount: assetStats.itemCount,
                    championCount: assetStats.championCount,
                    traitCount: assetStats.traitCount,
                    augmentCount: assetStats.augmentCount,
                    lastUpdated: assetStats.lastUpdated,
                })
            } else {
                setError(result.error ?? null)
            }
        } catch (err) {
            setError(err instanceof Error ? err : new Error('unknown error'));
        } finally {
            setLoading(false);
            setProgress(null);
        }
    }, [assetManager]);
    
    const refresh = useCallback(() => loadAssets(true), [loadAssets]);
    
    const checkForUpdates = useCallback(async () => {
        return await assetManager.checkForUpdates();
    }, [assetManager]);
    
    useEffect(() => {
        loadAssets();
    }, [loadAssets]);
    
    return {
        assets,
        loading,
        error,
        progress,
        refresh,
        checkForUpdates,
        stats
    }
}