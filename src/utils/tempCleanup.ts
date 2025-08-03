// Utility for cleaning up temporary directories

import { promises as fs } from 'fs';
import { join } from 'path';

export interface CleanupOptions {
  maxAge?: number; // Maximum age in milliseconds (default: 24 hours)
  keepLatest?: number; // Number of latest directories to keep (default: 1)
  dryRun?: boolean; // Just log what would be deleted without actually deleting
}

export interface CleanupResult {
  deletedDirectories: string[];
  keptDirectories: string[];
  errors: Array<{ path: string; error: string }>;
  totalSizeFreed: number; // in bytes
}

export async function cleanupTempDirectories(
  tempPath: string, 
  options: CleanupOptions = {}
): Promise<CleanupResult> {
  const {
    maxAge = 24 * 60 * 60 * 1000, // 24 hours
    keepLatest = 1,
    dryRun = false
  } = options;

  const result: CleanupResult = {
    deletedDirectories: [],
    keptDirectories: [],
    errors: [],
    totalSizeFreed: 0
  };

  try {
    // Check if temp directory exists
    try {
      await fs.access(tempPath);
    } catch {
      console.log(`Temp directory ${tempPath} does not exist, nothing to clean`);
      return result;
    }

    // Get all directories in temp folder
    const entries = await fs.readdir(tempPath, { withFileTypes: true });
    const directories = entries.filter(entry => entry.isDirectory());

    if (directories.length === 0) {
      console.log('No temporary directories found');
      return result;
    }

    // Get directory stats and sort by modification time (newest first)
    const directoryStats = await Promise.all(
      directories.map(async (dir) => {
        const fullPath = join(tempPath, dir.name);
        try {
          const stats = await fs.stat(fullPath);
          return {
            name: dir.name,
            path: fullPath,
            mtime: stats.mtime,
            size: await getDirectorySize(fullPath)
          };
        } catch (error) {
          result.errors.push({
            path: fullPath,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
          return null;
        }
      })
    );

    const validDirectories = directoryStats
      .filter((stat): stat is NonNullable<typeof stat> => stat !== null)
      .sort((a, b) => b.mtime.getTime() - a.mtime.getTime());

    const now = Date.now();

    // Determine which directories to delete
    const directoriesToDelete = validDirectories.filter((dir, index) => {
      const age = now - dir.mtime.getTime();
      const isOld = age > maxAge;
      const isExtraDirectory = index >= keepLatest;
      
      return isOld || isExtraDirectory;
    });

    const directoriesToKeep = validDirectories.filter((dir, index) => {
      const age = now - dir.mtime.getTime();
      const isNotOld = age <= maxAge;
      const isWithinKeepLimit = index < keepLatest;
      
      return isNotOld && isWithinKeepLimit;
    });

    // Log what will be done
    console.log(`Found ${validDirectories.length} temporary directories`);
    console.log(`Will delete ${directoriesToDelete.length} directories`);
    console.log(`Will keep ${directoriesToKeep.length} directories`);

    if (dryRun) {
      console.log('\n🧹 DRY RUN - No files will actually be deleted\n');
    }

    // Delete directories
    for (const dir of directoriesToDelete) {
      try {
        const ageHours = Math.round((now - dir.mtime.getTime()) / (1000 * 60 * 60));
        console.log(`${dryRun ? '🔍 Would delete' : '🗑️  Deleting'}: ${dir.name} (${ageHours}h old, ${formatBytes(dir.size)})`);
        
        if (!dryRun) {
          await fs.rm(dir.path, { recursive: true, force: true });
          result.totalSizeFreed += dir.size;
        }
        result.deletedDirectories.push(dir.name);
      } catch (error) {
        result.errors.push({
          path: dir.path,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    // Track kept directories
    for (const dir of directoriesToKeep) {
      const ageHours = Math.round((now - dir.mtime.getTime()) / (1000 * 60 * 60));
      console.log(`✅ Keeping: ${dir.name} (${ageHours}h old, ${formatBytes(dir.size)})`);
      result.keptDirectories.push(dir.name);
    }

    if (!dryRun && result.deletedDirectories.length > 0) {
      console.log(`\n💾 Freed ${formatBytes(result.totalSizeFreed)} of disk space`);
    }

  } catch (error) {
    result.errors.push({
      path: tempPath,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }

  return result;
}

async function getDirectorySize(dirPath: string): Promise<number> {
  let totalSize = 0;
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = join(dirPath, entry.name);
      if (entry.isDirectory()) {
        totalSize += await getDirectorySize(fullPath);
      } else {
        const stats = await fs.stat(fullPath);
        totalSize += stats.size;
      }
    }
  } catch {
    // Ignore errors for individual files/directories
  }
  return totalSize;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}