import { NetworkError } from '../types/tft';

export interface HttpOptions {
  timeout?: number;
  retries?: number;
  retryDelay?: number;
  headers?: Record<string, string>;
}

export class HttpUtils {
  private static readonly DEFAULT_TIMEOUT = 30000; // 30 seconds
  private static readonly DEFAULT_RETRIES = 3;
  private static readonly DEFAULT_RETRY_DELAY = 1000; // 1 second

  static async fetchJson<T>(url: string, options: HttpOptions = {}): Promise<T> {
    const {
      timeout = this.DEFAULT_TIMEOUT,
      retries = this.DEFAULT_RETRIES,
      retryDelay = this.DEFAULT_RETRY_DELAY,
      headers = {}
    } = options;

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        const response = await fetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'TFT-Advisor/1.0.0',
            'Accept': 'application/json',
            ...headers
          }
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new NetworkError(`HTTP ${response.status}: ${response.statusText}`, url);
        }

        const data = await response.json();
        return data as T;

      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        
        if (attempt < retries) {
          console.warn(`HTTP request failed (attempt ${attempt + 1}/${retries + 1}): ${lastError.message}`);
          await this.delay(retryDelay * Math.pow(2, attempt)); // Exponential backoff
        }
      }
    }

    throw new NetworkError(
      `Failed to fetch ${url} after ${retries + 1} attempts: ${lastError?.message || 'Unknown error'}`,
      url
    );
  }

  static async downloadStream(
    url: string,
    onProgress?: (downloaded: number, total: number) => void,
    options: HttpOptions = {}
  ): Promise<ReadableStream<Uint8Array>> {
    const {
      timeout = this.DEFAULT_TIMEOUT,
      retries = this.DEFAULT_RETRIES,
      retryDelay = this.DEFAULT_RETRY_DELAY,
      headers = {}
    } = options;

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        const response = await fetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'TFT-Advisor/1.0.0',
            ...headers
          }
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new NetworkError(`HTTP ${response.status}: ${response.statusText}`, url);
        }

        const contentLength = response.headers.get('content-length');
        const total = contentLength ? parseInt(contentLength, 10) : 0;
        let downloaded = 0;

        if (!response.body) {
          throw new NetworkError('Response body is null', url);
        }

        // Create a progress-tracking stream
        const stream = new ReadableStream({
          start(controller) {
            const reader = response.body!.getReader();

            function pump(): Promise<void> {
              return reader.read().then(({ done, value }) => {
                if (done) {
                  controller.close();
                  return;
                }

                downloaded += value.length;
                if (onProgress) {
                  onProgress(downloaded, total);
                }

                controller.enqueue(value);
                return pump();
              });
            }

            return pump();
          }
        });

        return stream;

      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        
        if (attempt < retries) {
          console.warn(`Download failed (attempt ${attempt + 1}/${retries + 1}): ${lastError.message}`);
          await this.delay(retryDelay * Math.pow(2, attempt)); // Exponential backoff
        }
      }
    }

    throw new NetworkError(
      `Failed to download ${url} after ${retries + 1} attempts: ${lastError?.message || 'Unknown error'}`,
      url
    );
  }

  private static delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}