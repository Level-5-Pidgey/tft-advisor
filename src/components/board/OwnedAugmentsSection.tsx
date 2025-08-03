import { memo, useMemo, useState, useEffect } from 'react';
import { type TFTData } from '../../types/tft';
import { useBoardState } from '../../stores/boardState';

interface OwnedAugmentsSectionProps {
  data: TFTData;
  getImagePath: (augmentId: string) => Promise<string | null>;
  className?: string;
}

export const OwnedAugmentsSection = memo(({ 
  data, 
  getImagePath, 
  className = '' 
}: OwnedAugmentsSectionProps) => {
  const { augments, setAugment, clearAugments } = useBoardState();

  // Get augment data for selected augments
  const augmentsList = useMemo(() => {
    return augments.map((augmentId, index) => ({
      augment: augmentId ? data.augments[augmentId] : null,
      augmentId,
      slotIndex: index as 0 | 1 | 2
    }));
  }, [augments, data.augments]);

  const selectedCount = augments.filter(augment => augment !== undefined).length;

  const tierColors = {
    silver: 'bg-gray-100 text-gray-800 border-gray-300',
    gold: 'bg-yellow-100 text-yellow-800 border-yellow-300',
    prismatic: 'bg-purple-100 text-purple-800 border-purple-300'
  };

  const tierIcons = {
    silver: '🥈',
    gold: '🥇',
    prismatic: '💎'
  };

  return (
    <div className={`bg-gray-800 rounded-lg p-6 ${className}`}>
      <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <div className="w-3 h-3 bg-purple-500 rounded-full"></div>
        Augments
        <span className="text-sm text-gray-400 font-normal">({selectedCount}/3)</span>
      </h3>

      <div className="space-y-3">
        {augmentsList.map(({ augment, augmentId, slotIndex }) => (
          <AugmentSlot
            key={slotIndex}
            slotIndex={slotIndex}
            augment={augment}
            augmentId={augmentId}
            getImagePath={getImagePath}
            onRemove={() => setAugment(slotIndex, undefined)}
            tierColors={tierColors}
            tierIcons={tierIcons}
          />
        ))}
      </div>

      {/* Quick Actions */}
      <div className="mt-6 pt-4 border-t border-gray-700">
        <div className="flex justify-between items-center text-sm">
          <span className="text-gray-400">
            {selectedCount === 0 ? 'No augments selected' : 
             selectedCount === 3 ? 'All slots filled' : 
             `${3 - selectedCount} slots remaining`}
          </span>
          <button
            onClick={clearAugments}
            className="px-3 py-1 text-xs bg-red-600 hover:bg-red-500 text-white rounded transition-colors"
            disabled={selectedCount === 0}
          >
            Clear All
          </button>
        </div>
      </div>

      {/* Help Text */}
      {selectedCount === 0 && (
        <div className="mt-4 text-center">
          <div className="text-4xl mb-2">✨</div>
          <p className="text-gray-400 text-sm">No augments selected</p>
          <p className="text-gray-500 text-xs mt-1">Search above to add augments</p>
        </div>
      )}
    </div>
  );
});

// Individual augment slot component
interface AugmentSlotProps {
  slotIndex: 0 | 1 | 2;
  augment: any | null; // TFTAugment type
  augmentId: string | undefined;
  getImagePath: (augmentId: string) => Promise<string | null>;
  onRemove: () => void;
  tierColors: Record<string, string>;
  tierIcons: Record<string, string>;
}

const AugmentSlot = memo(({ 
  slotIndex, 
  augment, 
  augmentId,
  getImagePath, 
  onRemove,
  tierColors,
  tierIcons
}: AugmentSlotProps) => {
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    if (!augmentId) {
      setImagePath(null);
      setImageError(false);
      return;
    }

    getImagePath(augmentId).then(path => {
      setImagePath(path);
      setImageError(false);
    }).catch(() => {
      setImageError(true);
    });
  }, [augmentId, getImagePath]);

  if (!augment) {
    return (
      <div className="flex items-center gap-3 p-3 bg-gray-700 rounded-lg border-2 border-dashed border-gray-600">
        <div className="w-10 h-10 bg-gray-600 rounded border-2 border-gray-500 flex items-center justify-center text-gray-400 text-sm">
          {slotIndex + 1}
        </div>
        <div className="flex-1">
          <div className="text-gray-400 font-medium">Augment Slot {slotIndex + 1}</div>
          <div className="text-gray-500 text-sm">Empty</div>
        </div>
      </div>
    );
  }

  const tierColor = tierColors[augment.tier] || tierColors.silver;
  const tierIcon = tierIcons[augment.tier] || tierIcons.silver;

  return (
    <div className="flex items-center gap-3 p-3 bg-gray-700 rounded-lg group hover:bg-gray-650 transition-colors">
      {/* Augment Icon */}
      <div className="flex-shrink-0 relative">
        {imagePath && !imageError ? (
          <img
            src={imagePath}
            alt={augment.name}
            className="w-10 h-10 object-cover rounded border"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="w-10 h-10 bg-gray-600 rounded border flex items-center justify-center text-sm">
            {tierIcon}
          </div>
        )}
        <div className="absolute -top-1 -left-1 w-4 h-4 bg-gray-800 text-white rounded-full text-xs flex items-center justify-center font-bold border border-gray-600">
          {slotIndex + 1}
        </div>
      </div>

      {/* Augment Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-medium text-white truncate">{augment.name}</span>
          <span className={`px-2 py-0.5 text-xs font-medium rounded border ${tierColor}`}>
            {augment.tier}
          </span>
        </div>
        <div className="text-sm text-gray-400 truncate">
          {augment.description}
        </div>
        {augment.associatedTraits && augment.associatedTraits.length > 0 && (
          <div className="text-xs text-gray-500 mt-1">
            Traits: {augment.associatedTraits.join(', ')}
          </div>
        )}
      </div>

      {/* Remove Button */}
      <div className="flex items-center gap-2">
        <button
          onClick={onRemove}
          className="w-8 h-8 bg-red-600 hover:bg-red-500 text-white rounded text-sm font-bold transition-colors opacity-0 group-hover:opacity-100"
          title="Remove augment"
        >
          ×
        </button>
      </div>
    </div>
  );
});

AugmentSlot.displayName = 'AugmentSlot';
OwnedAugmentsSection.displayName = 'OwnedAugmentsSection';