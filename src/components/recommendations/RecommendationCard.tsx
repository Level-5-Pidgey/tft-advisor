import { useState } from 'react';
import { RecommendationCardHeader } from './RecommendationCardHeader';
import { ChampionWithItems } from './ChampionWithItems';
import { ComponentPriority } from './ComponentPriority';
import { EarlyUnits } from './EarlyUnits';
import { PositioningGrid } from './PositioningGrid';
import { useAssetContext } from '../../hooks/useAssetContext';
import { useBoardState } from '../../stores/boardState';
import { findChampionByName } from '../../utils/assetLookup';
import type { CompositionRecommendation, CompUnit } from '../../types/recommendation';

interface RecommendationCardProps {
	recommendation: CompositionRecommendation;
	playerItems?: Record<string, number>;
	onGuideClick?: (url: string) => void;
	defaultExpanded?: boolean;
}

/**
 * Sort units by: star level (desc) → number of items (desc) → unit cost (desc) → alphabetical (asc)
 */
function sortUnits(units: CompUnit[]): CompUnit[] {
	return [...units].sort((a, b) => {
		// 1. Star level (descending)
		if (a.stars !== b.stars) {
			return b.stars - a.stars;
		}

		// 2. Number of items (descending)
		const aItemCount = a.items.filter(item => item !== null && item !== undefined).length;
		const bItemCount = b.items.filter(item => item !== null && item !== undefined).length;
		if (aItemCount !== bItemCount) {
			return bItemCount - aItemCount;
		}

		// 3. Unit cost (descending)
		const aChampionData = findChampionByName(a.name);
		const bChampionData = findChampionByName(b.name);
		const aCost = aChampionData?.cost || 0;
		const bCost = bChampionData?.cost || 0;
		if (aCost !== bCost) {
			return bCost - aCost;
		}

		// 4. Alphabetical (ascending)
		return a.name.localeCompare(b.name);
	});
}

export function RecommendationCard({
	recommendation,
	playerItems = {},
	onGuideClick,
	defaultExpanded = false,
}: RecommendationCardProps) {
	const [isExpanded, setIsExpanded] = useState(defaultExpanded);
	const { assets } = useAssetContext();
	const { contestedUnits } = useBoardState();

	const handleToggle = () => {
		setIsExpanded(!isExpanded);
	};

	const handleGuideClick = () => {
		if (recommendation.guideUrl && onGuideClick) {
			onGuideClick(recommendation.guideUrl);
		}
	};

	// Sort late units for display
	const sortedLateUnits = assets ? sortUnits(recommendation.units.late) : recommendation.units.late;

	// Combine early and late units for component priority calculation
	const allUnits = [...recommendation.units.early, ...recommendation.units.late];

	return (
		<div className='bg-gray-900 border border-gray-700 rounded-lg shadow-lg overflow-hidden'>
			{/* Header - always visible */}
			<RecommendationCardHeader recommendation={recommendation} isExpanded={isExpanded} onToggle={handleToggle} />

			{/* Main champions row - always visible */}
			<div className='px-3 pb-3'>
				<div className='flex gap-3 justify-start flex-wrap'>
					{sortedLateUnits.map((unit, index) => {
						const contestationLevel = contestedUnits[unit.name];
						return (
							<ChampionWithItems
								key={`${unit.name}-${index}`}
								unit={unit}
								size='medium'
								showItemTooltips={true}
								contestationLevel={contestationLevel}
							/>
						);
					})}
				</div>

				{/* Contestation warning */}
				{(() => {
					const contestedUnitsInComp = sortedLateUnits.filter(unit => contestedUnits[unit.name]);
					const highlyContestedUnits = contestedUnitsInComp.filter(
						unit => contestedUnits[unit.name] === 'high' || contestedUnits[unit.name] === 'very-high'
					);

					if (contestedUnitsInComp.length > 0) {
						return (
							<div className='px-3 pb-2'>
								<div
									className={`text-xs px-2 py-1 rounded border ${
										highlyContestedUnits.length > 0
											? 'bg-red-900/30 border-red-400/50 text-red-200'
											: 'bg-orange-900/30 border-orange-400/50 text-orange-200'
									}`}
								>
									{highlyContestedUnits.length > 0
										? `⚠️ High contestation: ${highlyContestedUnits.length} units heavily contested`
										: `⚠️ Moderate contestation: ${contestedUnitsInComp.length} units contested`}
								</div>
							</div>
						);
					}
					return null;
				})()}
			</div>

			{/* Expanded content */}
			{isExpanded && (
				<div className='border-t border-gray-700'>
					<div className='grid grid-cols-1 md:grid-cols-2 gap-0'>
						{/* Left column */}
						<div className='border-b md:border-b-0 md:border-r border-gray-700'>
							<ComponentPriority
								composition={recommendation}
								units={allUnits}
								playerItems={playerItems}
								maxComponents={4}
							/>
							<div className='border-t border-gray-700'>
								<EarlyUnits units={recommendation.units.early} maxUnits={4} />
							</div>
						</div>

						{/* Right column */}
						<div className='flex flex-col'>
							<PositioningGrid units={recommendation.units.late} hexSize={48} />

							{/* Guide link in right column */}
							{recommendation.guideUrl && (
								<div className='p-3 mt-2'>
									<button
										onClick={handleGuideClick}
										className='text-blue-400 hover:text-blue-300 text-sm font-medium underline transition-colors'
									>
										View Original Guide ↗
									</button>
								</div>
							)}
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
