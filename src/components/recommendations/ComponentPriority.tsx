import { useEffect, useState } from 'react';
import { useAssetContext } from '../../hooks/useAssetContext';
import { calculateComponentPriority, getComponentStatus } from './utils/componentPriority';
import type { CompositionRecommendation, CompUnit } from '../../types/recommendation';

interface ComponentPriorityProps {
	composition: CompositionRecommendation;
	units: CompUnit[];
	playerItems?: Record<string, number>;
	maxComponents?: number;
}

export function ComponentPriority({ composition, units, playerItems = {}, maxComponents = 4 }: ComponentPriorityProps) {
	const { assets } = useAssetContext();
	const [priorityComponents, setPriorityComponents] = useState<string[]>([]);

	useEffect(() => {
		if (assets) {
			const loadPriority = async () => {
				try {
					const priority = await calculateComponentPriority(composition, playerItems);
					setPriorityComponents(priority.slice(0, maxComponents));
				} catch (error) {
					console.error('Failed to calculate component priority:', error);
					setPriorityComponents([]);
				}
			};

			loadPriority();
		}
	}, [composition, units, assets, playerItems, maxComponents]);

	if (!assets || priorityComponents.length === 0) {
		return (
			<div className='p-3'>
				<h4 className='text-sm font-semibold text-gray-300 mb-2'>Component Priority</h4>
				<div className='flex gap-2'>
					{Array.from({ length: maxComponents }).map((_, index) => (
						<div key={index} className='w-8 h-8 bg-gray-700 rounded animate-pulse' />
					))}
				</div>
			</div>
		);
	}

	return (
		<div className='p-3'>
			<h4 className='text-sm font-semibold text-gray-300 mb-2'>Component Priority</h4>
			<div className='flex items-center gap-2'>
				{priorityComponents.map((componentId, index) => {
					const componentData = assets.items[componentId];
					const status = getComponentStatus(componentId, playerItems);
					const isMissing = status === 'missing';

					return (
						<div key={componentId} className='flex items-center gap-2'>
							{/* Component image */}
							<div
								className={`w-8 h-8 border border-gray-600 rounded bg-gray-800 overflow-hidden ${
									isMissing ? 'filter grayscale' : ''
								}`}
								title={componentData?.name || componentId}
							>
								{componentData?.image?.full ? (
									<img
										src={`/assets/items/${componentData.image.full}`}
										alt={componentData.name}
										className='w-full h-full object-cover'
										onError={e => {
											e.currentTarget.style.display = 'none';
											const nextElement = e.currentTarget
												.nextElementSibling as HTMLElement | null;
											if (nextElement) {
												nextElement.style.display = 'flex';
											}
										}}
									/>
								) : null}
								<div className='w-full h-full bg-gray-700 flex items-center justify-center text-xs font-bold text-white hidden'>
									{componentId.slice(0, 2).toUpperCase()}
								</div>
							</div>

							{/* Arrow separator (except for last item) */}
							{index < priorityComponents.length - 1 && (
								<div className='text-gray-500'>
									<svg width='12' height='12' viewBox='0 0 12 12' fill='currentColor'>
										<path d='M4 2l4 4-4 4V2z' />
									</svg>
								</div>
							)}
						</div>
					);
				})}
			</div>
		</div>
	);
}
