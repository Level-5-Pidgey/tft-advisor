/**
 * Detailed composition data from MetaTFT's comp_details API
 */
export interface MetaTftCompDetails {
	results: {
		/** Overall performance statistics for this composition */
		overall: PlacementData;
		/** Leveling patterns and timing data */
		final_levels: LevellingData[];
		/** Early game unit combinations by level */
		early_options: EarlyOptionsDictionary;
	};
	/** TFT set identifier */
	tft_set: string;
	/** Queue type identifier */
	queue_id: number;
	/** Cluster identifier matching the main composition data */
	cluster_id: number;
}

/**
 * Base interface for data with sample count
 */
export interface CountedData {
	/** Number of games/samples this data represents */
	count: number;
}

/**
 * Performance data with average placement
 */
export interface PlacementData extends CountedData {
	/** Average placement (1.0 = 1st place, 8.0 = 8th place) */
	avg: number;
}

/**
 * Leveling timing and frequency data
 */
export interface LevellingData extends CountedData {
	/** Player level reached */
	level: number;
	/** Round number when this level was typically reached */
	round: `${number}`;
	/** Stage number when this level was typically reached */
	stage: `${number}`;
}

/**
 * Dictionary of early game options organized by player level
 */
export interface EarlyOptionsDictionary {
	/** Player level as key, array of unit combinations as value */
	[level: number]: EarlyOption[];
}

/**
 * Specific early game unit combination with performance data
 */
export interface EarlyOption extends PlacementData {
	/** Ampersand-separated list of unit names (e.g., "TFT15_Kaisa&TFT15_Kassadin") */
	unit_list: string;
	/** Player level when this combination is recommended */
	level: number;
	/** Win rate percentage for this early game combination */
	win: number;
}
