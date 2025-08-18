import { memo, useMemo, useState } from 'react';
import { type TFTData, type TFTItem } from '../../types/tft';
import { useBoardState } from '../../stores/boardState';
import { ItemIcon } from '../ItemIcon';

interface OwnedItemsSectionProps {
	data: TFTData;
	className?: string;
}

interface CompactItemProps {
	item: TFTItem;
	count: number;
	itemId: string;
	onAdd: () => void;
	onRemove: () => void;
	isDraggable?: boolean;
	onDragStart?: (e: React.DragEvent) => void;
	onDragEnd?: () => void;
	onDragOver?: (e: React.DragEvent) => void;
	onDragLeave?: () => void;
	onDrop?: (e: React.DragEvent) => void;
	isHovered?: boolean;
	craftableItemName?: string;
}

function CompactItem({
	item,
	count,
	onAdd,
	onRemove,
	isDraggable = false,
	onDragStart,
	onDragEnd,
	onDragOver,
	onDragLeave,
	onDrop,
	isHovered = false,
	craftableItemName,
}: CompactItemProps) {
	// Additional safety check - don't render if count is 0 or negative
	if (!item || count <= 0) {
		return null;
	}

	// Ensure count is always at least 1 for display purposes
	const displayCount = Math.max(1, count);

	return (
		<div
			onClick={onAdd}
			onContextMenu={e => {
				e.preventDefault();
				onRemove();
			}}
			className={`group relative ${isDraggable ? 'cursor-move' : 'cursor-pointer'} flex-shrink-0 ${
				isHovered ? 'ring-2 ring-green-400' : ''
			}`}
			style={{ width: '90px' }}
			draggable={isDraggable}
			onDragStart={onDragStart}
			onDragEnd={onDragEnd}
			onDragOver={onDragOver}
			onDragLeave={onDragLeave}
			onDrop={onDrop}
		>
			{/* Main item container */}
			<div className='bg-gray-700 border border-gray-600 rounded-lg p-2 hover:bg-gray-600 transition-colors'>
				{/* Icon */}
				<div className='flex justify-center mb-2'>
					<ItemIcon item={item} size='small' />
				</div>

				{/* Item name */}
				<div className='text-xs text-white text-center truncate leading-tight'>{item.name}</div>
			</div>

			{/* Quantity badge */}
			{displayCount > 1 && (
				<div
					className='absolute -top-2 -right-2 text-black text-xs rounded-full min-w-[18px] h-[18px] flex items-center justify-center font-bold border border-gray-800 shadow-sm z-10'
					style={{ backgroundColor: '#c9aa71' }}
				>
					{displayCount > 99 ? '99+' : displayCount}
				</div>
			)}

			{/* Craft preview tooltip */}
			{isHovered && craftableItemName && (
				<div className='absolute -top-8 left-1/2 transform -translate-x-1/2 bg-green-600 text-white text-xs px-2 py-1 rounded whitespace-nowrap z-20 shadow-lg'>
					➜ {craftableItemName}
				</div>
			)}
		</div>
	);
}

export const OwnedItemsSection = memo(({ data, className = '' }: OwnedItemsSectionProps) => {
	const { items: ownedItems, addItem, removeItem, getItemTotal, craftItem } = useBoardState();
	const [draggedComponentId, setDraggedComponentId] = useState<string | null>(null);
	const [hoverTargetId, setHoverTargetId] = useState<string | null>(null);

	// Get owned items with their data and counts
	const ownedItemsList = useMemo(() => {
		return Object.entries(ownedItems)
			.filter(([, count]) => count > 0) // Only include items with positive count
			.filter(([itemId]) => !itemId.includes('_HR')) // Filter out _HR variants to avoid duplicates
			.filter(
				([itemId]) =>
					!itemId.includes('Consumable') &&
					!itemId.includes('Assist') &&
					!itemId.includes('Training') &&
					!itemId.includes('Dummy')
			) // Filter out consumables
			.map(([itemId, count]) => ({
				item: data.items[itemId],
				count: Math.max(0, count), // Ensure count is never negative
				itemId,
			}))
			.filter(({ item, count }) => item && count > 0) // Double-check both item exists and count is positive
			.sort((a, b) => {
				// Sort by item type (components first), then by name
				if (a.item.isComponent !== b.item.isComponent) {
					return a.item.isComponent ? -1 : 1;
				}
				return a.item.name.localeCompare(b.item.name);
			});
	}, [ownedItems, data.items]);

	const totalItems = getItemTotal();

	// Group items by type
	const { components, completedItems, radiantItems, artifactItems } = useMemo(() => {
		const components = ownedItemsList.filter(({ item }) => item.isComponent);
		const radiantItems = ownedItemsList.filter(({ item }) => item.name.toLowerCase().includes('radiant'));
		const artifactItems = ownedItemsList.filter(
			({ item }) =>
				item.isCompleted &&
				!item.name.toLowerCase().includes('radiant') &&
				(item.id.includes('Artifact') || item.id.includes('Shimmerscale') || item.id.includes('Ornn'))
		);
		const completedItems = ownedItemsList.filter(
			({ item }) =>
				item.isCompleted &&
				!item.name.toLowerCase().includes('radiant') &&
				!(item.id.includes('Artifact') || item.id.includes('Shimmerscale') || item.id.includes('Ornn'))
		);
		return { components, completedItems, radiantItems, artifactItems };
	}, [ownedItemsList]);

	// Find what item can be crafted from two specific components
	const findCraftableItem = (componentId1: string, componentId2: string): TFTItem | null => {
		return (
			Object.values(data.items).find(item => {
				if (!item.composition || item.composition.length !== 2) return false;
				const comp = item.composition.sort();
				const input = [componentId1, componentId2].sort();
				return comp[0] === input[0] && comp[1] === input[1];
			}) || null
		);
	};

	const handleComponentDragStart = (e: React.DragEvent, componentId: string) => {
		e.dataTransfer.setData('text/plain', componentId);
		e.dataTransfer.effectAllowed = 'move';
		setDraggedComponentId(componentId);
	};

	const handleComponentDragEnd = () => {
		setDraggedComponentId(null);
		setHoverTargetId(null);
	};

	const handleComponentDragOver = (e: React.DragEvent, targetComponentId: string) => {
		e.preventDefault();

		const draggedId = e.dataTransfer.getData('text/plain') || draggedComponentId;
		if (!draggedId || draggedId === targetComponentId) return;

		// Check if these two components can craft something
		const craftableItem = findCraftableItem(draggedId, targetComponentId);
		if (craftableItem) {
			e.dataTransfer.dropEffect = 'move';
			setHoverTargetId(targetComponentId);
		} else {
			e.dataTransfer.dropEffect = 'none';
		}
	};

	const handleComponentDragLeave = () => {
		setHoverTargetId(null);
	};

	const handleComponentDrop = (e: React.DragEvent, targetComponentId: string) => {
		e.preventDefault();
		setHoverTargetId(null);

		const draggedId = e.dataTransfer.getData('text/plain');
		if (!draggedId || draggedId === targetComponentId) return;

		// Find what item can be crafted
		const craftableItem = findCraftableItem(draggedId, targetComponentId);
		if (craftableItem) {
			// Craft the item directly
			craftItem([draggedId, targetComponentId], craftableItem.id);
		}
	};

	if (totalItems === 0) {
		return (
			<div className={`${className}`}>
				<p className='text-gray-400 text-center py-8'>No items selected</p>
			</div>
		);
	}

	return (
		<div className={`${className}`}>
			{/* Items indicator */}
			<div className='flex items-center gap-2 mb-2'>
				<div className='w-3 h-3 bg-blue-500 rounded-full'></div>
				<span className='text-sm text-white'>Items ({totalItems})</span>
			</div>

			{/* Components grid */}
			{components.length > 0 && (
				<div className='mb-3'>
					<div className='text-xs text-gray-400 mb-1'>
						Components ({components.length})
						<span className='text-gray-500 ml-2'>• Drag one onto another to craft</span>
					</div>
					<div className='flex flex-wrap gap-1'>
						{components
							.filter(({ item, count }) => item && count > 0)
							.map(({ item, count, itemId }) => {
								// Find what would be crafted if dragging to this component
								const craftableItem =
									draggedComponentId && draggedComponentId !== itemId
										? findCraftableItem(draggedComponentId, itemId)
										: null;

								return (
									<CompactItem
										key={itemId}
										item={item}
										count={count}
										itemId={itemId}
										onAdd={() => addItem(itemId)}
										onRemove={() => removeItem(itemId)}
										isDraggable={true}
										onDragStart={e => handleComponentDragStart(e, itemId)}
										onDragEnd={handleComponentDragEnd}
										onDragOver={e => handleComponentDragOver(e, itemId)}
										onDragLeave={handleComponentDragLeave}
										onDrop={e => handleComponentDrop(e, itemId)}
										isHovered={hoverTargetId === itemId}
										craftableItemName={craftableItem?.name}
									/>
								);
							})}
					</div>
				</div>
			)}

			{/* Completed items grid */}
			{completedItems.length > 0 && (
				<div className='mb-3'>
					<div className='text-xs text-gray-400 mb-1'>Completed Items ({completedItems.length})</div>
					<div className='flex flex-wrap gap-1'>
						{completedItems
							.filter(({ item, count }) => item && count > 0)
							.map(({ item, count, itemId }) => (
								<CompactItem
									key={itemId}
									item={item}
									count={count}
									itemId={itemId}
									onAdd={() => addItem(itemId)}
									onRemove={() => removeItem(itemId)}
								/>
							))}
					</div>
				</div>
			)}

			{/* Artifact items grid */}
			{artifactItems.length > 0 && (
				<div className='mb-3'>
					<div className='text-xs text-gray-400 mb-1'>Artifact Items ({artifactItems.length})</div>
					<div className='flex flex-wrap gap-1'>
						{artifactItems
							.filter(({ item, count }) => item && count > 0)
							.map(({ item, count, itemId }) => (
								<CompactItem
									key={itemId}
									item={item}
									count={count}
									itemId={itemId}
									onAdd={() => addItem(itemId)}
									onRemove={() => removeItem(itemId)}
								/>
							))}
					</div>
				</div>
			)}

			{/* Radiant items grid */}
			{radiantItems.length > 0 && (
				<div className='mb-3'>
					<div className='text-xs text-gray-400 mb-1'>Radiant Items ({radiantItems.length})</div>
					<div className='flex flex-wrap gap-1'>
						{radiantItems
							.filter(({ item, count }) => item && count > 0)
							.map(({ item, count, itemId }) => (
								<CompactItem
									key={itemId}
									item={item}
									count={count}
									itemId={itemId}
									onAdd={() => addItem(itemId)}
									onRemove={() => removeItem(itemId)}
								/>
							))}
					</div>
				</div>
			)}

			<div className='text-xs text-gray-400'>Total: {totalItems} items</div>
		</div>
	);
});

OwnedItemsSection.displayName = 'OwnedItemsSection';
