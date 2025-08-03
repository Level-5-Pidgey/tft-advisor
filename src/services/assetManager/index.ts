import { 
  AssetCache, 
  AssetManagerConfig, 
  AssetUpdateResult, 
  DownloadProgress,
  AssetManagerError,
  TFTData,
  TFTItem,
  TFTChampion,
  TFTTrait,
  TFTAugment
} from '../../types/tft';
import { FileUtils } from '../../utils/fileUtils';
import { VersionChecker } from './versionChecker';
import { AssetDownloader } from './assetDownloader';
import { AssetParser } from './assetParser';
import { AssetOrganizer } from './assetOrganizer';

export class AssetManager {
  private versionChecker: VersionChecker;
  private downloader: AssetDownloader;
  private parser: AssetParser;
  private organizer: AssetOrganizer;
  private config: AssetManagerConfig;
  private cache: AssetCache | null = null;
  
  // Stage allocation percentages (total should be 100)
  private readonly stageAllocations = {
    connecting: { start: 0, range: 5 },    // 0-5%
    downloading: { start: 5, range: 60 },  // 5-65% 
    extracting: { start: 65, range: 25 },  // 65-90%
    processing: { start: 90, range: 10 },  // 90-100%
    complete: { start: 100, range: 0 }     // 100%
  };

  constructor(
    config: Partial<AssetManagerConfig> = {},
    private onProgress?: (progress: DownloadProgress) => void
  ) {
    this.config = {
      cacheDirectory: FileUtils.joinPath(process.cwd(), 'public', 'assets'),
      versionsUrl: 'https://ddragon.leagueoflegends.com/api/versions.json',
      tarballBaseUrl: 'https://ddragon.leagueoflegends.com/cdn',
      retryAttempts: 3,
      retryDelay: 1000,
      enableProgressTracking: true,
      ...config
    };

    this.versionChecker = new VersionChecker(this.config.cacheDirectory);
    this.downloader = new AssetDownloader(this.createStageProgressHandler('downloading'));
    this.parser = new AssetParser(this.createStageProgressHandler('processing'));
    this.organizer = new AssetOrganizer(this.config.cacheDirectory, this.createStageProgressHandler('processing'));
  }

  async initialize(): Promise<AssetUpdateResult> {
    try {
      this.reportProgress({
        downloaded: 0,
        total: 0,
        percentage: 0,
        stage: 'connecting',
        message: 'Initializing Asset Manager...'
      });

      // Create cache directory and cleanup old temp files
      await FileUtils.ensureDirectory(this.config.cacheDirectory);
      await FileUtils.cleanupTempDirectories(24); // Cleanup temp dirs older than 24 hours

      // Try to load existing cache first
      const existingCache = await this.organizer.loadCachedAssets();
      
      if (existingCache && await this.organizer.validateCache(existingCache)) {
        console.info(`Found cached assets for version ${existingCache.version}`);
        
        // Check if cached version is current
        try {
          const currentVersion = await this.versionChecker.getCurrentVersion();
          
          if (existingCache.version === currentVersion) {
            // Cache is current, use it
            this.cache = existingCache;
            console.info(`Cache is up-to-date (version ${currentVersion}), using cached assets`);
            
            // Update version info to mark as latest
            await this.versionChecker.saveCachedVersion(currentVersion, true);
            
            return {
              success: true,
              version: existingCache.version,
              fromCache: true
            };
          } else {
            console.info(`Cache version ${existingCache.version} is outdated, current version is ${currentVersion}`);
            // Fall through to download new assets
          }
        } catch (error) {
          console.warn('Failed to check current version, using cached assets as fallback:', error);
          // Use cached assets as fallback if we can't check current version
          this.cache = existingCache;
          
          // Check for updates in background (don't block initialization)
          this.checkForUpdatesBackground();
          
          return {
            success: true,
            version: existingCache.version,
            fromCache: true,
            error: error instanceof Error ? error : undefined
          };
        }
      }

      // No valid cache, need to download
      return await this.updateAssets();

    } catch (error) {
      console.error('Failed to initialize Asset Manager:', error);
      
      // Try to use any existing cache as fallback
      const fallbackCache = await this.organizer.loadCachedAssets();
      if (fallbackCache) {
        this.cache = fallbackCache;
        console.warn('Using potentially invalid cache as fallback');
        return {
          success: true,
          version: fallbackCache.version,
          fromCache: true,
          error: error instanceof Error ? error : undefined
        };
      }

      return {
        success: false,
        error: error instanceof Error ? error : undefined,
        fromCache: false
      };
    }
  }

  async updateAssets(forceUpdate: boolean = false, progressCallback?: (progress: DownloadProgress) => void): Promise<AssetUpdateResult> {
    let tempDir: string | null = null;

    try {
      // Get current version first to avoid duplicate API calls
      const currentVersion = await this.versionChecker.getCurrentVersion();
      console.log(`Current version from Riot API: ${currentVersion}`);
      
      // Check if update is needed
      if (!forceUpdate) {
        // Check if we have cached assets for this exact version
        const existingCache = await this.organizer.loadCachedAssets();
        
        if (existingCache && await this.organizer.validateCache(existingCache)) {
          console.log(`Found valid cached assets for version ${existingCache.version}`);
          
          // Compare versions - if they match, we're up to date
          if (existingCache.version === currentVersion) {
            console.log(`Cache is up-to-date (version ${currentVersion}), using existing cache`);
            this.cache = existingCache;
            
            // Update version info to mark as latest
            await this.versionChecker.saveCachedVersion(currentVersion, true);
            
            return {
              success: true,
              version: existingCache.version,
              fromCache: true
            };
          } else {
            console.log(`Update available: ${existingCache.version} -> ${currentVersion}, proceeding with download`);
          }
        } else {
          console.log('No valid cache found, proceeding with download');
        }
      }

      console.info(`Updating assets to version ${currentVersion}`);

      // Set up extraction progress handler with callback
      this.downloader.setExtractionProgressHandler(this.createStageProgressHandler('extracting', progressCallback));
      
      // Create downloader with progress callback for this update
      const downloaderWithCallback = new AssetDownloader(this.createStageProgressHandler('downloading', progressCallback));
      downloaderWithCallback.setExtractionProgressHandler(this.createStageProgressHandler('extracting', progressCallback));
      
      // Download and extract assets (handled by stage progress handlers)
      tempDir = await downloaderWithCallback.downloadAndExtractAssets(currentVersion);

      // Validate extracted assets
      if (!(await downloaderWithCallback.validateExtractedAssets(tempDir, currentVersion))) {
        throw new AssetManagerError('Downloaded assets failed validation', 'VALIDATION_ERROR');
      }

      // Parse assets (progress handled by parser's stage progress handler)
      const parserWithCallback = new AssetParser(this.createStageProgressHandler('processing', progressCallback));
      const parsedData = await parserWithCallback.parseAssets(tempDir, currentVersion);

      // Validate parsed data
      if (!(await parserWithCallback.validateParsedData(parsedData))) {
        throw new AssetManagerError('Parsed data failed validation', 'VALIDATION_ERROR');
      }

      // Clean up old assets before organizing new ones
      await this.organizer.cleanupOldAssets();

      // Organize and cache assets (progress handled by organizer's stage progress handler)
      const organizerWithCallback = new AssetOrganizer(this.config.cacheDirectory, this.createStageProgressHandler('processing', progressCallback));
      const cache = await organizerWithCallback.organizeAssets(parsedData, tempDir);

      // Validate final cache
      if (!(await organizerWithCallback.validateCache(cache))) {
        throw new AssetManagerError('Final cache failed validation', 'VALIDATION_ERROR');
      }

      // Save version info
      await this.versionChecker.saveCachedVersion(currentVersion, true);

      // Update internal cache
      this.cache = cache;

      this.reportProgress({
        downloaded: 0,
        total: 0,
        percentage: 100,
        stage: 'complete',
        message: `Assets updated successfully to version ${currentVersion}`
      }, progressCallback);

      const result: AssetUpdateResult = {
        success: true,
        version: currentVersion,
        fromCache: false,
        downloadedFiles: [
          'items.json', 'champions.json', 'traits.json', 'augments.json',
          'item images', 'champion images', 'trait images', 'augment images'
        ]
      };

      console.info('Asset update completed successfully:', result);
      return result;

    } catch (error) {
      console.error('Asset update failed:', error);

      // Try to use existing cache as fallback
      if (!forceUpdate) {
        const fallbackCache = await this.organizer.loadCachedAssets();
        if (fallbackCache) {
          this.cache = fallbackCache;
          console.warn('Using existing cache due to update failure');
          return {
            success: true,
            version: fallbackCache.version,
            fromCache: true,
            error: error instanceof Error ? error : undefined
          };
        }
      }

      return {
        success: false,
        error: error instanceof Error ? error : undefined,
        fromCache: false
      };

    } finally {
      // Cleanup temp directory after processing is complete
      if (tempDir) {
        await this.downloader.cleanupAfterProcessing(tempDir).catch(console.warn);
      }
    }
  }

  async checkForUpdates(): Promise<{
    hasUpdate: boolean;
    currentVersion: string;
    cachedVersion: string | null;
  }> {
    return await this.versionChecker.checkForUpdates();
  }

  async getAssets(): Promise<TFTData | null> {
    if (!this.cache) {
      console.warn('No assets available, initializing...');
      const result = await this.initialize();
      if (!result.success) {
        return null;
      }
    }

    return this.cache?.data || null;
  }

  async getItems(): Promise<Record<string, TFTItem> | null> {
    const assets = await this.getAssets();
    return assets?.items || null;
  }

  async getChampions(): Promise<Record<string, TFTChampion> | null> {
    const assets = await this.getAssets();
    return assets?.champions || null;
  }

  async getTraits(): Promise<Record<string, TFTTrait> | null> {
    const assets = await this.getAssets();
    return assets?.traits || null;
  }

  async getAugments(): Promise<Record<string, TFTAugment> | null> {
    const assets = await this.getAssets();
    return assets?.augments || null;
  }

  async getImagePath(type: 'items' | 'champions' | 'traits' | 'augments', id: string): Promise<string | null> {
    if (!this.cache) {
      await this.initialize();
    }

    return this.cache?.imagePaths[type]?.[id] || null;
  }

  async getAssetStats(): Promise<{
    version: string | null;
    lastUpdated: Date | null;
    itemCount: number;
    championCount: number;
    traitCount: number;
    augmentCount: number;
    cacheSize: string;
    isValid: boolean;
  }> {
    const stats = await this.organizer.getCacheStats();
    const isValid = this.cache ? await this.organizer.validateCache(this.cache) : false;

    return {
      ...stats,
      isValid
    };
  }

  async clearCache(): Promise<void> {
    try {
      await this.organizer.cleanupOldAssets();
      
      // Clear version cache
      const versionFile = FileUtils.joinPath(this.config.cacheDirectory, 'version.json');
      if (await FileUtils.pathExists(versionFile)) {
        await FileUtils.deleteDirectory(FileUtils.joinPath(this.config.cacheDirectory, 'version.json'));
      }

      // Clear cache file
      const cacheFile = FileUtils.joinPath(this.config.cacheDirectory, 'tft-cache.json');
      if (await FileUtils.pathExists(cacheFile)) {
        await FileUtils.deleteDirectory(FileUtils.joinPath(this.config.cacheDirectory, 'tft-cache.json'));
      }

      this.cache = null;
      console.info('Asset cache cleared successfully');

    } catch (error) {
      throw new AssetManagerError(
        `Failed to clear cache: ${error instanceof Error ? error.message : String(error)}`,
        'CACHE_CLEAR_ERROR'
      );
    }
  }

  isInitialized(): boolean {
    return this.cache !== null;
  }

  getCurrentVersion(): string | null {
    return this.cache?.version || null;
  }

  getLastUpdated(): Date | null {
    return this.cache?.lastUpdated || null;
  }

  private async checkForUpdatesBackground(): Promise<void> {
    try {
      const updateCheck = await this.versionChecker.checkForUpdates();
      if (updateCheck.hasUpdate) {
        console.info(`New TFT version available: ${updateCheck.currentVersion} (current: ${updateCheck.cachedVersion})`);
        // Note: In a real app, you might want to show a notification to the user
        // or trigger an automatic background update
      }
    } catch (error) {
      console.warn('Background update check failed:', error);
    }
  }

  private createStageProgressHandler(stage: DownloadProgress['stage'], callback?: (progress: DownloadProgress) => void) {
    return (progress: DownloadProgress) => {
      // Map stage progress to overall progress
      const allocation = this.stageAllocations[stage];
      const stagePercentage = Math.min(100, Math.max(0, progress.percentage));
      const overallPercentage = allocation.start + (stagePercentage * allocation.range) / 100;
      
      this.reportProgress({
        ...progress,
        stage,
        percentage: Math.round(overallPercentage)
      }, callback);
    };
  }
  
  private reportProgress(progress: DownloadProgress, callback?: (progress: DownloadProgress) => void): void {
    if (this.config.enableProgressTracking) {
      // Use provided callback first, then fallback to instance callback
      if (callback) {
        callback(progress);
      } else if (this.onProgress) {
        this.onProgress(progress);
      }
    }
  }

  async estimateUpdateSize(version?: string): Promise<number | null> {
    try {
      const targetVersion = version || await this.versionChecker.getCurrentVersion();
      return await this.downloader.estimateDownloadSize(targetVersion);
    } catch (error) {
      console.warn('Failed to estimate update size:', error);
      return null;
    }
  }

  async getConfig(): Promise<AssetManagerConfig> {
    return { ...this.config };
  }

  async updateConfig(newConfig: Partial<AssetManagerConfig>): Promise<void> {
    this.config = { ...this.config, ...newConfig };
    
    // Update component configs
    this.versionChecker = new VersionChecker(this.config.cacheDirectory);
    this.downloader = new AssetDownloader(this.onProgress);
    this.organizer = new AssetOrganizer(this.config.cacheDirectory, this.onProgress);
  }
}

// Export a default instance for easy use
let defaultAssetManager: AssetManager | null = null;

export function getAssetManager(
  config?: Partial<AssetManagerConfig>,
  onProgress?: (progress: DownloadProgress) => void
): AssetManager {
  if (!defaultAssetManager) {
    defaultAssetManager = new AssetManager(config, onProgress);
  }
  return defaultAssetManager;
}

export function resetAssetManager(): void {
  defaultAssetManager = null;
}

export * from './versionChecker';
export * from './assetDownloader';
export * from './assetParser';
export * from './assetOrganizer';