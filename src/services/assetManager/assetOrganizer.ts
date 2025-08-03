import type { 
  TFTData, 
  AssetCache, 
  DownloadProgress, 
  TFTItem,
  TFTChampion,
  TFTTrait,
  TFTAugment
} from '../../types/tft';
import { AssetManagerError } from '../../types/tft';
import { FileUtils } from '../../utils/fileUtils';

// Generic interface for entities that have images
interface EntityWithImage {
  id: string;
  name: string;
  image: {
    full: string;
    sprite: string;
    group: string;
    x: number;
    y: number;
    w: number;
    h: number;
  };
  localImagePath?: string;
}

export class AssetOrganizer {
  private static readonly CACHE_FILE = 'tft-cache.json';
  private static readonly IMAGE_DIRS = {
    items: 'items',
    champions: 'champions', 
    traits: 'traits',
    augments: 'augments'
  } as const;

  constructor(
    private cacheDirectory: string,
    private onProgress?: (progress: DownloadProgress) => void
  ) {}

  async organizeAssets(data: TFTData, extractedDir: string): Promise<AssetCache> {
    this.reportProgress({
      downloaded: 0,
      total: 4,
      percentage: 0,
      stage: 'processing',
      message: 'Starting asset organization...'
    });

    try {
      // Create directory structure
      await this.createDirectoryStructure();

      // Copy and organize images
      const imagePaths = await Promise.all([
        this.organizeItemImages(data.items, extractedDir),
        this.organizeChampionImages(data.champions, extractedDir),
        this.organizeTraitImages(data.traits, extractedDir),
        this.organizeAugmentImages(data.augments, extractedDir)
      ]);

      // Create asset cache
      const cache: AssetCache = {
        version: data.version,
        lastUpdated: new Date(),
        data: {
          ...data,
          // Update data with local image paths
          items: this.updateItemsWithLocalPaths(data.items, imagePaths[0]),
          champions: this.updateChampionsWithLocalPaths(data.champions, imagePaths[1]),
          traits: this.updateTraitsWithLocalPaths(data.traits, imagePaths[2]),
          augments: this.updateAugmentsWithLocalPaths(data.augments, imagePaths[3])
        },
        imagePaths: {
          items: imagePaths[0],
          champions: imagePaths[1],
          traits: imagePaths[2],
          augments: imagePaths[3]
        }
      };

      // Save cache to disk
      await this.saveCacheFile(cache);

      this.reportProgress({
        downloaded: 4,
        total: 4,
        percentage: 100,
        stage: 'processing',
        message: 'Asset organization completed'
      });

      return cache;

    } catch (error) {
      throw new AssetManagerError(
        `Failed to organize assets: ${error instanceof Error ? error.message : String(error)}`,
        'ORGANIZATION_ERROR'
      );
    }
  }

  private async createDirectoryStructure(): Promise<void> {
    const dirs = [
      FileUtils.joinPath(this.cacheDirectory, AssetOrganizer.IMAGE_DIRS.items),
      FileUtils.joinPath(this.cacheDirectory, AssetOrganizer.IMAGE_DIRS.champions),
      FileUtils.joinPath(this.cacheDirectory, AssetOrganizer.IMAGE_DIRS.traits),
      FileUtils.joinPath(this.cacheDirectory, AssetOrganizer.IMAGE_DIRS.augments)
    ];
    
    console.log('Creating directory structure:');
    console.log('Cache directory:', this.cacheDirectory);
    console.log('Directories to create:', dirs);
    
    await Promise.all(dirs.map(dir => FileUtils.ensureDirectory(dir)));
  }

  private async organizeItemImages(
    items: Record<string, TFTItem>,
    extractedDir: string
  ): Promise<Record<string, string>> {
    this.reportProgress({
      downloaded: 1,
      total: 4,
      percentage: 25,
      stage: 'processing',
      message: 'Organizing item images...'
    });

    const sourceDir = FileUtils.joinPath(extractedDir, 'img', 'tft-item');
    const targetDir = FileUtils.joinPath(this.cacheDirectory, AssetOrganizer.IMAGE_DIRS.items);
    
    console.log('organizeItemImages paths:');
    console.log('  cacheDirectory:', this.cacheDirectory);
    console.log('  IMAGE_DIRS.items:', AssetOrganizer.IMAGE_DIRS.items);
    console.log('  targetDir:', targetDir);
    
    return this.copyImages(items, sourceDir, targetDir);
  }

  private async organizeChampionImages(
    champions: Record<string, TFTChampion>,
    extractedDir: string
  ): Promise<Record<string, string>> {
    this.reportProgress({
      downloaded: 2,
      total: 4,
      percentage: 50,
      stage: 'processing',
      message: 'Organizing champion images...'
    });

    const sourceDir = FileUtils.joinPath(extractedDir, 'img', 'tft-champion');
    const targetDir = FileUtils.joinPath(this.cacheDirectory, AssetOrganizer.IMAGE_DIRS.champions);
    
    return this.copyImages(champions, sourceDir, targetDir);
  }

  private async organizeTraitImages(
    traits: Record<string, TFTTrait>,
    extractedDir: string
  ): Promise<Record<string, string>> {
    this.reportProgress({
      downloaded: 3,
      total: 4,
      percentage: 75,
      stage: 'processing',
      message: 'Organizing trait images...'
    });

    const sourceDir = FileUtils.joinPath(extractedDir, 'img', 'tft-trait');
    const targetDir = FileUtils.joinPath(this.cacheDirectory, AssetOrganizer.IMAGE_DIRS.traits);
    
    return this.copyImages(traits, sourceDir, targetDir);
  }

  private async organizeAugmentImages(
    augments: Record<string, TFTAugment>,
    extractedDir: string
  ): Promise<Record<string, string>> {
    this.reportProgress({
      downloaded: 4,
      total: 4,
      percentage: 100,
      stage: 'processing',
      message: 'Organizing augment images...'
    });

    // Augments might use trait images or have their own directory
    const possibleSourceDirs = [
      FileUtils.joinPath(extractedDir, 'img', 'tft-augment'),
      FileUtils.joinPath(extractedDir, 'img', 'tft-trait') // Fallback
    ];

    const targetDir = FileUtils.joinPath(this.cacheDirectory, AssetOrganizer.IMAGE_DIRS.augments);
    
    for (const sourceDir of possibleSourceDirs) {
      if (await FileUtils.pathExists(sourceDir)) {
        return this.copyImages(augments, sourceDir, targetDir);
      }
    }

    // If no source directory found, return empty mapping
    console.warn('No augment images directory found');
    return {};
  }

  private async copyImages(
    entities: Record<string, EntityWithImage>,
    sourceDir: string,
    targetDir: string
  ): Promise<Record<string, string>> {
    const imagePaths: Record<string, string> = {};

    if (!(await FileUtils.pathExists(sourceDir))) {
      console.warn(`Source directory not found: ${sourceDir}`);
      return imagePaths;
    }

    for (const [id, entity] of Object.entries(entities)) {
      if (!entity.image || !entity.image.full) {
        continue;
      }

      const sourceFile = FileUtils.joinPath(sourceDir, entity.image.full);
      const targetFile = FileUtils.joinPath(targetDir, entity.image.full);

      try {
        if (await FileUtils.pathExists(sourceFile)) {
          await FileUtils.copyFile(sourceFile, targetFile, { overwrite: true });
          imagePaths[id] = targetFile;
        } else {
          console.warn(`Image file not found: ${sourceFile}`);
        }
      } catch (error) {
        console.warn(`Failed to copy image ${sourceFile} to ${targetFile}:`, error);
      }
    }

    return imagePaths;
  }

  private updateItemsWithLocalPaths(
    items: Record<string, TFTItem>,
    imagePaths: Record<string, string>
  ): Record<string, TFTItem> {
    const updatedItems = { ...items };
    
    for (const [id, item] of Object.entries(updatedItems)) {
      if (imagePaths[id]) {
        updatedItems[id] = {
          ...item,
          localImagePath: imagePaths[id]
        };
      }
    }

    return updatedItems;
  }

  private updateChampionsWithLocalPaths(
    champions: Record<string, TFTChampion>,
    imagePaths: Record<string, string>
  ): Record<string, TFTChampion> {
    const updatedChampions = { ...champions };
    
    for (const [id, champion] of Object.entries(updatedChampions)) {
      if (imagePaths[id]) {
        updatedChampions[id] = {
          ...champion,
          localImagePath: imagePaths[id]
        };
      }
    }

    return updatedChampions;
  }

  private updateTraitsWithLocalPaths(
    traits: Record<string, TFTTrait>,
    imagePaths: Record<string, string>
  ): Record<string, TFTTrait> {
    const updatedTraits = { ...traits };
    
    for (const [id, trait] of Object.entries(updatedTraits)) {
      if (imagePaths[id]) {
        updatedTraits[id] = {
          ...trait,
          localImagePath: imagePaths[id]
        };
      }
    }

    return updatedTraits;
  }

  private updateAugmentsWithLocalPaths(
    augments: Record<string, TFTAugment>,
    imagePaths: Record<string, string>
  ): Record<string, TFTAugment> {
    const updatedAugments = { ...augments };
    
    for (const [id, augment] of Object.entries(updatedAugments)) {
      if (imagePaths[id]) {
        updatedAugments[id] = {
          ...augment,
          localImagePath: imagePaths[id]
        };
      }
    }

    return updatedAugments;
  }

  async loadCachedAssets(): Promise<AssetCache | null> {
    try {
      const cacheFile = FileUtils.joinPath(this.cacheDirectory, AssetOrganizer.CACHE_FILE);
      const cachedData = await FileUtils.readJsonFile<{
        version: string;
        lastUpdated: string;
        data: TFTData;
        imagePaths: {
          items: Record<string, string>;
          champions: Record<string, string>;
          traits: Record<string, string>;
          augments: Record<string, string>;
        };
      }>(cacheFile);

      if (!cachedData) {
        return null;
      }

      return {
        version: cachedData.version,
        lastUpdated: new Date(cachedData.lastUpdated),
        data: cachedData.data,
        imagePaths: cachedData.imagePaths
      };

    } catch (error) {
      console.warn('Failed to load cached assets:', error);
      return null;
    }
  }

  private async saveCacheFile(cache: AssetCache): Promise<void> {
    const cacheFile = FileUtils.joinPath(this.cacheDirectory, AssetOrganizer.CACHE_FILE);
    
    const serializableCache = {
      version: cache.version,
      lastUpdated: cache.lastUpdated.toISOString(),
      data: cache.data,
      imagePaths: cache.imagePaths
    };

    await FileUtils.writeJsonFile(cacheFile, serializableCache);
  }

  async cleanupOldAssets(): Promise<void> {
    try {
      const requiredDirs = Object.values(AssetOrganizer.IMAGE_DIRS);
      
      for (const dir of requiredDirs) {
        const dirPath = FileUtils.joinPath(this.cacheDirectory, dir);
        if (await FileUtils.pathExists(dirPath)) {
          await FileUtils.deleteDirectory(dirPath);
        }
      }
      console.info('Cleaned up old assets');
    } catch (error) {
      console.warn('Failed to cleanup old assets:', error);
    }
  }

  async validateCache(cache: AssetCache): Promise<boolean> {
    try {
      // Check if cache file exists
      const cacheFile = FileUtils.joinPath(this.cacheDirectory, AssetOrganizer.CACHE_FILE);
      if (!(await FileUtils.pathExists(cacheFile))) {
        return false;
      }

      // Check if asset directories exist
      const requiredDirs = Object.values(AssetOrganizer.IMAGE_DIRS);
      
      for (const dir of requiredDirs) {
        const dirPath = FileUtils.joinPath(this.cacheDirectory, dir);
        if (!(await FileUtils.pathExists(dirPath))) {
          console.warn(`Required asset directory missing: ${dirPath}`);
          return false;
        }
      }

      // Check if we have reasonable amounts of data
      const itemCount = Object.keys(cache.data.items).length;
      const championCount = Object.keys(cache.data.champions).length;

      if (itemCount < 10 || championCount < 10) {
        console.warn(`Insufficient cached data: ${itemCount} items, ${championCount} champions`);
        return false;
      }

      return true;

    } catch (error) {
      console.warn('Cache validation failed:', error);
      return false;
    }
  }

  private reportProgress(progress: DownloadProgress): void {
    if (this.onProgress) {
      this.onProgress(progress);
    }
  }

  async getCacheStats(): Promise<{
    version: string | null;
    lastUpdated: Date | null;
    itemCount: number;
    championCount: number;
    traitCount: number;
    augmentCount: number;
    cacheSize: string;
  }> {
    try {
      const cache = await this.loadCachedAssets();
      
      if (!cache) {
        return {
          version: null,
          lastUpdated: null,
          itemCount: 0,
          championCount: 0,
          traitCount: 0,
          augmentCount: 0,
          cacheSize: '0 B'
        };
      }

      // Calculate cache size (approximate)
      let totalSize = 0;
      
      try {
        // This is a simplified size calculation
        // In a real implementation, you'd recursively calculate directory size
        const cacheFile = FileUtils.joinPath(this.cacheDirectory, AssetOrganizer.CACHE_FILE);
        if (await FileUtils.pathExists(cacheFile)) {
          totalSize += await FileUtils.getFileSize(cacheFile);
        }
      } catch {
        // Ignore size calculation errors
      }

      return {
        version: cache.version,
        lastUpdated: cache.lastUpdated,
        itemCount: Object.keys(cache.data.items).length,
        championCount: Object.keys(cache.data.champions).length,
        traitCount: Object.keys(cache.data.traits).length,
        augmentCount: Object.keys(cache.data.augments).length,
        cacheSize: this.formatBytes(totalSize)
      };

    } catch (error) {
      console.warn('Failed to get cache stats:', error);
      return {
        version: null,
        lastUpdated: null,
        itemCount: 0,
        championCount: 0,
        traitCount: 0,
        augmentCount: 0,
        cacheSize: '0 B'
      };
    }
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
  }
}