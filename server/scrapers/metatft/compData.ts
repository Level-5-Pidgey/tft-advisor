import type { BaseScrapedData } from '../BaseScraper';

/**
 * Root response from MetaTFT compositions API
 */
export interface MetaTftCompsData extends BaseScrapedData {
	results: {
		data: {
			/** Numeric identifier for the current cluster/meta version */
			cluster_id: number;
			/** Dictionary of all available compositions keyed by composition ID */
			cluster_details: ClusterDictionary;
			/** TFT set identifier (e.g., "TFTSet15") */
			tft_set: string;
		};
	};
	/** Top-level cluster ID (should match results.data.cluster_id) */
	cluster_id: number;
	/** Top-level TFT set identifier */
	tft_set: string;
}

/**
 * Name component for a composition with scoring
 */
export interface MetaTftCompName {
	/** Display name (e.g., "TFT15_Heartsteel", "TFT15_Kaisa") */
	name: string;
	/** Type of component that defines this composition */
	type: 'trait' | 'unit' | 'augment';
	/** Relevance/importance score for this name component */
	score: number;
}

/**
 * Item build recommendation for a specific unit
 */
export interface MetaTftBuild {
	/** Unit identifier that should receive these items */
	unit: string;
	/** Array of item names in priority order */
	buildName: string[];
	/** Score indicating how optimal this build is */
	score: number;
}

/**
 * Detailed information about a specific team composition cluster
 */
export interface ClusterDetails {
	/** Numeric cluster identifier */
	Cluster: number;

	/**
	 * Comma-separated string of core units for the composition
	 * Example: "TFT15_Kaisa,TFT15_Kassadin,TFT15_Malzahar"
	 */
	units_string: string;

	/**
	 * Comma-separated string of traits with levels
	 * Example: "TFT15_Void_6,TFT15_Challenger_2,TFT15_Warrior_3"
	 */
	traits_string: string;

	/** Array of name components that define this composition */
	name: MetaTftCompName[];

	/** Performance statistics for this composition */
	overall: {
		/** Number of games analyzed for this composition */
		count: number;
		/** Average placement (1st = 1.0, 8th = 8.0) */
		avg: number;
	};

	/**
	 * Array of unit names that should be prioritized for 3-starring
	 * These are typically the main carry units
	 */
	stars: string[];

	/**
	 * Recommended item builds for each unit in the composition
	 * Maps units to their optimal item combinations
	 */
	builds: MetaTftBuild[];
}

/**
 * Dictionary mapping composition IDs to their detailed cluster information
 */
export interface ClusterDictionary {
	[clusterId: `${number}`]: ClusterDetails;
}
