import { HexagonChampion } from '../HexagonChampion';
import { useAssetContext } from '../../hooks/useAssetContext';
import { getAllHexPositions, getHexTransform } from './utils/hexGridMapping';
import type { CompUnit } from '../../types/recommendation';

interface PositioningGridProps {
	units: CompUnit[];
	hexSize?: number;
}

/**
 * Helper function to convert clean champion names to full asset keys
 */
function getChampionAssetKey(championName: string): string {
	if (championName.startsWith('Maps/')) {
		return championName;
	}
	return `Maps/Shipping/Map22/Sets/TFTSet15/Shop/${championName}`;
}

export function PositioningGrid({ units, hexSize = 32 }: PositioningGridProps) {
	const { assets } = useAssetContext();

	if (!assets) {
		return (
			<div className='p-3'>
				<h4 className='text-sm font-semibold text-gray-300 mb-2'>Positioning</h4>
				<div className='w-72 h-32 bg-gray-700 rounded animate-pulse' />
			</div>
		);
	}

	// Get all grid positions
	const allPositions = getAllHexPositions();

	// Create a map of positioned units
	const positionedUnits = new Map<string, CompUnit>();
	units.forEach(unit => {
		if (unit.position) {
			const key = `${unit.position.x}-${unit.position.y}`;
			positionedUnits.set(key, unit);
		}
	});

	// Calculate container dimensions with increased spacing
	const containerWidth = 7 * hexSize * 1.1 + hexSize * 0.2; // Account for increased hex spacing
	const containerHeight = 4 * hexSize * 1.0 + hexSize * 0.2; // Account for increased row spacing

	return (
		<div className='p-1'>
			<h4 className='text-sm font-semibold text-gray-300 mb-2'>Positioning</h4>
			<div
				className='relative p-1'
				style={{
					width: `${containerWidth}px`,
					height: `${containerHeight}px`,
				}}
			>
				{allPositions.map(position => {
					const key = `${position.col}-${position.row}`;
					const unit = positionedUnits.get(key);
					const transform = getHexTransform(position, hexSize);

					if (unit) {
						const championData = assets.champions[getChampionAssetKey(unit.name)];
						if (championData) {
							const isMissing = unit.status === 'missing';
							
							// Apply offset to champion elements to center them with their text elements
							const championTransform = transform.replace(
								/translate\(([^,]+),\s*([^)]+)\)/,
								(_, x, y) => `translate(${parseFloat(x) - 4}px, ${parseFloat(y) - 6}px)`
							);

							return (
								<div
									key={key}
									className={`absolute ${isMissing ? 'filter grayscale' : ''}`}
									style={{ transform: championTransform }}
								>
									<HexagonChampion
										champion={championData}
										starLevel={unit.stars}
										size='small'
										traits={assets.traits}
									/>
								</div>
							);
						}
					}

					// Empty hex position
					return (
						<div key={key} className='absolute' style={{ transform }}>
							<div
								className='border border-gray-600 border-opacity-30 bg-gray-700 bg-opacity-20'
								style={{
									width: `${hexSize}px`,
									height: `${hexSize}px`,
									clipPath: 'polygon(50% 0%, 93.3% 25%, 93.3% 75%, 50% 100%, 6.7% 75%, 6.7% 25%)',
								}}
							/>
						</div>
					);
				})}
			</div>
		</div>
	);
}
