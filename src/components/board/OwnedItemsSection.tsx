import { memo, useMemo } from 'react';
import { type TFTData } from '../../types/tft';
import { useBoardState } from '../../stores/boardState';
import { ItemIcon } from '../ItemIcon';

interface OwnedItemsSectionProps {
  data: TFTData;
  className?: string;
}

export const OwnedItemsSection = memo(({ 
  data, 
  className = '' 
}: OwnedItemsSectionProps) => {
  const { items: ownedItems, addItem, removeItem, getItemTotal } = useBoardState();

  // Get owned items with their data and counts
  const ownedItemsList = useMemo(() => {
    return Object.entries(ownedItems)
      .filter(([_, count]) => count > 0)
      .map(([itemId, count]) => ({
        item: data.items[itemId],
        count,
        itemId
      }))
      .filter(({ item }) => item) // Filter out items that don't exist in data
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
      <div className="flex items-center gap-2 mb-4">
        <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
        <span className="text-sm text-white">Items ({totalItems})</span>
      </div>

      {/* Simple grid for components */}
      {components.length > 0 && (
        <div className="mb-4">
          <div className="text-xs text-gray-400 mb-2">Components ({components.length})</div>
          <div className="grid grid-cols-6 gap-2">
            {components.map(({ item, count, itemId }) => (
              <div
                key={itemId}
                onClick={() => addItem(itemId)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  removeItem(itemId);
                }}
                className="bg-gray-700 border border-gray-600 rounded p-2 cursor-pointer hover:bg-gray-600 transition-colors relative"
              >
                <div className="flex items-center justify-center h-8 mb-1">
                  <ItemIcon 
                    item={item}
                    size="small"
                  />
                </div>
                <div className="text-xs text-white text-center truncate">{item.name}</div>
                {count > 1 && (
                  <div className="absolute -top-1 -right-1 bg-tft-gold text-black text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold">
                    {count}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Simple grid for completed items */}
      {completedItems.length > 0 && (
        <div className="mb-4">
          <div className="text-xs text-gray-400 mb-2">Completed Items ({completedItems.length})</div>
          <div className="grid grid-cols-4 gap-2">
            {completedItems.map(({ item, count, itemId }) => (
              <div
                key={itemId}
                onClick={() => addItem(itemId)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  removeItem(itemId);
                }}
                className="bg-gray-700 border border-gray-600 rounded p-2 cursor-pointer hover:bg-gray-600 transition-colors relative"
              >
                <div className="flex items-center justify-center h-10 mb-1">
                  <ItemIcon 
                    item={item}
                    size="medium"
                  />
                </div>
                <div className="text-xs text-white text-center truncate">{item.name}</div>
                {count > 1 && (
                  <div className="absolute -top-1 -right-1 bg-tft-gold text-black text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold">
                    {count}
                  </div>
                )}
              </div>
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