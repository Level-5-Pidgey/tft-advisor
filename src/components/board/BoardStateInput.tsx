import { memo } from 'react';
import { type TFTData } from '../../types/tft';
import { OwnedItemsSection } from './OwnedItemsSection';
import { OwnedChampionsSection } from './OwnedChampionsSection';
import { OwnedAugmentsSection } from './OwnedAugmentsSection';
import { useBoardState } from '../../stores/boardState';

interface BoardStateInputProps {
  data: TFTData;
  className?: string;
}

export const BoardStateInput = memo(({ 
  data, 
  className = '' 
}: BoardStateInputProps) => {
  const { clearBoard, getItemTotal, getChampionCount, augments } = useBoardState();

  const totalAugments = augments.filter(augment => augment !== undefined).length;
  const hasAnyItems = getItemTotal() > 0 || getChampionCount() > 0 || totalAugments > 0;

  return (
    <div className={`h-full flex flex-col ${className}`}>
      {/* Main content sections */}
      <div className="flex-1 p-6 space-y-6 overflow-y-auto">
        {/* Units Section */}
        <div>
          <h2 className="text-xl font-bold text-white border-b border-gray-600 pb-2 mb-4">Units</h2>
          <OwnedChampionsSection 
            data={data}
            className="bg-transparent p-0"
          />
        </div>

        {/* Items & Components Section */}
        <div>
          <h2 className="text-xl font-bold text-white border-b border-gray-600 pb-2 mb-4">Items & Components</h2>
          <OwnedItemsSection 
            data={data}
            className="bg-transparent p-0"
          />
        </div>

        {/* Augments Section */}
        <div>
          <h2 className="text-xl font-bold text-white border-b border-gray-600 pb-2 mb-4">Augments</h2>
          <OwnedAugmentsSection 
            data={data}
            className="bg-transparent p-0"
          />
        </div>
      </div>

      {/* Footer with quick stats and clear action */}
      <div className="p-6 border-t border-gray-700 bg-gray-750">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 text-sm">
            <div className="text-center">
              <div className="text-tft-gold font-bold">{getItemTotal()}</div>
              <div className="text-gray-400">Items</div>
            </div>
            <div className="text-center">
              <div className="text-tft-gold font-bold">{getChampionCount()}</div>
              <div className="text-gray-400">Champions</div>
            </div>
            <div className="text-center">
              <div className="text-tft-gold font-bold">{totalAugments}</div>
              <div className="text-gray-400">Augments</div>
            </div>
          </div>
          
          <button
            onClick={clearBoard}
            className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors text-sm font-medium"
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