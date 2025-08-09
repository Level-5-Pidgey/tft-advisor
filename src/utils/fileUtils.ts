import * as fs from 'fs-extra';
import * as path from 'path';
import { AssetManagerError } from '../types/tft';

export class FileUtils {
	static async ensureDirectory(dirPath: string): Promise<void> {
		try {
			await fs.ensureDir(dirPath);
		} catch (error) {
			throw new AssetManagerError(
				`Failed to create directory ${dirPath}: ${error instanceof Error ? error.message : String(error)}`,
				'DIRECTORY_ERROR'
			);
		}
	}

	static async writeJsonFile<T>(filePath: string, data: T): Promise<void> {
		try {
			await this.ensureDirectory(path.dirname(filePath));
			await fs.writeJson(filePath, data, { spaces: 2 });
		} catch (error) {
			throw new AssetManagerError(
				`Failed to write JSON file ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
				'FILE_WRITE_ERROR'
			);
		}
	}

	static async readJsonFile<T>(filePath: string): Promise<T | null> {
		try {
			if (!(await fs.pathExists(filePath))) {
				return null;
			}
			return await fs.readJson(filePath);
		} catch (error) {
			throw new AssetManagerError(
				`Failed to read JSON file ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
				'FILE_READ_ERROR'
			);
		}
	}

	static async copyFile(src: string, dest: string, options?: { overwrite?: boolean }): Promise<void> {
		try {
			await this.ensureDirectory(path.dirname(dest));

			if (!options?.overwrite && (await fs.pathExists(dest))) {
				return; // Skip if file exists and overwrite is false
			}

			await fs.copy(src, dest, { overwrite: options?.overwrite ?? true });
		} catch (error) {
			throw new AssetManagerError(
				`Failed to copy file from ${src} to ${dest}: ${error instanceof Error ? error.message : String(error)}`,
				'FILE_COPY_ERROR'
			);
		}
	}

	static async deleteDirectory(dirPath: string): Promise<void> {
		try {
			if (await fs.pathExists(dirPath)) {
				await fs.remove(dirPath);
				console.log(`Successfully deleted directory: ${dirPath}`);
			} else {
				console.log(`Directory does not exist, skipping deletion: ${dirPath}`);
			}
		} catch (error) {
			throw new AssetManagerError(
				`Failed to delete directory ${dirPath}: ${error instanceof Error ? error.message : String(error)}`,
				'DIRECTORY_DELETE_ERROR'
			);
		}
	}

	static async deleteFile(filePath: string): Promise<void> {
		try {
			if (await fs.pathExists(filePath)) {
				await fs.remove(filePath);
				console.log(`Successfully deleted file: ${filePath}`);
			} else {
				console.log(`File does not exist, skipping deletion: ${filePath}`);
			}
		} catch (error) {
			throw new AssetManagerError(
				`Failed to delete file ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
				'FILE_DELETE_ERROR'
			);
		}
	}

	static async listFiles(dirPath: string, extension?: string): Promise<string[]> {
		try {
			if (!(await fs.pathExists(dirPath))) {
				return [];
			}

			const files = await fs.readdir(dirPath);

			if (extension) {
				return files.filter(file => path.extname(file).toLowerCase() === extension.toLowerCase());
			}

			return files;
		} catch (error) {
			throw new AssetManagerError(
				`Failed to list files in ${dirPath}: ${error instanceof Error ? error.message : String(error)}`,
				'DIRECTORY_READ_ERROR'
			);
		}
	}

	static async getFileSize(filePath: string): Promise<number> {
		try {
			const stats = await fs.stat(filePath);
			return stats.size;
		} catch (error) {
			throw new AssetManagerError(
				`Failed to get file size for ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
				'FILE_STAT_ERROR'
			);
		}
	}

	static async createTemporaryDirectory(prefix: string = 'tft-advisor-'): Promise<string> {
		try {
			const tempDir = path.join(
				process.cwd(),
				'temp',
				`${prefix}${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
			);
			await this.ensureDirectory(tempDir);
			console.log(`Created temporary directory: ${tempDir}`);
			return tempDir;
		} catch (error) {
			throw new AssetManagerError(
				`Failed to create temporary directory: ${error instanceof Error ? error.message : String(error)}`,
				'TEMP_DIR_ERROR'
			);
		}
	}

	static async writeStreamToFile(stream: ReadableStream<Uint8Array>, filePath: string): Promise<void> {
		try {
			await this.ensureDirectory(path.dirname(filePath));

			const writer = fs.createWriteStream(filePath);
			const reader = stream.getReader();

			try {
				while (true) {
					const { done, value } = await reader.read();
					if (done) break;

					await new Promise<void>((resolve, reject) => {
						writer.write(Buffer.from(value), error => {
							if (error) reject(error);
							else resolve();
						});
					});
				}

				await new Promise<void>((resolve, reject) => {
					writer.end((error?: Error) => {
						if (error) reject(error);
						else resolve();
					});
				});
			} finally {
				reader.releaseLock();
			}
		} catch (error) {
			throw new AssetManagerError(
				`Failed to write stream to file ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
				'STREAM_WRITE_ERROR'
			);
		}
	}

	static async pathExists(filePath: string): Promise<boolean> {
		try {
			return await fs.pathExists(filePath);
		} catch {
			return false;
		}
	}

	static async getModifiedTime(filePath: string): Promise<Date | null> {
		try {
			if (!(await this.pathExists(filePath))) {
				return null;
			}
			const stats = await fs.stat(filePath);
			return stats.mtime;
		} catch {
			return null;
		}
	}

	static joinPath(...paths: string[]): string {
		return path.join(...paths);
	}

	static async cleanupTempDirectories(olderThanHours: number = 24): Promise<void> {
		try {
			const tempBase = path.join(process.cwd(), 'temp');
			if (!(await this.pathExists(tempBase))) {
				return;
			}

			const cutoffTime = Date.now() - olderThanHours * 60 * 60 * 1000;
			const tempDirs = await this.listFiles(tempBase);

			for (const dir of tempDirs) {
				const fullPath = path.join(tempBase, dir);
				try {
					const stats = await fs.stat(fullPath);
					if (stats.isDirectory() && stats.mtime.getTime() < cutoffTime) {
						console.log(`Cleaning up old temp directory: ${fullPath}`);
						await this.deleteDirectory(fullPath);
					}
				} catch (error) {
					console.warn(`Failed to cleanup temp directory ${fullPath}:`, error);
				}
			}
		} catch (error) {
			console.warn('Failed to cleanup temp directories:', error);
		}
	}

	static getBaseName(filePath: string, ext?: string): string {
		return path.basename(filePath, ext);
	}

	static getExtension(filePath: string): string {
		return path.extname(filePath);
	}

	static dirname(filePath: string): string {
		return path.dirname(filePath);
	}

	// Add missing methods for composition manager
	static async exists(filePath: string): Promise<boolean> {
		return this.pathExists(filePath);
	}

	static async readFile(filePath: string): Promise<string> {
		try {
			return await fs.readFile(filePath, 'utf8');
		} catch (error) {
			throw new AssetManagerError(
				`Failed to read file ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
				'FILE_READ_ERROR'
			);
		}
	}

	static async writeFile(filePath: string, content: string): Promise<void> {
		try {
			await this.ensureDirectory(path.dirname(filePath));
			await fs.writeFile(filePath, content, 'utf8');
		} catch (error) {
			throw new AssetManagerError(
				`Failed to write file ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
				'FILE_WRITE_ERROR'
			);
		}
	}
}
