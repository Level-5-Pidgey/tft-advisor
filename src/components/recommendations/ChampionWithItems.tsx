import { HexagonChampion } from '../HexagonChampion';
import { ItemSlot } from './ItemSlot';
import { useAssetContext } from '../../hooks/useAssetContext';
import type { CompItem, CompUnit } from '../../types/recommendation';

interface ChampionWithItemsProps {
	unit: CompUnit;
	size?: 'small' | 'medium' | 'large';
	showItemTooltips?: boolean;
}

/**
 * Helper function to convert clean champion names (TFT15_ChampionName)
 * to full asset keys (Maps/Shipping/Map22/Sets/TFTSet15/Shop/TFT15_ChampionName)
 */
function getChampionAssetKey(championName: string): string {
	// If it already has the full path, return as-is
	if (championName.startsWith('Maps/')) {
		return championName;
	}

	// Convert TFT15_ChampionName to full asset path
	return `Maps/Shipping/Map22/Sets/TFTSet15/Shop/${championName}`;
}

export function ChampionWithItems({ unit, size = 'medium', showItemTooltips = true }: ChampionWithItemsProps) {
	const { assets } = useAssetContext();

	if (!assets) {
		return <div className='w-16 h-20 bg-gray-700 rounded animate-pulse' />;
	}

	// Get the full asset key for champion lookup
	const championAssetKey = getChampionAssetKey(unit.name);
	const championData = assets.champions[championAssetKey];
	if (!championData) {
		return (
			<div className='flex flex-col items-center gap-1'>
				<div className='w-16 h-16 bg-gray-700 rounded text-white text-xs flex items-center justify-center'>
					{unit.name}
				</div>
			</div>
		);
	}

	// Determine if champion should be grayscale
	const isChampionMissing = unit.status === 'missing';
	const isChampionUpgradable = unit.status === 'upgradable';

	return (
		<div className='flex flex-col items-center gap-1'>
			{/* Item slots above champion - always reserve space to maintain alignment */}
			<div className='flex gap-1 h-6'>
				{unit.items.some((item: CompItem | undefined) => item !== undefined) ? (
					<>
						<ItemSlot item={unit.items[0]} size='small' showTooltip={showItemTooltips} />
						<ItemSlot item={unit.items[1]} size='small' showTooltip={showItemTooltips} />
						<ItemSlot item={unit.items[2]} size='small' showTooltip={showItemTooltips} />
					</>
				) : (
					<div className='invisible'>{/* Invisible placeholder to maintain consistent height */}</div>
				)}
			</div>

			{/* Champion hexagon */}
			<div className={`relative ${isChampionMissing ? 'filter grayscale' : ''}`}>
				<HexagonChampion champion={championData} starLevel={unit.stars} size={size} traits={assets.traits} />

				{/* Upgradable indicator */}
				{isChampionUpgradable && (
					<div
						className='absolute top-0 right-0 w-4.5 h-4.5 rounded-full flex bg-yellow-400 text-black items-center justify-center text-m shadow-xl'
						title='Can be upgraded'
						style={{
							transform: 'translate(-10%, 15%)',
							textShadow: '0 1px 0 rgba(0,0,0,0.2)',
						}}
					>
						↗
					</div>
				)}
			</div>
		</div>
	);
}
