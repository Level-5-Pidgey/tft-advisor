import * as tar from 'tar';
import type { DownloadProgress } from '../../types/tft';
import { NetworkError, ExtractionError } from '../../types/tft';
import { HttpUtils } from '../../utils/httpUtils';
import { FileUtils } from '../../utils/fileUtils';

export class AssetDownloader {
  private static readonly TARBALL_BASE_URL = 'https://ddragon.leagueoflegends.com/cdn';
  private extractionProgressHandler?: (progress: DownloadProgress) => void;

  constructor(
    private onProgress?: (progress: DownloadProgress) => void
  ) {}
  
  setExtractionProgressHandler(handler: (progress: DownloadProgress) => void) {
    this.extractionProgressHandler = handler;
  }

  async downloadAndExtractAssets(version: string): Promise<string> {
    // First check if we already have a complete extraction for this version
    const cachedExtraction = await this.findCachedExtraction(version);
    if (cachedExtraction) {
      console.log(`Using cached extraction: ${cachedExtraction}`);
      
      // Report progress as if we completed the download/extraction instantly
      this.reportProgress({
        downloaded: 0,
        total: 0,
        percentage: 100,
        stage: 'complete',
        message: `Using cached assets for version ${version}`,
        startTime: Date.now()
      });
      
      return cachedExtraction;
    }

    // If no complete extraction, check for cached tarball to avoid redownload
    const cachedTarball = await this.findCachedTarball(version);
    let tarballPath: string;
    let tempDir: string;
    
    if (cachedTarball && await FileUtils.pathExists(cachedTarball)) {
      // Validate cached tarball before using it
      const isValid = await this.validateTarball(cachedTarball);
      if (isValid) {
        console.log(`Using cached tarball: ${cachedTarball}`);
        tarballPath = cachedTarball;
        // Use the existing temp directory containing the tarball
        tempDir = FileUtils.dirname(cachedTarball);
      } else {
        console.log(`Cached tarball is corrupted, removing: ${cachedTarball}`);
        await FileUtils.deleteFile(cachedTarball).catch(console.warn);
        // Create new temp directory and download fresh copy
        tempDir = await FileUtils.createTemporaryDirectory(`tft-${version}-`);
        const tarballUrl = `${AssetDownloader.TARBALL_BASE_URL}/dragontail-${version}.tgz`;
        tarballPath = FileUtils.joinPath(tempDir, `dragontail-${version}.tgz`);
        await this.downloadTarball(tarballUrl, tarballPath);
      }
    } else {
      // No cached tarball - create new temp directory and download
      tempDir = await FileUtils.createTemporaryDirectory(`tft-${version}-`);
      const tarballUrl = `${AssetDownloader.TARBALL_BASE_URL}/dragontail-${version}.tgz`;
      tarballPath = FileUtils.joinPath(tempDir, `dragontail-${version}.tgz`);
      await this.downloadTarball(tarballUrl, tarballPath);
    }

    // Extract tarball
    const extractedDir = await this.extractTarball(tarballPath, tempDir, version);

    // Return the path to the extracted content
    return extractedDir;
  }

  // Add method to cleanup temp directory after processing
  async cleanupAfterProcessing(tempDir: string): Promise<void> {
    try {
      console.log(`Cleaning up temporary directory: ${tempDir}`);
      await FileUtils.deleteDirectory(tempDir);
      console.log('Temporary directory cleaned up successfully');
      
      // Also cleanup any other old temp directories
      await FileUtils.cleanupTempDirectories(1); // Cleanup temp dirs older than 1 hour
    } catch (error) {
      console.warn(`Failed to cleanup temp directory ${tempDir}:`, error);
    }
  }

    private formatBytes(bytes: number): string {
        if (bytes === 0) return '0 B';

        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));

        return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
    }
    
  private async downloadTarball(url: string, outputPath: string): Promise<void> {
    const startTime = Date.now();
    let lastProgressTime = startTime;
    let lastDownloaded = 0;

    // Show initial connecting state
    this.reportProgress({
      downloaded: 0,
      total: 0,
      percentage: 0,
      stage: 'connecting',
      message: 'Connecting to Riot Data Dragon servers...',
      startTime
    });

    try {
      const stream = await HttpUtils.downloadStream(
        url,
        (downloaded, total) => {
          const now = Date.now();
          const timeDiff = (now - lastProgressTime) / 1000; // seconds
          const bytesDiff = downloaded - lastDownloaded;
          
          // Calculate speed (bytes per second)
          const speed = timeDiff > 0 ? bytesDiff / timeDiff : 0;
          
          // Calculate ETA (seconds remaining)
          let eta: number | undefined;
          if (total > 0 && speed > 0) {
            eta = (total - downloaded) / speed;
          }

          const percentage = total > 0 ? Math.round((downloaded / total) * 100) : 0;
          
          // Show more detailed progress messages
          let progressMessage = `Downloading TFT assets: ${this.formatBytes(downloaded)}`;
          if (total > 0) {
            progressMessage += ` / ${this.formatBytes(total)}`;
            if (speed > 0) {
              progressMessage += ` (${this.formatBytes(speed)}/s)`;
            }
            if (eta && eta < 3600) {
              const etaMinutes = Math.floor(eta / 60);
              const etaSeconds = Math.floor(eta % 60);
              progressMessage += ` - ${etaMinutes}:${etaSeconds.toString().padStart(2, '0')} remaining`;
            }
          }

          // Switch to downloading stage once we start receiving data
          const currentStage = downloaded > 0 ? 'downloading' : 'connecting';
          
          this.reportProgress({
            downloaded,
            total,
            percentage: currentStage === 'downloading' ? percentage : 5, // Show 5% progress during connecting
            stage: currentStage,
            message: currentStage === 'connecting' ? 'Connecting to Riot Data Dragon servers...' : progressMessage,
            speed: speed > 0 ? speed : undefined,
            eta: eta && eta < 3600 ? eta : undefined, // Only show ETA if less than 1 hour
            startTime
          });

          // Update tracking for next calculation
          lastProgressTime = now;
          lastDownloaded = downloaded;
        },
        {
          timeout: 120000, // 2 minutes for large files
          retries: 3
        }
      );

      await FileUtils.writeStreamToFile(stream, outputPath);

      // Validate downloaded file
      const isValid = await this.validateTarball(outputPath);
      if (!isValid) {
        throw new NetworkError('Downloaded tarball failed validation', url);
      }

      this.reportProgress({
        downloaded: 0,
        total: 0,
        percentage: 100,
        stage: 'downloading',
        message: 'Download completed and validated successfully',
        startTime
      });

    } catch (error) {
      throw new NetworkError(
        `Failed to download tarball from ${url}: ${error instanceof Error ? error.message : String(error)}`,
        url
      );
    }
  }

  private async extractTarball(tarballPath: string, tempDir: string, version: string): Promise<string> {
    const startTime = Date.now();
    
    this.reportExtractionProgress({
      downloaded: 0,
      total: 0,
      percentage: 0,
      stage: 'extracting',
      message: 'Extracting tarball...',
      startTime
    });

    try {
      const extractDir = FileUtils.joinPath(tempDir, 'extracted');
      await FileUtils.ensureDirectory(extractDir);

      let extractedCount = 0;
      let totalEntries = 0;

      // First pass: count entries for progress tracking
      await tar.list({
        file: tarballPath,
        onentry: () => totalEntries++
      });

      this.reportExtractionProgress({
        downloaded: 0,
        total: totalEntries,
        percentage: 0,
        stage: 'extracting',
        message: `Preparing to extract ${totalEntries} files...`,
        subProgress: {
          current: 0,
          total: totalEntries,
          label: 'Files prepared'
        },
        startTime
      });

      // Extract the tarball with progress tracking - only en_AU language data
      console.log(`Starting extraction to: ${extractDir}`);
      
      await tar.extract({
        file: tarballPath,
        cwd: extractDir,
        strip: 0,
        preservePaths: false,
        filter: (path) => {
          // Only extract files we need: en_AU data files and TFT images
          return path.includes('/data/en_AU/') || 
                 path.includes('/img/tft-') ||
                 path.includes('/img/item/') ||
                 !path.includes('/data/') || // Keep non-data files (like main directories)
                 !path.includes('/img/'); // Keep non-img files (like main directories)
        },
        onentry: (entry) => {
          extractedCount++;
          const percentage = Math.round((extractedCount / totalEntries) * 100);
          
          // Log first few entries to understand structure
          if (extractedCount <= 20) {
            console.log(`Extracting entry ${extractedCount}: ${entry.path} (type: ${entry.type})`);
          }
          
          // Update progress more frequently for better UX
          if (extractedCount % 10 === 0 || extractedCount <= 50) {
            this.reportExtractionProgress({
              downloaded: extractedCount,
              total: totalEntries,
              percentage,
              stage: 'extracting',
              message: `Extracting TFT assets: ${extractedCount}/${totalEntries}`,
              subProgress: {
                current: extractedCount,
                total: totalEntries,
                label: 'Files extracted'
              },
              startTime
            });
          }
        },
        onwarn: (code, message) => {
          console.warn(`Tar warning (${code}): ${message}`);
        }
      });
      
      console.log(`Extraction completed. Checking extracted directory: ${extractDir}`);
      
      // Verify extraction worked by checking structure
      await this.logDirectoryStructure(extractDir, 3);

      // Find the version directory (should be the only directory in extracted)
      console.log(`Looking for version directory in: ${extractDir}`);
      const extractedFiles = await FileUtils.listFiles(extractDir);
      console.log(`Extracted files found: ${JSON.stringify(extractedFiles)}`);
      
      let versionDir: string | undefined;
      
      // Check each file to see if it's a directory
      for (const file of extractedFiles) {
        const fullPath = FileUtils.joinPath(extractDir, file);
        try {
          const fs = await import('fs');
          const stats = await fs.promises.stat(fullPath);
          console.log(`Checking ${file}: isDirectory=${stats.isDirectory()}`);
          if (stats.isDirectory()) {
            versionDir = file;
            console.log(`Found version directory: ${versionDir}`);
            break;
          }
        } catch (error) {
          console.warn(`Error checking ${file}:`, error);
        }
      }

      if (!versionDir) {
        console.error(`No version directory found in ${extractDir}. Available files: ${extractedFiles.join(', ')}`);
        
        // Fallback: check if we already have the correct structure
        const possiblePaths = [
          extractDir, // Files might be directly in extractDir
          FileUtils.joinPath(extractDir, version), // Or in a version subdirectory
          FileUtils.joinPath(extractDir, 'lolpatch_' + version) // Or in a different naming pattern
        ];
        
        for (const possiblePath of possiblePaths) {
          console.log(`Checking fallback path: ${possiblePath}`);
          const dataPath = FileUtils.joinPath(possiblePath, 'data', 'en_AU', 'tft-item.json');
          if (await FileUtils.pathExists(dataPath)) {
            console.log(`Found valid structure at fallback path: ${possiblePath}`);
            return possiblePath;
          }
        }
        
        throw new ExtractionError('No version directory found in extracted tarball', tarballPath);
      }

      const fullVersionPath = FileUtils.joinPath(extractDir, versionDir);
      console.log(`Using version path: ${fullVersionPath}`);

      this.reportExtractionProgress({
        downloaded: totalEntries,
        total: totalEntries,
        percentage: 100,
        stage: 'extracting',
        message: `Successfully extracted ${totalEntries} files`,
        subProgress: {
          current: totalEntries,
          total: totalEntries,
          label: 'Files extracted'
        },
        startTime
      });

      return fullVersionPath;

    } catch (error) {
      throw new ExtractionError(
        `Failed to extract tarball ${tarballPath}: ${error instanceof Error ? error.message : String(error)}`,
        tarballPath
      );
    }
  }

  async validateExtractedAssets(extractedDir: string, version: string): Promise<boolean> {
    try {
      console.log(`Validating extracted assets in: ${extractedDir}`);
      console.log(`Expected version: ${version}`);
      
      // Let's first explore the actual directory structure
      await this.logDirectoryStructure(extractedDir, 3);
      
      // Check for required directories and files (correct filenames)
      const requiredPaths = [
        FileUtils.joinPath(extractedDir, 'data', 'en_AU', 'tft-item.json'),
        FileUtils.joinPath(extractedDir, 'data', 'en_AU', 'tft-champion.json'),
        FileUtils.joinPath(extractedDir, 'data', 'en_AU', 'tft-augments.json'), 
        FileUtils.joinPath(extractedDir, 'data', 'en_AU', 'tft-trait.json'),
        FileUtils.joinPath(extractedDir, 'img', 'tft-item'),
        FileUtils.joinPath(extractedDir, 'img', 'tft-champion'),
        FileUtils.joinPath(extractedDir, 'img', 'tft-trait')
      ];

      console.log(`Checking ${requiredPaths.length} required paths...`);
      for (const path of requiredPaths) {
        const exists = await FileUtils.pathExists(path);
        console.log(`Path ${exists ? 'EXISTS' : 'MISSING'}: ${path}`);
        if (!exists) {
          console.warn(`Required asset path missing: ${path}`);
          return false;
        }
      }

      // Check if JSON files are valid
      const jsonFiles = [
        FileUtils.joinPath(extractedDir, 'data', 'en_AU', 'tft-item.json'),
        FileUtils.joinPath(extractedDir, 'data', 'en_AU', 'tft-champion.json'),
        FileUtils.joinPath(extractedDir, 'data', 'en_AU', 'tft-augments.json'), // Note: plural!
        FileUtils.joinPath(extractedDir, 'data', 'en_AU', 'tft-trait.json')
      ];

      for (const jsonFile of jsonFiles) {
        try {
          const data = await FileUtils.readJsonFile(jsonFile);
          if (!data || typeof data !== 'object') {
            console.warn(`Invalid JSON file: ${jsonFile}`);
            return false;
          }
        } catch (error) {
          console.warn(`Failed to parse JSON file ${jsonFile}:`, error);
          return false;
        }
      }

      return true;

    } catch (error) {
      console.warn('Asset validation failed:', error);
      return false;
    }
  }

  private reportProgress(progress: DownloadProgress): void {
    if (this.onProgress) {
      this.onProgress(progress);
    }
  }
  
  private reportExtractionProgress(progress: DownloadProgress): void {
    if (this.extractionProgressHandler) {
      this.extractionProgressHandler(progress);
    } else if (this.onProgress) {
      this.onProgress(progress);
    }
  }

  async cleanupTempFiles(tempDir: string): Promise<void> {
    try {
      await FileUtils.deleteDirectory(tempDir);
    } catch (error) {
      console.warn(`Failed to cleanup temp directory ${tempDir}:`, error);
    }
  }

  async getDownloadUrl(version: string): Promise<string> {
    return `${AssetDownloader.TARBALL_BASE_URL}/dragontail-${version}.tgz`;
  }

  private async logDirectoryStructure(dir: string, maxDepth: number = 2, currentDepth: number = 0, prefix: string = ''): Promise<void> {
    if (currentDepth >= maxDepth) return;
    
    try {
      const files = await FileUtils.listFiles(dir);
      for (const file of files.slice(0, 20)) { // Limit to first 20 items
        const fullPath = FileUtils.joinPath(dir, file);
        const fs = await import('fs');
        try {
          const stats = await fs.promises.stat(fullPath);
          const isDir = stats.isDirectory();
          console.log(`${prefix}${isDir ? '📁' : '📄'} ${file}${isDir ? '/' : ''}`);
          
          if (isDir && currentDepth < maxDepth - 1) {
            await this.logDirectoryStructure(fullPath, maxDepth, currentDepth + 1, prefix + '  ');
          }
        } catch (error) {
          console.log(`${prefix}❌ ${file} (error: ${error})`);
        }
      }
      if (files.length > 20) {
        console.log(`${prefix}... and ${files.length - 20} more items`);
      }
    } catch (error) {
      console.log(`${prefix}❌ Failed to read directory: ${error}`);
    }
  }

  private async findCachedExtraction(version: string): Promise<string | null> {
    try {
      // Look for existing extraction in temp directories
      const tempBase = FileUtils.joinPath(process.cwd(), 'temp');
      if (!(await FileUtils.pathExists(tempBase))) return null;
      
      const tempDirs = await FileUtils.listFiles(tempBase);
      for (const dir of tempDirs) {
        if (dir.includes(`tft-${version}`)) {
          const tempDirPath = FileUtils.joinPath(tempBase, dir);
          const extractedPath = FileUtils.joinPath(tempDirPath, 'extracted');
          
          // Check if extraction exists and is valid
          if (await FileUtils.pathExists(extractedPath)) {
            const isValid = await this.validateExtractedAssets(extractedPath, version);
            if (isValid) {
              // Find the version directory inside extracted
              const extractedFiles = await FileUtils.listFiles(extractedPath);
              for (const file of extractedFiles) {
                const fullPath = FileUtils.joinPath(extractedPath, file);
                try {
                  const fs = await import('fs');
                  const stats = await fs.promises.stat(fullPath);
                  if (stats.isDirectory()) {
                    console.log(`Found cached extraction: ${fullPath}`);
                    return fullPath;
                  }
                } catch {
                  continue;
                }
              }
            }
          }
        }
      }
      return null;
    } catch (error) {
      console.warn('Error finding cached extraction:', error);
      return null;
    }
  }

  private async findCachedTarball(version: string): Promise<string | null> {
    try {
      // Look for existing tarball in temp directories
      const tempBase = FileUtils.joinPath(process.cwd(), 'temp');
      if (!(await FileUtils.pathExists(tempBase))) return null;
      
      const tempDirs = await FileUtils.listFiles(tempBase);
      for (const dir of tempDirs) {
        if (dir.includes(`tft-${version}`)) {
          const tarballPath = FileUtils.joinPath(tempBase, dir, `dragontail-${version}.tgz`);
          if (await FileUtils.pathExists(tarballPath)) {
            console.log(`Found cached tarball: ${tarballPath}`);
            return tarballPath;
          }
        }
      }
      return null;
    } catch (error) {
      console.warn('Error finding cached tarball:', error);
      return null;
    }
  }

  async estimateDownloadSize(version: string): Promise<number | null> {
    try {
      const url = await this.getDownloadUrl(version);
      
      // Make a HEAD request to get content length
      const response = await fetch(url, { method: 'HEAD' });
      const contentLength = response.headers.get('content-length');
      
      return contentLength ? parseInt(contentLength, 10) : null;
    } catch (error) {
      console.warn('Failed to estimate download size:', error);
      return null;
    }
  }

  private async validateTarball(tarballPath: string): Promise<boolean> {
    try {
      // Check if file exists and has reasonable size
      const fs = await import('fs');
      const stats = await fs.promises.stat(tarballPath);
      
      // Tarball should be at least 1MB (typical TFT assets are 50-100MB+)
      if (stats.size < 1024 * 1024) {
        console.warn(`Tarball too small: ${stats.size} bytes`);
        return false;
      }
      
      // Try to list contents without extracting to validate integrity
      await tar.list({
        file: tarballPath,
        onentry: () => {} // Just validate, don't do anything
      });
      
      console.log(`Tarball validation passed: ${tarballPath} (${this.formatBytes(stats.size)})`);
      return true;
    } catch (error) {
      console.warn(`Tarball validation failed for ${tarballPath}:`, error);
      return false;
    }
  }
}