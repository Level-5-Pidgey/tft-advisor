// Type guards for API response validation

import type { TFTData, TFTItem, TFTChampion, TFTTrait, TFTAugment } from '../types/tft';

export function isAssetStatus(obj: unknown): obj is {
  initialized: boolean;
  version: string | null;
  lastUpdated: Date | null;
  itemCount: number;
  championCount: number;
  traitCount: number;
  augmentCount: number;
  cacheSize: string;
  isValid: boolean;
} {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'initialized' in obj &&
    'version' in obj &&
    'lastUpdated' in obj &&
    'itemCount' in obj &&
    'championCount' in obj &&
    'traitCount' in obj &&
    'augmentCount' in obj &&
    'cacheSize' in obj &&
    'isValid' in obj &&
    typeof (obj as any).initialized === 'boolean' &&
    (typeof (obj as any).version === 'string' || (obj as any).version === null) &&
    typeof (obj as any).itemCount === 'number' &&
    typeof (obj as any).championCount === 'number' &&
    typeof (obj as any).traitCount === 'number' &&
    typeof (obj as any).augmentCount === 'number' &&
    typeof (obj as any).cacheSize === 'string' &&
    typeof (obj as any).isValid === 'boolean'
  );
}

export function isUpdateResult(obj: unknown): obj is {
  success: boolean;
  version?: string;
  fromCache?: boolean;
  error?: string;
} {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    typeof (obj as any).success === 'boolean'
  );
}

export function isTFTData(obj: unknown): obj is TFTData {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'version' in obj &&
    'items' in obj &&
    'champions' in obj &&
    'traits' in obj &&
    'augments' in obj &&
    typeof (obj as any).version === 'string' &&
    typeof (obj as any).items === 'object' &&
    typeof (obj as any).champions === 'object' &&
    typeof (obj as any).traits === 'object' &&
    typeof (obj as any).augments === 'object'
  );
}

export function isHealthResponse(obj: unknown): obj is {
  status: string;
  timestamp: string;
} {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'status' in obj &&
    'timestamp' in obj &&
    typeof (obj as any).status === 'string' &&
    typeof (obj as any).timestamp === 'string'
  );
}

export function isImagePathResponse(obj: unknown): obj is {
  imagePath: string;
} {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'imagePath' in obj &&
    typeof (obj as any).imagePath === 'string'
  );
}

export class ValidationError extends Error {
  constructor(message: string, public expectedType: string, public received: unknown) {
    const receivedType = typeof received === 'object' && received !== null 
      ? `object with keys: ${Object.keys(received).join(', ')}`
      : typeof received;
    
    super(`${message}\nExpected: ${expectedType}\nReceived: ${receivedType}\nThis usually indicates a server API change or network issue.`);
    this.name = 'ValidationError';
  }
}