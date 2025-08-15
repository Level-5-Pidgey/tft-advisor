import { useState } from 'react';
import { RecommendationCardHeader } from './RecommendationCardHeader';
import { ChampionWithItems } from './ChampionWithItems';
import { ComponentPriority } from './ComponentPriority';
import { EarlyUnits } from './EarlyUnits';
import { PositioningGrid } from './PositioningGrid';
import type { CompositionRecommendation } from '../../types/recommendation';

interface RecommendationCardProps {
	recommendation: CompositionRecommendation;
	playerItems?: Record<string, number>;
	onGuideClick?: (url: string) => void;
	defaultExpanded?: boolean;
}

export function RecommendationCard({
	recommendation,
	playerItems = {},
	onGuideClick,
	defaultExpanded = false,
}: RecommendationCardProps) {
	const [isExpanded, setIsExpanded] = useState(defaultExpanded);

	const handleToggle = () => {
		setIsExpanded(!isExpanded);
	};

	const handleGuideClick = () => {
		if (recommendation.guideUrl && onGuideClick) {
			onGuideClick(recommendation.guideUrl);
		}
	};

	// Combine early and late units for component priority calculation
	const allUnits = [...recommendation.units.early, ...recommendation.units.late];

	return (
		<div className='bg-gray-900 border border-gray-700 rounded-lg shadow-lg overflow-hidden'>
			{/* Header - always visible */}
			<RecommendationCardHeader recommendation={recommendation} isExpanded={isExpanded} onToggle={handleToggle} />

			{/* Main champions row - always visible */}
			<div className='px-3 pb-3'>
				<div className='flex gap-3 justify-start flex-wrap'>
					{recommendation.units.late.map((unit, index) => (
						<ChampionWithItems
							key={`${unit.name}-${index}`}
							unit={unit}
							size='medium'
							showItemTooltips={true}
						/>
					))}
				</div>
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
