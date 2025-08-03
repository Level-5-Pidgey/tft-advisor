import { memo, useMemo } from 'react';
import { type TFTData } from '../../types/tft';
import { useBoardState } from '../../stores/boardState';
import { ItemIcon } from '../ItemIcon';

interface OwnedItemsSectionProps {
  data: TFTData;
  getImagePath: (itemId: string) => Promise<string | null>;
  className?: string;
}

export const OwnedItemsSection = memo(({ 
  data, 
  getImagePath, 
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
      <div className={`bg-gray-800 rounded-lg p-6 ${className}`}>
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
          Items
          <span className="text-sm text-gray-400 font-normal">(0)</span>
        </h3>
        <div className="text-center py-8">
          <div className="text-4xl mb-2">🛡️</div>
          <p className="text-gray-400 text-sm">No items selected</p>
          <p className="text-gray-500 text-xs mt-1">Search above to add items</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-gray-800 rounded-lg p-6 ${className}`}>
      <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
        Items
        <span className="text-sm text-gray-400 font-normal">({totalItems})</span>
      </h3>

      <div className="space-y-6">
        {/* Components Section */}
        {components.length > 0 && (
          <div>
            <h4 className="text-sm font-medium text-gray-300 mb-3 flex items-center gap-2">
              <div className="w-2 h-2 bg-blue-400 rounded-full"></div>
              Components ({components.length})
            </h4>
            <div className="space-y-2">
              {components.map(({ item, count, itemId }) => (
                <OwnedItemCard
                  key={itemId}
                  item={item}
                  count={count}
                  getImagePath={getImagePath}
                  onAdd={() => addItem(itemId)}
                  onRemove={() => removeItem(itemId)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Completed Items Section */}
        {completedItems.length > 0 && (
          <div>
            <h4 className="text-sm font-medium text-gray-300 mb-3 flex items-center gap-2">
              <div className="w-2 h-2 bg-green-400 rounded-full"></div>
              Completed Items ({completedItems.length})
            </h4>
            <div className="space-y-2">
              {completedItems.map(({ item, count, itemId }) => (
                <OwnedItemCard
                  key={itemId}
                  item={item}
                  count={count}
                  getImagePath={getImagePath}
                  onAdd={() => addItem(itemId)}
                  onRemove={() => removeItem(itemId)}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="mt-6 pt-4 border-t border-gray-700">
        <div className="flex justify-between items-center text-sm">
          <span className="text-gray-400">Total: {totalItems} items</span>
          <button
            onClick={() => {
              Object.keys(ownedItems).forEach(itemId => {
                if (ownedItems[itemId] > 0) {
                  const count = ownedItems[itemId];
                  for (let i = 0; i < count; i++) {
                    removeItem(itemId);
                  }
                }
              });
            }}
            className="px-3 py-1 text-xs bg-red-600 hover:bg-red-500 text-white rounded transition-colors"
            disabled={totalItems === 0}
          >
            Clear All
          </button>
        </div>
      </div>
    </div>
  );
});

// Individual owned item card component
interface OwnedItemCardProps {
  item: any; // TFTItem type
  count: number;
  getImagePath: (itemId: string) => Promise<string | null>;
  onAdd: () => void;
  onRemove: () => void;
}

const OwnedItemCard = memo(({ 
  item, 
  count, 
  getImagePath, 
  onAdd, 
  onRemove 
}: OwnedItemCardProps) => {
  return (
    <div className="flex items-center gap-3 p-3 bg-gray-700 rounded-lg group hover:bg-gray-650 transition-colors">
      {/* Item Icon */}
      <div className="flex-shrink-0">
        <ItemIcon 
          item={item}
          size="medium"
          getImagePath={getImagePath}
        />
      </div>

      {/* Item Info */}
      <div className="flex-1 min-w-0">
        <div className="font-medium text-white truncate">{item.name}</div>
        <div className="text-sm text-gray-400 truncate">{item.description}</div>
      </div>

      {/* Count and Controls */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1">
          <button
            onClick={onRemove}
            className="w-6 h-6 bg-red-600 hover:bg-red-500 text-white rounded text-xs font-bold transition-colors"
            title="Remove one"
          >
            −
          </button>
          <span className="w-8 text-center text-tft-gold font-bold">{count}</span>
          <button
            onClick={onAdd}
            className="w-6 h-6 bg-green-600 hover:bg-green-500 text-white rounded text-xs font-bold transition-colors"
            title="Add one"
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
});

OwnedItemCard.displayName = 'OwnedItemCard';
OwnedItemsSection.displayName = 'OwnedItemsSection';