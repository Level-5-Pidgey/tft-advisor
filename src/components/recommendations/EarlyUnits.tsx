import { HexagonChampion } from '../HexagonChampion';
import { useAssetContext } from '../../hooks/useAssetContext';
import type { CompUnit } from '../../types/recommendation';

interface EarlyUnitsProps {
	units: CompUnit[];
	maxUnits?: number;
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

export function EarlyUnits({ units, maxUnits = 5 }: EarlyUnitsProps) {
	const { assets } = useAssetContext();

	if (!assets) {
		return (
			<div className='p-3'>
				<h4 className='text-sm font-semibold text-gray-300 mb-2'>Early Units</h4>
				<div className='flex gap-2'>
					{Array.from({ length: Math.min(units.length, maxUnits) }).map((_, index) => (
						<div key={index} className='w-14 h-16 bg-gray-700 rounded animate-pulse' />
					))}
				</div>
			</div>
		);
	}

	const displayUnits = units.slice(0, maxUnits);

	return (
		<div className='p-3'>
			<h4 className='text-sm font-semibold text-gray-300 mb-2'>Early Units</h4>
			<div className='flex gap-2 flex-wrap'>
				{displayUnits.map((unit, index) => {
					const championData = assets.champions[getChampionAssetKey(unit.name)];

					if (!championData) {
						return (
							<div
								key={`${unit.name}-${index}`}
								className='w-14 h-16 bg-gray-700 rounded flex items-center justify-center text-xs text-white'
								title={unit.name}
							>
								{unit.name.slice(0, 3).toUpperCase()}
							</div>
						);
					}

					const isMissing = unit.status === 'missing';
					const isUpgradable = unit.status === 'upgradable';

					return (
						<div
							key={`${unit.name}-${index}`}
							className={`relative ${isMissing ? 'filter grayscale' : ''}`}
						>
							{/* Upgradable glow effect */}
							{isUpgradable && (
								<div className='absolute inset-0 bg-gradient-to-r from-yellow-400 to-orange-400 rounded-full opacity-20 blur-sm animate-pulse' />
							)}

							<HexagonChampion
								champion={championData}
								starLevel={unit.stars}
								size='small'
								traits={assets.traits}
							/>

							{/* Upgradable indicator */}
							{isUpgradable && (
								<div
									className='absolute -top-1 -right-1 w-3 h-3 bg-yellow-400 rounded-full flex items-center justify-center text-gray-900 text-xs font-bold shadow-lg'
									title='Can be upgraded'
								>
									↑
								</div>
							)}
						</div>
					);
				})}

				{/* Show count if more units than displayed */}
				{units.length > maxUnits && (
					<div className='w-14 h-16 bg-gray-700 border border-gray-600 rounded flex items-center justify-center text-xs text-gray-300'>
						+{units.length - maxUnits}
					</div>
				)}
			</div>
		</div>
	);
}
