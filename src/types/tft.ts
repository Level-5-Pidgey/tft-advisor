// Core TFT data types for Riot Data Dragon integration

export interface TFTVersion {
  version: string;
  lastUpdated: Date;
  isLatest: boolean;
}

export interface TFTItem {
  id: string;
  name: string;
  description: string;
  image: {
    full: string;
    sprite: string;
    group: string;
    x: number;
    y: number;
    w: number;
    h: number;
  };
  tags?: string[];
  stats?: Record<string, number>;
  depth?: number;
  from?: string[];
  into?: string[];
  isComponent: boolean;
  isCompleted: boolean;
  localImagePath?: string;
}

export interface TFTChampion {
  id: string;
  name: string;
  cost: number;
  image: {
    full: string;
    sprite: string;
    group: string;
    x: number;
    y: number;
    w: number;
    h: number;
  };
  traits: string[];
  stats: {
    hp: number;
    mana: number;
    initialMana: number;
    damage: number;
    dps: number;
    range: number;
    attackSpeed: number;
    critChance: number;
    critMultiplier: number;
    armor: number;
    magicResist: number;
  };
  ability: {
    name: string;
    description: string;
    icon: string;
    stats: Record<string, number[]>;
  };
  localImagePath?: string;
}

export interface TFTTrait {
  id: string;
  name: string;
  description: string;
  type: string;
  sets: Array<{
    style: number;
    min: number;
    max?: number;
  }>;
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

export interface TFTAugment {
  id: string;
  name: string;
  description: string;
  tier: 'silver' | 'gold' | 'prismatic';
  image: {
    full: string;
    sprite: string;
    group: string;
    x: number;
    y: number;
    w: number;
    h: number;
  };
  associatedTraits?: string[];
  localImagePath?: string;
}

export interface TFTData {
  version: string;
  items: Record<string, TFTItem>;
  champions: Record<string, TFTChampion>;
  traits: Record<string, TFTTrait>;
  augments: Record<string, TFTAugment>;
}

export interface AssetCache {
  version: string;
  lastUpdated: Date;
  data: TFTData;
  imagePaths: {
    items: Record<string, string>;
    champions: Record<string, string>;
    traits: Record<string, string>;
    augments: Record<string, string>;
  };
}

export interface DownloadProgress {
  downloaded: number;
  total: number;
  percentage: number;
  stage: 'connecting' | 'downloading' | 'extracting' | 'processing' | 'complete';
  message: string;
  speed?: number; // bytes per second
  eta?: number; // estimated time remaining in seconds
  subProgress?: {
    current: number;
    total: number;
    label: string;
  };
  startTime?: number; // timestamp when stage started
  retryAttempt?: number; // current retry attempt number
}

export interface AssetManagerConfig {
  cacheDirectory: string;
  versionsUrl: string;
  tarballBaseUrl: string;
  retryAttempts: number;
  retryDelay: number;
  enableProgressTracking: boolean;
}

export interface AssetUpdateResult {
  success: boolean;
  version?: string;
  error?: Error;
  fromCache: boolean;
  downloadedFiles?: string[];
}

// Error types for better error handling
export class AssetManagerError extends Error {
  constructor(
    message: string,
    public code: string,
    public recoverable: boolean = true
  ) {
    super(message);
    this.name = 'AssetManagerError';
  }
}

export class NetworkError extends AssetManagerError {
  constructor(message: string, public url: string) {
    super(message, 'NETWORK_ERROR', true);
  }
}

export class ExtractionError extends AssetManagerError {
  constructor(message: string, public filePath: string) {
    super(message, 'EXTRACTION_ERROR', true);
  }
}

export class ParseError extends AssetManagerError {
  constructor(message: string, public filePath: string) {
    super(message, 'PARSE_ERROR', false);
  }
}