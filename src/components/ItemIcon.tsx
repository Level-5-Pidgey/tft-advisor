import { useEffect, useState } from 'react';
import { type TFTItem } from '../types/tft';

interface ItemIconProps {
  item: TFTItem;
  size?: 'tiny' | 'small' | 'medium' | 'large';
  onClick?: () => void;
}

const sizeClasses = {
  tiny: 'w-6 h-6',
  small: 'w-8 h-8',
  medium: 'w-12 h-12',
  large: 'w-16 h-16'
};

export function ItemIcon({ item, size = 'medium', onClick }: ItemIconProps) {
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

  return (
    <div 
      className={`${sizeClasses[size]} relative cursor-pointer group`}
      onClick={onClick}
      title={`${item.name}: ${item.description}`}
    >
      {imagePath && !imageError ? (
        <img
          src={imagePath}
          alt={item.name}
          className="w-full h-full object-cover rounded border-2 border-gray-300 group-hover:border-blue-400 transition-colors"
          onError={() => setImageError(true)}
        />
      ) : (
        <div className="w-full h-full bg-gray-700 rounded border-2 border-gray-300 flex items-center justify-center text-xs text-white font-bold">
          {imageError ? item.name.slice(0, 2).toUpperCase() : '...'}
        </div>
      )}
      
      {/* Item tier indicator */}
      {item.depth > 1 && (
        <div className="absolute -top-1 -right-1 w-3 h-3 bg-yellow-400 rounded-full border border-white text-xs flex items-center justify-center font-bold">
          {item.depth}
        </div>
      )}
      
      {/* Component/Completed indicator */}
      <div className={`absolute -bottom-1 -left-1 w-2 h-2 rounded-full border border-white ${
        item.isCompleted ? 'bg-green-500' : item.isComponent ? 'bg-blue-500' : 'bg-gray-400'
      }`} />
    </div>
  );
}