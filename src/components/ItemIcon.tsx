import { useEffect, useState } from 'react';
import { type TFTItem } from '../types/tft';

interface ItemIconProps {
	item: TFTItem;
	size?: 'tiny' | 'small' | 'medium' | 'large';
	onClick?: () => void;
	draggable?: boolean;
	onDragStart?: (e: React.DragEvent) => void;
	onDragOver?: (e: React.DragEvent) => void;
	onDrop?: (e: React.DragEvent) => void;
	isDragTarget?: boolean;
}

const sizeClasses = {
	tiny: 'w-6 h-6',
	small: 'w-8 h-8',
	medium: 'w-12 h-12',
	large: 'w-16 h-16',
};

export function ItemIcon({ 
	item, 
	size = 'medium', 
	onClick, 
	draggable = false,
	onDragStart,
	onDragOver,
	onDrop,
	isDragTarget = false
}: ItemIconProps) {
	const [imagePath, setImagePath] = useState<string | null>(null);
	const [imageError, setImageError] = useState(false);

	useEffect(() => {
		// Use the image path from public assets
		if (item.image?.full) {
			const imageUrl = `/assets/items/${item.image.full}`;
			setImagePath(imageUrl);
			setImageError(false);
		} else {
			setImageError(true);
			setImagePath(null);
		}
	}, [item]);

	const handleDragOver = (e: React.DragEvent) => {
		if (onDragOver) {
			e.preventDefault();
			onDragOver(e);
		}
	};

	return (
		<div
			className={`${sizeClasses[size]} relative ${draggable ? 'cursor-move' : 'cursor-pointer'} group ${
				isDragTarget ? 'ring-2 ring-blue-400' : ''
			}`}
			onClick={onClick}
			title={`${item.name}: ${item.description}`}
			draggable={draggable}
			onDragStart={onDragStart}
			onDragOver={handleDragOver}
			onDrop={onDrop}
		>
			{imagePath && !imageError ? (
				<img
					src={imagePath}
					alt={item.name}
					className='w-full h-full object-cover rounded border-2 border-gray-300 group-hover:border-blue-400 transition-colors'
					onError={() => setImageError(true)}
				/>
			) : (
				<div className='w-full h-full bg-gray-700 rounded border-2 border-gray-300 flex items-center justify-center text-xs text-white font-bold'>
					{imageError ? item.name.slice(0, 2).toUpperCase() : '...'}
				</div>
			)}
		</div>
	);
}
