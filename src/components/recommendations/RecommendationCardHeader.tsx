import { calculateTier, getTierColors } from './utils/tierCalculation';
import type { CompositionRecommendation } from '../../types/recommendation';

interface RecommendationCardHeaderProps {
	recommendation: CompositionRecommendation;
	isExpanded: boolean;
	onToggle: () => void;
}

export function RecommendationCardHeader({ recommendation, isExpanded, onToggle }: RecommendationCardHeaderProps) {
	const tier = recommendation.tier || calculateTier(recommendation.score);
	const tierColors = getTierColors(tier);

	return (
		<div className='flex items-center justify-between p-3 cursor-pointer' onClick={onToggle}>
			<div className='flex items-center gap-3'>
				{/* Tier badge */}
				<div
					className={`
						w-8 h-8 rounded-full flex items-center justify-center font-bold text-lg
						${tierColors.bg} ${tierColors.text} ${tierColors.border} border-2
						shadow-lg
					`}
				>
					{tier}
				</div>

				{/* Composition name */}
				<h3 className='text-lg font-semibold text-white'>{recommendation.name}</h3>
			</div>

			<div className='flex items-center gap-3'>
				{/* Playstyle tag */}
				{recommendation.playstyle && (
					<span className='px-2 py-1 bg-yellow-600 text-yellow-100 text-sm rounded-full font-medium'>
						{recommendation.playstyle}
					</span>
				)}

				{/* Score */}
				<span className='text-gray-300 text-sm font-medium'>{Math.round(recommendation.score)}%</span>

				{/* Expand/collapse arrow */}
				<div
					className={`
						text-gray-400 transition-transform duration-200
						${isExpanded ? 'rotate-180' : 'rotate-0'}
					`}
				>
					<svg width='20' height='20' viewBox='0 0 20 20' fill='currentColor' className='w-5 h-5'>
						<path
							fillRule='evenodd'
							d='M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z'
							clipRule='evenodd'
						/>
					</svg>
				</div>
			</div>
		</div>
	);
}
