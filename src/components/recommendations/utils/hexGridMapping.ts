/**
 * Convert x/y coordinates to hex grid position for positioning grid display
 * TFT board is 4 rows x 7 columns with staggered rows
 */

export interface HexPosition {
	row: number;
	col: number;
	isStaggered: boolean;
}

/**
 * Convert x/y coordinates to hex grid position
 *
 * @param x X coordinate (0-6)
 * @param y Y coordinate (0-3)
 * @returns Hex position with row, col, and stagger info
 */
export function coordsToHexPosition(x: number, y: number): HexPosition {
	// Clamp coordinates to valid ranges
	const clampedX = Math.max(0, Math.min(6, x));
	const clampedY = Math.max(0, Math.min(3, y));

	return {
		row: clampedY,
		col: clampedX,
		isStaggered: clampedY % 2 === 1, // Rows 1 and 3 are staggered
	};
}

/**
 * Get CSS transform for hex position
 *
 * @param position Hex position from coordsToHexPosition
 * @param hexSize Size of each hex in pixels
 * @returns CSS transform string
 */
export function getHexTransform(position: HexPosition, hexSize: number = 40): string {
	const { row, col, isStaggered } = position;

	// Base spacing - increased for better readability
	const xSpacing = hexSize * 1.05; // Increased horizontal space between champions
	const ySpacing = hexSize * 1.0; // Increased vertical space between rows

	// Calculate position
	const x = col * xSpacing + (isStaggered ? xSpacing * 0.5 : 0);
	const y = row * ySpacing;

	return `translate(${x}px, ${y}px)`;
}

/**
 * Get all valid hex positions for the 4x7 grid
 *
 * @returns Array of all 28 hex positions
 */
export function getAllHexPositions(): HexPosition[] {
	const positions: HexPosition[] = [];

	for (let row = 0; row < 4; row++) {
		for (let col = 0; col < 7; col++) {
			positions.push({
				row,
				col,
				isStaggered: row % 2 === 1,
			});
		}
	}

	return positions;
}
