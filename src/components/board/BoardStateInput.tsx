import { memo } from 'react';
import { type TFTData } from '../../types/tft';
import { UnifiedSearch } from './UnifiedSearch';
import { OwnedItemsSection } from './OwnedItemsSection';
import { OwnedChampionsSection } from './OwnedChampionsSection';
import { OwnedAugmentsSection } from './OwnedAugmentsSection';
import { useBoardState } from '../../stores/boardState';

interface BoardStateInputProps {
  data: TFTData;
  getItemImagePath: (itemId: string) => Promise<string | null>;
  getChampionImagePath: (championId: string) => Promise<string | null>;
  getAugmentImagePath: (augmentId: string) => Promise<string | null>;
  className?: string;
}

export const BoardStateInput = memo(({ 
  data, 
  getItemImagePath, 
  getChampionImagePath, 
  getAugmentImagePath,
  className = '' 
}: BoardStateInputProps) => {
  const { clearBoard, getItemTotal, getChampionCount, augments } = useBoardState();

  const totalAugments = augments.filter(augment => augment !== undefined).length;
  const hasAnyItems = getItemTotal() > 0 || getChampionCount() > 0 || totalAugments > 0;

  return (
    <div className={`bg-gray-800 rounded-lg ${className}`}>
      {/* Header with search and quick actions */}
      <div className="p-6 border-b border-gray-700">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-white">Board State</h2>
          <div className="flex items-center gap-4">
            {/* Quick stats */}
            <div className="flex items-center gap-4 text-sm">
              <div className="text-center">
                <div className="text-tft-gold font-bold text-lg">{getItemTotal()}</div>
                <div className="text-gray-400">Items</div>
              </div>
              <div className="text-center">
                <div className="text-tft-gold font-bold text-lg">{getChampionCount()}</div>
                <div className="text-gray-400">Champions</div>
              </div>
              <div className="text-center">
                <div className="text-tft-gold font-bold text-lg">{totalAugments}</div>
                <div className="text-gray-400">Augments</div>
              </div>
            </div>
            
            {/* Clear button */}
            <button
              onClick={clearBoard}
              className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors text-sm font-medium"
              disabled={!hasAnyItems}
            >
              Clear All
            </button>
          </div>
        </div>
        
        {/* Unified Search */}
        <UnifiedSearch
          data={data}
          getItemImagePath={getItemImagePath}
          getChampionImagePath={getChampionImagePath}
          getAugmentImagePath={getAugmentImagePath}
        />
        
        {/* Instructions */}
        <div className="text-sm text-gray-400 mt-3">
          <span className="block">🔍 Search for any item, champion, or augment above to add to your board</span>
          <span className="block">💾 All changes are automatically saved and used for composition recommendations</span>
        </div>
      </div>

      {/* Main content - three columns for owned items */}
      <div className="p-6 grid grid-cols-3 gap-6 h-[calc(100vh-280px)] overflow-hidden">
        {/* Owned Items Section */}
        <div className="overflow-y-auto scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-gray-800">
          <OwnedItemsSection 
            data={data}
            getImagePath={getItemImagePath}
          />
        </div>

        {/* Owned Champions Section */}
        <div className="overflow-y-auto scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-gray-800">
          <OwnedChampionsSection 
            data={data}
            getImagePath={getChampionImagePath}
          />
        </div>

        {/* Owned Augments Section */}
        <div className="overflow-y-auto scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-gray-800">
          <OwnedAugmentsSection 
            data={data}
            getImagePath={getAugmentImagePath}
          />
        </div>
      </div>

      {/* Footer with tips */}
      <div className="px-6 py-3 border-t border-gray-700 bg-gray-750">
        <div className="text-xs text-gray-500 text-center">
          💡 Tip: Use keyboard arrows and Enter in search • Click owned items to modify quantities and star levels
        </div>
      </div>
    </div>
  );
});

BoardStateInput.displayName = 'BoardStateInput';