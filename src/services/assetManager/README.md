# TFT Asset Manager

A comprehensive asset management system for downloading, caching, and organizing TFT assets from Riot's Data Dragon service.

## Features

- ✅ **Automatic Version Checking**: Compares local cache with latest Riot Data Dragon version
- ✅ **Progressive Downloads**: Downloads with progress tracking and retry logic
- ✅ **Tarball Extraction**: Handles .tgz file extraction programmatically
- ✅ **Asset Organization**: Organizes images and data into logical directory structure
- ✅ **Intelligent Caching**: Maintains local cache with validation and cleanup
- ✅ **Error Recovery**: Graceful fallbacks and comprehensive error handling
- ✅ **TypeScript Support**: Full type safety with detailed interfaces

## Quick Start

### Installation

First, install the required dependencies with Bun:

```bash
bun add fs-extra tar
bun add -d @types/fs-extra @types/tar
```

### Basic Usage

```typescript
import { getAssetManager } from './services/assetManager';

// Initialize with progress tracking
const assetManager = getAssetManager({
  cacheDirectory: './public/assets',
  enableProgressTracking: true
}, (progress) => {
  console.log(`${progress.stage}: ${progress.percentage}% - ${progress.message}`);
});

// Initialize the asset manager
const result = await assetManager.initialize();
if (result.success) {
  console.log(`Assets ready! Version: ${result.version}`);
}

// Access TFT data
const items = await assetManager.getItems();
const champions = await assetManager.getChampions();
const traits = await assetManager.getTraits();
const augments = await assetManager.getAugments();
```

### Advanced Usage

```typescript
import { AssetManager } from './services/assetManager';

const assetManager = new AssetManager({
  cacheDirectory: './custom/cache/path',
  retryAttempts: 5,
  retryDelay: 2000,
  enableProgressTracking: true
});

// Force update to latest version
await assetManager.updateAssets(true);

// Check for updates without downloading
const updateCheck = await assetManager.checkForUpdates();
if (updateCheck.hasUpdate) {
  console.log(`Update available: ${updateCheck.currentVersion}`);
}

// Get asset statistics
const stats = await assetManager.getAssetStats();
console.log(`Cache contains ${stats.itemCount} items and ${stats.championCount} champions`);

// Get image paths for UI components
const itemImagePath = await assetManager.getImagePath('items', 'BFSword');
const championImagePath = await assetManager.getImagePath('champions', 'TFT9_Aatrox');
```

## Architecture

### Core Components

1. **VersionChecker**: Handles version comparison and cache validation
2. **AssetDownloader**: Downloads and extracts tarballs with progress tracking
3. **AssetParser**: Parses JSON data files into typed TypeScript objects
4. **AssetOrganizer**: Organizes files and maintains local cache

### Data Flow

```
1. Check Version → 2. Download Tarball → 3. Extract Files → 4. Parse JSON → 5. Organize Assets → 6. Cache Results
```

### Directory Structure

The asset manager creates the following directory structure:

```
src/assets/
├── version.json           # Version cache
├── tft-cache.json        # Main asset cache
└── assets/
    ├── items/            # Item images
    ├── champions/        # Champion images
    ├── traits/           # Trait images
    └── augments/         # Augment images
```

## Configuration

```typescript
interface AssetManagerConfig {
  cacheDirectory: string;        // Where to store cached assets
  versionsUrl: string;          // Riot versions API URL
  tarballBaseUrl: string;       // Base URL for tarball downloads
  retryAttempts: number;        // Number of retry attempts
  retryDelay: number;           // Delay between retries (ms)
  enableProgressTracking: boolean; // Enable progress callbacks
}
```

## Error Handling

The asset manager includes comprehensive error handling:

- **NetworkError**: Network connectivity issues
- **ExtractionError**: Tarball extraction failures
- **ParseError**: JSON parsing errors
- **AssetManagerError**: General asset management errors

All errors include recovery mechanisms and fallback strategies.

## Testing

Run the test suite:

```bash
bun run src/services/assetManager/test.ts
```

The test will:
- Initialize the asset manager
- Download and cache assets (if needed)
- Display asset statistics
- Test data access methods
- Check for updates

## Integration with React Components

```typescript
// Example React hook for using assets
import { useEffect, useState } from 'react';
import { getAssetManager } from '../services/assetManager';

export function useAssets() {
  const [assets, setAssets] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadAssets() {
      try {
        const assetManager = getAssetManager();
        const result = await assetManager.initialize();
        
        if (result.success) {
          const data = await assetManager.getAssets();
          setAssets(data);
        } else {
          setError(result.error);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadAssets();
  }, []);

  return { assets, loading, error };
}
```

## Performance Considerations

- **Caching**: Assets are cached locally to avoid repeated downloads
- **Validation**: Cache validation prevents using corrupted data  
- **Parallel Operations**: Multiple assets are processed concurrently
- **Progress Tracking**: Non-blocking progress updates for UI feedback
- **Cleanup**: Automatic cleanup of temporary files and old assets

## API Reference

### AssetManager Class

#### Methods

- `initialize()`: Initialize the asset manager with cached or fresh assets
- `updateAssets(force?)`: Update assets to the latest version
- `getAssets()`: Get all TFT data (items, champions, traits, augments)
- `getItems()`: Get items data only
- `getChampions()`: Get champions data only  
- `getTraits()`: Get traits data only
- `getAugments()`: Get augments data only
- `getImagePath(type, id)`: Get local path to asset image
- `checkForUpdates()`: Check if newer version is available
- `getAssetStats()`: Get cache statistics and info
- `clearCache()`: Clear all cached assets
- `isInitialized()`: Check if manager is ready to use

### Utility Functions

- `getAssetManager(config?, onProgress?)`: Get singleton instance
- `resetAssetManager()`: Reset singleton for testing

## Contributing

The asset manager is designed to be extensible. To add new asset types:

1. Add types to `src/types/tft.ts`
2. Update the parser in `assetParser.ts`
3. Add organization logic in `assetOrganizer.ts`
4. Update the main manager interface

## Roadmap

- [ ] Background updates without blocking UI
- [ ] Delta updates for faster incremental updates
- [ ] Asset compression for reduced storage
- [ ] Multi-language support for asset data
- [ ] Offline-first architecture improvements