import { type TFTVersion, NetworkError, AssetManagerError } from '../../types/tft';
import { HttpUtils } from '../../utils/httpUtils';
import { FileUtils } from '../../utils/fileUtils';

export class VersionChecker {
  private static readonly VERSIONS_URL = 'https://ddragon.leagueoflegends.com/api/versions.json';
  private static readonly VERSION_CACHE_FILE = 'version.json';

  constructor(private cacheDirectory: string) {}

  async getCurrentVersion(): Promise<string> {
    try {
      const versions = await HttpUtils.fetchJson<string[]>(VersionChecker.VERSIONS_URL, {
        timeout: 10000,
        retries: 2
      });

      if (!Array.isArray(versions) || versions.length === 0) {
        throw new NetworkError('Invalid versions response format', VersionChecker.VERSIONS_URL);
      }

      // The first version in the array is the latest
      return versions[0];
    } catch (error) {
      if (error instanceof NetworkError) {
        console.warn('Failed to fetch current version from Riot API:', error.message);
        
        // Try to use cached version as fallback
        const cachedVersion = await this.getCachedVersion();
        if (cachedVersion) {
          console.info('Using cached version as fallback:', cachedVersion.version);
          return cachedVersion.version;
        }
      }
      
      throw error;
    }
  }

  async getCachedVersion(): Promise<TFTVersion | null> {
    try {
      const versionFile = FileUtils.joinPath(this.cacheDirectory, VersionChecker.VERSION_CACHE_FILE);
      const cachedData = await FileUtils.readJsonFile<{
        version: string;
        lastUpdated: string;
        isLatest: boolean;
      }>(versionFile);

      if (!cachedData) {
        return null;
      }

      return {
        version: cachedData.version,
        lastUpdated: new Date(cachedData.lastUpdated),
        isLatest: cachedData.isLatest
      };
    } catch (error) {
      console.warn('Failed to read cached version:', error instanceof Error ? error.message : String(error));
      return null;
    }
  }

  async saveCachedVersion(version: string, isLatest: boolean = true): Promise<void> {
    try {
      const versionData = {
        version,
        lastUpdated: new Date().toISOString(),
        isLatest
      };

      const versionFile = FileUtils.joinPath(this.cacheDirectory, VersionChecker.VERSION_CACHE_FILE);
      await FileUtils.writeJsonFile(versionFile, versionData);
    } catch (error) {
      throw new AssetManagerError(
        `Failed to save cached version: ${error instanceof Error ? error.message : String(error)}`,
        'VERSION_CACHE_ERROR'
      );
    }
  }

  async checkForUpdates(): Promise<{ 
    hasUpdate: boolean; 
    currentVersion: string; 
    cachedVersion: string | null; 
  }> {
    try {
      const [currentVersion, cachedVersion] = await Promise.all([
        this.getCurrentVersion(),
        this.getCachedVersion()
      ]);

      const cachedVersionString = cachedVersion?.version || null;
      const hasUpdate = !cachedVersionString || currentVersion !== cachedVersionString;

      return {
        hasUpdate,
        currentVersion,
        cachedVersion: cachedVersionString
      };
    } catch (error) {
      console.warn('Version check failed:', error instanceof Error ? error.message : String(error));
      
      // If we can't check for updates, assume no update needed to avoid breaking the app
      const cachedVersion = await this.getCachedVersion();
      return {
        hasUpdate: false,
        currentVersion: cachedVersion?.version || 'unknown',
        cachedVersion: cachedVersion?.version || null
      };
    }
  }

  async isVersionCacheValid(maxAge: number = 24 * 60 * 60 * 1000): Promise<boolean> {
    try {
      const cachedVersion = await this.getCachedVersion();
      if (!cachedVersion) {
        return false;
      }

      const ageMs = Date.now() - cachedVersion.lastUpdated.getTime();
      return ageMs < maxAge;
    } catch {
      return false;
    }
  }

  parseVersion(versionString: string): { major: number; minor: number; patch: number } {
    try {
      const parts = versionString.split('.');
      return {
        major: parseInt(parts[0] || '0', 10),
        minor: parseInt(parts[1] || '0', 10),
        patch: parseInt(parts[2] || '0', 10)
      };
    } catch {
      return { major: 0, minor: 0, patch: 0 };
    }
  }

  compareVersions(version1: string, version2: string): number {
    const v1 = this.parseVersion(version1);
    const v2 = this.parseVersion(version2);

    if (v1.major !== v2.major) return v1.major - v2.major;
    if (v1.minor !== v2.minor) return v1.minor - v2.minor;
    return v1.patch - v2.patch;
  }

  async getVersionInfo(): Promise<{
    current: string | null;
    cached: string | null;
    needsUpdate: boolean;
    lastChecked: Date | null;
  }> {
    try {
      const updateCheck = await this.checkForUpdates();
      const cachedVersion = await this.getCachedVersion();

      return {
        current: updateCheck.currentVersion,
        cached: updateCheck.cachedVersion,
        needsUpdate: updateCheck.hasUpdate,
        lastChecked: cachedVersion?.lastUpdated || null
      };
    } catch (error) {
      console.warn('Failed to get version info:', error instanceof Error ? error.message : String(error));
      return {
        current: null,
        cached: null,
        needsUpdate: false,
        lastChecked: null
      };
    }
  }
}