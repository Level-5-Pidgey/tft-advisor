import type { CompositionTier } from '../../../types/recommendation';

/**
 * Calculate tier classification based on composition score
 *
 * @param score Score out of 100
 * @returns Tier classification (S, A, B, C, D)
 */
export function calculateTier(score: number): CompositionTier {
	if (score >= 95) return 'S';
	if (score >= 85) return 'A';
	if (score >= 70) return 'B';
	if (score >= 55) return 'C';
	return 'D';
}

/**
 * Get tier color classes for styling
 *
 * @param tier The tier to get colors for
 * @returns Object with background and text color classes
 */
export function getTierColors(tier: CompositionTier): {
	bg: string;
	text: string;
	border: string;
} {
	switch (tier) {
		case 'S':
			return {
				bg: 'bg-gradient-to-br from-yellow-400 to-yellow-600',
				text: 'text-yellow-900',
				border: 'border-yellow-500',
			};
		case 'A':
			return {
				bg: 'bg-gradient-to-br from-gray-300 to-gray-500',
				text: 'text-gray-900',
				border: 'border-gray-400',
			};
		case 'B':
			return {
				bg: 'bg-gradient-to-br from-orange-400 to-orange-600',
				text: 'text-orange-900',
				border: 'border-orange-500',
			};
		case 'C':
			return {
				bg: 'bg-gradient-to-br from-green-400 to-green-600',
				text: 'text-green-900',
				border: 'border-green-500',
			};
		case 'D':
			return {
				bg: 'bg-gradient-to-br from-red-400 to-red-600',
				text: 'text-red-900',
				border: 'border-red-500',
			};
	}
}
