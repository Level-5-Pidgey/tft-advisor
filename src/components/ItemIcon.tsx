import React, { useEffect, useState } from 'react';
import { TFTItem } from '../types/tft';

interface ItemIconProps {
  item: TFTItem;
  size?: 'small' | 'medium' | 'large';
  getImagePath: (itemId: string) => Promise<string | null>;
  onClick?: () => void;
}

const sizeClasses = {
  small: 'w-8 h-8',
  medium: 'w-12 h-12',
  large: 'w-16 h-16'
};

export function ItemIcon({ item, size = 'medium', getImagePath, onClick }: ItemIconProps) {
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    getImagePath(item.id).then(path => {
      setImagePath(path);
      setImageError(false);
    }).catch(() => {
      setImageError(true);
    });
  }, [item.id, getImagePath]);

  return (
    <div 
      className={`${sizeClasses[size]} relative cursor-pointer group`}
      onClick={onClick}
      title={`${item.name}: ${item.description}`}
    >
      {imagePath && !imageError ? (
        <img
          src={`file://${imagePath}`}
          alt={item.name}
          className="w-full h-full object-cover rounded border-2 border-gray-300 group-hover:border-blue-400 transition-colors"
          onError={() => setImageError(true)}
        />
      ) : (
        <div className="w-full h-full bg-gray-300 rounded border-2 border-gray-300 flex items-center justify-center text-xs text-gray-600">
          {imageError ? '?' : '...'}
        </div>
      )}
      
      {/* Item tier indicator */}
      {item.depth && item.depth > 1 && (
        <div className="absolute -top-1 -right-1 w-3 h-3 bg-yellow-400 rounded-full border border-white text-xs flex items-center justify-center">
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