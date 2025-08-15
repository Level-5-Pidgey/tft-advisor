import { useEffect, useState } from 'react';
import { useAssetContext } from '../../hooks/useAssetContext';
import { useCraftingComponents } from '../../hooks/useCraftingComponents';
import type { CompItem } from '../../types/recommendation';

interface ItemSlotProps {
	item?: CompItem;
	size?: 'small' | 'medium' | 'large';
	showTooltip?: boolean;
}

const sizeClasses = {
	small: 'w-6 h-6',
	medium: 'w-8 h-8',
	large: 'w-10 h-10',
};

export function ItemSlot({ item, size = 'medium', showTooltip = true }: ItemSlotProps) {
	const { assets } = useAssetContext();
	const [imagePath, setImagePath] = useState<string | null>(null);
	const [imageError, setImageError] = useState(false);
	const [isHovered, setIsHovered] = useState(false);
	const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
	const { components, loading: loadingComponents } = useCraftingComponents(item?.name);

	useEffect(() => {
		if (item && assets) {
			const itemData = assets.items[item.name];
			if (itemData?.image?.full) {
				setImagePath(`/assets/items/${itemData.image.full}`);
				setImageError(false);
			} else {
				setImageError(true);
				setImagePath(null);
			}
		} else {
			setImagePath(null);
			setImageError(false);
		}
	}, [item, assets]);

	const sizeClass = sizeClasses[size];

	// Determine visual state
	const isEmpty = !item;
	const isMissing = item && item.status === 'missing';
	const hasComponents = item && item.status === 'has_components';

	if (isEmpty) {
		// Empty slot - blue square
		return (
			<div
				className={`${sizeClass} bg-blue-400 border border-blue-500 rounded-sm opacity-50`}
				title='Empty item slot'
			/>
		);
	}

	return (
		<div
			className={`${sizeClass} relative border border-gray-600 rounded-sm overflow-hidden bg-gray-800 group cursor-pointer`}
			onMouseEnter={e => {
				const rect = e.currentTarget.getBoundingClientRect();
				setTooltipPosition({
					x: rect.left + rect.width / 2,
					y: rect.top - 10,
				});
				setIsHovered(true);
			}}
			onMouseLeave={() => setIsHovered(false)}
		>
			{imagePath && !imageError ? (
				<img
					src={imagePath}
					alt={item.name}
					className={`w-full h-full object-cover ${
						isMissing ? 'filter grayscale' : hasComponents ? 'filter grayscale-50' : ''
					}`}
					onError={() => setImageError(true)}
				/>
			) : (
				<div
					className={`w-full h-full bg-gray-700 flex items-center justify-center text-xs font-bold text-white ${
						isMissing ? 'filter grayscale' : ''
					}`}
				>
					{item.name.slice(0, 2).toUpperCase()}
				</div>
			)}

			{/* Status overlay */}
			{hasComponents && (
				<div className='absolute top-0 right-0 w-2 h-2 bg-yellow-400 rounded-bl-sm' title='Has components' />
			)}

			{/* Enhanced hover tooltip with visual items */}
			{showTooltip && assets && item && (
				<div
					className={`fixed bg-gray-800 border border-gray-600 rounded-lg p-3 transition-opacity duration-200 pointer-events-none z-[9999] min-w-64 ${isHovered ? 'opacity-100' : 'opacity-0'}`}
					style={{
						left: `${tooltipPosition.x}px`,
						top: `${tooltipPosition.y}px`,
						transform: 'translate(-50%, -100%)',
					}}
				>
					{/* Item name and components */}
					<div className='mb-3'>
						<h5 className='text-white font-medium text-sm mb-1'>
							{assets.items[item.name]?.name || item.name}
						</h5>
						{/* Components section */}
						<div className='flex items-center gap-1 text-xs text-gray-400 mb-2'>
							<span>Components:</span>
							{loadingComponents ? (
								<span className='text-gray-500'>Loading...</span>
							) : components.length > 0 ? (
								<div className='flex gap-1'>
									{components.map((componentId, idx) => {
										const component = assets?.items[componentId];
										return component ? (
											<div key={idx} className='w-4 h-4 relative'>
												<img
													src={`/assets/items/${component.image.full}`}
													alt={component.name}
													className='w-full h-full object-cover rounded-sm'
													title={component.name}
												/>
											</div>
										) : (
											<div key={idx} className='w-4 h-4 bg-gray-600 rounded-sm' />
										);
									})}
								</div>
							) : (
								<span className='text-gray-500'>No components required</span>
							)}
						</div>
					</div>

					{/* Alternative items */}
					{item.alternatives && item.alternatives.length > 0 && (
						<div>
							<h6 className='text-gray-300 font-medium text-xs mb-2'>Alternatives:</h6>
							<div className='grid grid-cols-4 gap-1'>
								{item.alternatives.slice(0, 8).map((altId, idx) => {
									const altItem = assets.items[altId];
									if (!altItem) {
										return (
											<div
												key={idx}
												className='w-8 h-8 bg-gray-600 rounded border border-gray-500'
											/>
										);
									}

									// For now, show all alternatives as available
									// TODO: Add logic to check if player has components for crafting
									const canCraft = true;

									return (
										<div
											key={idx}
											className='w-8 h-8 relative border border-gray-600 rounded overflow-hidden'
											title={altItem.name}
										>
											<img
												src={`/assets/items/${altItem.image.full}`}
												alt={altItem.name}
												className={`w-full h-full object-cover ${
													!canCraft ? 'filter grayscale opacity-50' : ''
												}`}
											/>
										</div>
									);
								})}
							</div>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
