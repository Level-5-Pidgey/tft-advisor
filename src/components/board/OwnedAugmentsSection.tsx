import { memo, useMemo } from 'react';
import { type TFTData } from '../../types/tft';
import { useBoardState } from '../../stores/boardState';

interface OwnedAugmentsSectionProps {
  data: TFTData;
  className?: string;
}

export const OwnedAugmentsSection = memo(({ 
  data, 
  className = '' 
}: OwnedAugmentsSectionProps) => {
  const { augments, setAugment } = useBoardState();

  // Get augment data for selected augments
  const augmentsList = useMemo(() => {
    return augments.map((augmentId, index) => ({
      augment: augmentId ? data.augments[augmentId] : null,
      augmentId,
      slotIndex: index
    }));
  }, [augments, data.augments]);

  const selectedCount = augments.filter(augment => augment !== undefined).length;

  return (
    <div className={`${className}`}>
      {/* Augments indicator */}
      <div className="flex items-center gap-2 mb-4">
        <div className="w-3 h-3 bg-purple-500 rounded-full"></div>
        <span className="text-sm text-white">Augments ({selectedCount}/{augments.length})</span>
      </div>

      {selectedCount === 0 ? (
        <p className="text-gray-400 text-center py-8">No augments selected</p>
      ) : (
        <div className="space-y-2">
          {augmentsList.map(({ augment, slotIndex }) => (
            <div
              key={slotIndex}
              className="bg-gray-700 border border-gray-600 rounded p-3 cursor-pointer hover:bg-gray-600 transition-colors"
              onClick={() => setAugment(slotIndex, undefined)}
              onContextMenu={(e) => {
                e.preventDefault();
                setAugment(slotIndex, undefined);
              }}
            >
              {augment ? (
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-gray-600 rounded border flex items-center justify-center overflow-hidden">
                    {augment.image?.full ? (
                      <img
                        src={`/assets/extracted/augments/${augment.image.full}`}
                        alt={augment.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                          (e.target as HTMLImageElement).nextElementSibling!.textContent = '✨';
                        }}
                      />
                    ) : (
                      <span className="text-yellow-400">✨</span>
                    )}
                    <span className="text-yellow-400 hidden">✨</span>
                  </div>
                  <div className="flex-1">
                    <div className="text-white font-medium text-sm">{augment.name}</div>
                    <div className="text-xs text-gray-400">{augment.tier}</div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-gray-600 rounded border-2 border-dashed border-gray-500 flex items-center justify-center text-gray-400 text-xs">
                    {slotIndex + 1}
                  </div>
                  <div className="text-gray-400 text-sm">Augment Slot {slotIndex + 1}</div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 text-xs text-gray-400">
        {selectedCount}/{augments.length} slots filled
      </div>
    </div>
  );
});

OwnedAugmentsSection.displayName = 'OwnedAugmentsSection';