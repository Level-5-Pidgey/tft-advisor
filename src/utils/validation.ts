// Type guards for API response validation

import type { TFTData, DownloadProgress } from '../types/tft';

export function isAssetStatus(obj: unknown): obj is {
	initialized: boolean;
	isUpdating: boolean;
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
		'isUpdating' in obj &&
		'version' in obj &&
		'lastUpdated' in obj &&
		'itemCount' in obj &&
		'championCount' in obj &&
		'traitCount' in obj &&
		'augmentCount' in obj &&
		'cacheSize' in obj &&
		'isValid' in obj &&
		typeof (obj as Record<string, unknown>).initialized === 'boolean' &&
		typeof (obj as Record<string, unknown>).isUpdating === 'boolean' &&
		(typeof (obj as Record<string, unknown>).version === 'string' ||
			(obj as Record<string, unknown>).version === null) &&
		typeof (obj as Record<string, unknown>).itemCount === 'number' &&
		typeof (obj as Record<string, unknown>).championCount === 'number' &&
		typeof (obj as Record<string, unknown>).traitCount === 'number' &&
		typeof (obj as Record<string, unknown>).augmentCount === 'number' &&
		typeof (obj as Record<string, unknown>).cacheSize === 'string' &&
		typeof (obj as Record<string, unknown>).isValid === 'boolean'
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
		typeof (obj as Record<string, unknown>).success === 'boolean'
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
		typeof (obj as Record<string, unknown>).version === 'string' &&
		typeof (obj as Record<string, unknown>).items === 'object' &&
		typeof (obj as Record<string, unknown>).champions === 'object' &&
		typeof (obj as Record<string, unknown>).traits === 'object' &&
		typeof (obj as Record<string, unknown>).augments === 'object'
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
		typeof (obj as Record<string, unknown>).status === 'string' &&
		typeof (obj as Record<string, unknown>).timestamp === 'string'
	);
}

export function isImagePathResponse(obj: unknown): obj is {
	imagePath: string;
} {
	return (
		typeof obj === 'object' &&
		obj !== null &&
		'imagePath' in obj &&
		typeof (obj as Record<string, unknown>).imagePath === 'string'
	);
}

export function isDownloadProgress(obj: unknown): obj is DownloadProgress {
	if (typeof obj !== 'object' || obj === null) {
		return false;
	}

	const progress = obj as Record<string, unknown>;
	const validStages = ['connecting', 'downloading', 'extracting', 'processing', 'complete'];

	return (
		'downloaded' in progress &&
		'total' in progress &&
		'percentage' in progress &&
		'stage' in progress &&
		'message' in progress &&
		typeof progress.downloaded === 'number' &&
		typeof progress.total === 'number' &&
		typeof progress.percentage === 'number' &&
		typeof progress.stage === 'string' &&
		validStages.includes(progress.stage as string) &&
		typeof progress.message === 'string'
	);
}

export class ValidationError extends Error {
	constructor(
		message: string,
		public expectedType: string,
		public received: unknown
	) {
		const receivedType =
			typeof received === 'object' && received !== null
				? `object with keys: ${Object.keys(received).join(', ')}`
				: typeof received;

		super(
			`${message}\nExpected: ${expectedType}\nReceived: ${receivedType}\nThis usually indicates a server API change or network issue.`
		);
		this.name = 'ValidationError';
	}
}
