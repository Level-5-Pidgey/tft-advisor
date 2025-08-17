import { HexagonChampion } from '../HexagonChampion';
import { ItemSlot } from './ItemSlot';
import { useAssetContext } from '../../hooks/useAssetContext';
import { findChampionByName } from '../../utils/assetLookup';
import type { CompItem, CompUnit } from '../../types/recommendation';
import type { ContestationLevel } from '../../types/contestation';

interface ChampionWithItemsProps {
	unit: CompUnit;
	size?: 'small' | 'medium' | 'large';
	showItemTooltips?: boolean;
	contestationLevel?: ContestationLevel;
	contestationPenalty?: number;
}

/**
 * Classify unit importance for contestation penalty understanding
 */
function classifyUnitImportance(unit: CompUnit, championData?: TFTChampion): 'carry' | 'high-cost' | 'support' {
	// Check if unit is a carry (has items or is 3-star)
	const hasItems = unit.items.some(item => item !== null && item !== undefined);
	const isThreeStar = unit.stars >= 3;

	if (hasItems || isThreeStar) {
		return 'carry';
	}

	// Check if unit is high cost (4-5 cost)
	const unitCost = championData?.cost || 1;
	if (unitCost >= 4) {
		return 'high-cost';
	}

	// Otherwise, it's a support unit
	return 'support';
}

// Contestation styling configuration
const contestationStyles: Record<
	ContestationLevel,
	{
		borderColor: string;
		bgColor: string;
		textColor: string;
		playerCount: string;
	}
> = {
	low: {
		borderColor: 'border-yellow-400',
		bgColor: 'bg-yellow-900/50',
		textColor: 'text-yellow-200',
		playerCount: '2',
	},
	medium: {
		borderColor: 'border-orange-400',
		bgColor: 'bg-orange-900/50',
		textColor: 'text-orange-200',
		playerCount: '4',
	},
	high: {
		borderColor: 'border-red-400',
		bgColor: 'bg-red-900/50',
		textColor: 'text-red-200',
		playerCount: '6',
	},
	'very-high': {
		borderColor: 'border-red-600',
		bgColor: 'bg-red-900/70',
		textColor: 'text-red-100',
		playerCount: '7+',
	},
};

export function ChampionWithItems({
	unit,
	size = 'medium',
	showItemTooltips = true,
	contestationLevel,
	contestationPenalty,
}: ChampionWithItemsProps) {
	const { assets } = useAssetContext();

	if (!assets) {
		return <div className='w-16 h-20 bg-gray-700 rounded animate-pulse' />;
	}

	// Find champion data using efficient O(1) lookup
	const championData = findChampionByName(unit.name);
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

	// DEBUG: Log unit status for debugging
	console.log(
		`[DEBUG] Unit ${unit.name}: status=${unit.status}, stars=${unit.stars}, grayscale=${isChampionMissing}`
	);

	// Filter out null/undefined items and only render slots for actual items
	const actualItems = unit.items.filter((item): item is CompItem => item !== null && item !== undefined);
	const hasItems = actualItems.length > 0;

	// Classify unit importance for contestation tooltips
	const unitImportance = classifyUnitImportance(unit, championData);
	const importanceLabels = {
		carry: 'Carry Unit',
		'high-cost': 'High Cost Unit',
		support: 'Support Unit',
	};
	const importanceDescriptions = {
		carry: 'Heavy contestation penalty (has items or 3★)',
		'high-cost': 'Moderate contestation penalty (4-5 cost)',
		support: 'Light contestation penalty (support role)',
	};

	return (
		<div className='flex flex-col items-center gap-1'>
			{/* Item slots above champion - only show if champion has items */}
			{hasItems ? (
				<div className='flex gap-1 h-6'>
					{actualItems.map((item, index) => (
						<ItemSlot key={index} item={item} size='small' showTooltip={showItemTooltips} />
					))}
				</div>
			) : (
				<div className='h-6'>{/* Empty space to maintain alignment when no items */}</div>
			)}

			{/* Champion hexagon */}
			<div
				className={`relative ${isChampionMissing ? 'filter grayscale' : ''}`}
				title={`Status: ${unit.status}, Stars: ${unit.stars}`}
			>
				<HexagonChampion champion={championData} starLevel={unit.stars} size={size} traits={assets.traits} />

				{/* Upgradable indicator - top right */}
				{isChampionUpgradable && !contestationLevel && (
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

				{/* Contestation indicator - top left when alone, top right when no upgradable */}
				{contestationLevel && !isChampionUpgradable && (
					<div
						className={`absolute top-0 right-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shadow-xl border-2
							${contestationStyles[contestationLevel].bgColor} 
							${contestationStyles[contestationLevel].borderColor}
							${contestationStyles[contestationLevel].textColor}`}
						title={`Contested by ${contestationStyles[contestationLevel].playerCount} players
${importanceLabels[unitImportance]} - ${importanceDescriptions[unitImportance]}${
							contestationPenalty
								? `
Penalty: ${contestationPenalty}`
								: ''
						}`}
						style={{
							transform: 'translate(-10%, 15%)',
							textShadow: '0 1px 0 rgba(0,0,0,0.5)',
						}}
					>
						{contestationStyles[contestationLevel].playerCount}
					</div>
				)}

				{/* Contestation indicator - top left when upgradable is present */}
				{contestationLevel && isChampionUpgradable && (
					<div
						className={`absolute top-0 left-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shadow-xl border-2
							${contestationStyles[contestationLevel].bgColor} 
							${contestationStyles[contestationLevel].borderColor}
							${contestationStyles[contestationLevel].textColor}`}
						title={`Contested by ${contestationStyles[contestationLevel].playerCount} players
${importanceLabels[unitImportance]} - ${importanceDescriptions[unitImportance]}${
							contestationPenalty
								? `
Penalty: ${contestationPenalty}`
								: ''
						}`}
						style={{
							transform: 'translate(10%, 15%)',
							textShadow: '0 1px 0 rgba(0,0,0,0.5)',
						}}
					>
						{contestationStyles[contestationLevel].playerCount}
					</div>
				)}

				{/* Upgradable indicator when contestation is present - top right */}
				{isChampionUpgradable && contestationLevel && (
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
