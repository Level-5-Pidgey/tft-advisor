import { memo, useState } from 'react';
import { type TFTData } from '../../types/tft';
import { OwnedItemsSection } from './OwnedItemsSection';
import { OwnedChampionsSection } from './OwnedChampionsSection';
import { OwnedAugmentsSection } from './OwnedAugmentsSection';
import { ContestationTracker } from './ContestationTracker';
import { useBoardState } from '../../stores/boardState';

interface BoardStateInputProps {
	data: TFTData;
	className?: string;
}

export const BoardStateInput = memo(({ data, className = '' }: BoardStateInputProps) => {
	const { clearBoard, getItemTotal, getChampionCount, getContestedUnitsCount, augments } = useBoardState();
	const [showContestationTracker, setShowContestationTracker] = useState(false);

	const totalAugments = augments.filter(augment => augment !== undefined).length;
	const contestedCount = getContestedUnitsCount();
	const hasAnyItems = getItemTotal() > 0 || getChampionCount() > 0 || totalAugments > 0 || contestedCount > 0;

	return (
		<div className={`h-full flex flex-col ${className}`}>
			{/* Main content sections */}
			<div className='flex-1 p-6 space-y-6 overflow-y-auto'>
				{/* Units Section */}
				<div>
					<h2 className='text-xl font-bold text-white border-b border-gray-600 pb-2 mb-4'>Units</h2>
					<OwnedChampionsSection data={data} className='bg-transparent p-0' />
				</div>

				{/* Items & Components Section */}
				<div>
					<h2 className='text-xl font-bold text-white border-b border-gray-600 pb-2 mb-4'>
						Items & Components
					</h2>
					<OwnedItemsSection data={data} className='bg-transparent p-0' />
				</div>

				<div>
					<div className='flex items-center justify-between border-b border-gray-600 pb-2 mb-4'>
						<div className='flex items-center gap-3'>
							<h2 className='text-xl font-bold text-white'>Contested Units</h2>
							{contestedCount > 0 && (
								<span className='text-sm text-gray-400'>
									{contestedCount} contested
								</span>
							)}
						</div>
						<button
							onClick={() => setShowContestationTracker(!showContestationTracker)}
							className='text-gray-400 hover:text-gray-300 transition-colors'
						>
							<div
								className={`
									text-gray-400 transition-transform duration-200
									${showContestationTracker ? 'rotate-180' : 'rotate-0'}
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
						</button>
					</div>

					{showContestationTracker && <ContestationTracker data={data} className='bg-transparent p-0' />}

					{!showContestationTracker && contestedCount > 0 && (
						<div className='text-sm text-gray-400'>
							{contestedCount} units marked as contested.{' '}
							<button
								onClick={() => setShowContestationTracker(true)}
								className='text-blue-400 hover:text-blue-300 underline'
							>
								Show tracker
							</button>{' '}
							to manage.
						</div>
					)}

					{!showContestationTracker && contestedCount === 0 && (
						<div className='text-sm text-gray-500'>
							Track which units other players have to get better recommendations.{' '}
							<button
								onClick={() => setShowContestationTracker(true)}
								className='text-blue-400 hover:text-blue-300 underline'
							>
								Show tracker
							</button>{' '}
							to get started.
						</div>
					)}
				</div>

				<div>
					<h2 className='text-xl font-bold text-white border-b border-gray-600 pb-2 mb-4'>Augments</h2>
					<OwnedAugmentsSection data={data} className='bg-transparent p-0' />
				</div>
			</div>

			{/* Footer with quick stats and clear action */}
			<div className='p-6 border-t border-gray-700 bg-gray-750'>
				<div className='flex items-center justify-between'>
					<div className='flex items-center gap-4 text-sm'>
						<div className='text-center'>
							<div className='text-tft-gold font-bold'>{getItemTotal()}</div>
							<div className='text-gray-400'>Items</div>
						</div>
						<div className='text-center'>
							<div className='text-tft-gold font-bold'>{getChampionCount()}</div>
							<div className='text-gray-400'>Champions</div>
						</div>
						<div className='text-center'>
							<div className='text-tft-gold font-bold'>{totalAugments}</div>
							<div className='text-gray-400'>Augments</div>
						</div>
						<div className='text-center'>
							<div className='text-orange-400 font-bold'>{contestedCount}</div>
							<div className='text-gray-400'>Contested</div>
						</div>
					</div>

					<button
						onClick={clearBoard}
						className='px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors text-sm font-medium'
						disabled={!hasAnyItems}
					>
						Clear All
					</button>
				</div>
			</div>
		</div>
	);
});

BoardStateInput.displayName = 'BoardStateInput';
