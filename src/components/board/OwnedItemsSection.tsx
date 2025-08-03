import { memo, useMemo } from 'react';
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
}

function CompactItem({ item, count, itemId, onAdd, onRemove }: CompactItemProps) {
  return (
    <div
      onClick={onAdd}
      onContextMenu={(e) => {
        e.preventDefault();
        onRemove();
      }}
      className="group relative cursor-pointer flex-shrink-0"
      style={{ width: '90px' }}
    >
      {/* Main item container */}
      <div className="bg-gray-700 border border-gray-600 rounded-lg p-2 hover:bg-gray-600 transition-colors">
        {/* Icon */}
        <div className="flex justify-center mb-2">
          <ItemIcon 
            item={item}
            size="small"
          />
        </div>
        
        {/* Item name */}
        <div className="text-xs text-white text-center truncate leading-tight">
          {item.name}
        </div>
      </div>

      {/* Quantity badge */}
      {count > 1 && (
        <div 
          className="absolute -top-1 -right-1 text-black text-xs rounded-full min-w-[18px] h-[18px] flex items-center justify-center font-bold border border-gray-800 shadow-sm"
          style={{ backgroundColor: '#c9aa71' }}
        >
          {count > 99 ? '99+' : count}
        </div>
      )}
    </div>
  );
}

export const OwnedItemsSection = memo(({ 
  data, 
  className = '' 
}: OwnedItemsSectionProps) => {
  const { items: ownedItems, addItem, removeItem, getItemTotal } = useBoardState();

  // Get owned items with their data and counts
  const ownedItemsList = useMemo(() => {
    return Object.entries(ownedItems)
      .filter(([_, count]) => count > 0) // Only include items with positive count
      .map(([itemId, count]) => ({
        item: data.items[itemId],
        count: Math.max(0, count), // Ensure count is never negative
        itemId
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
  const { components, completedItems } = useMemo(() => {
    const components = ownedItemsList.filter(({ item }) => item.isComponent);
    const completedItems = ownedItemsList.filter(({ item }) => item.isCompleted);
    return { components, completedItems };
  }, [ownedItemsList]);

  if (totalItems === 0) {
    return (
      <div className={`${className}`}>
        <p className="text-gray-400 text-center py-8">No items selected</p>
      </div>
    );
  }

  return (
    <div className={`${className}`}>
      {/* Items indicator */}
      <div className="flex items-center gap-2 mb-2">
        <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
        <span className="text-sm text-white">Items ({totalItems})</span>
      </div>

      {/* Components grid */}
      {components.length > 0 && (
        <div className="mb-3">
          <div className="text-xs text-gray-400 mb-1">Components ({components.length})</div>
          <div className="flex flex-wrap gap-1">
            {components.map(({ item, count, itemId }) => (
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

      {/* Completed items grid */}
      {completedItems.length > 0 && (
        <div className="mb-3">
          <div className="text-xs text-gray-400 mb-1">Completed Items ({completedItems.length})</div>
          <div className="flex flex-wrap gap-1">
            {completedItems.map(({ item, count, itemId }) => (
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

      <div className="text-xs text-gray-400">
        Total: {totalItems} items
      </div>
    </div>
  );
});

OwnedItemsSection.displayName = 'OwnedItemsSection';