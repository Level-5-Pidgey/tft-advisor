import { useEffect, useState } from 'react';
import { type TFTChampion } from '../types/tft';
import type { ChampionStarLevel } from '../types/champion';

interface ChampionIconProps {
  champion: TFTChampion;
  starLevel?: ChampionStarLevel;
  size?: 'small' | 'medium' | 'large';
  getImagePath: (championId: string) => Promise<string | null>;
  onClick?: () => void;
}

const sizeClasses = {
  small: 'w-8 h-8',
  medium: 'w-12 h-12',
  large: 'w-16 h-16'
};

const costColors = {
  1: 'border-gray-400',
  2: 'border-green-400',
  3: 'border-blue-400',
  4: 'border-purple-400',
  5: 'border-yellow-400'
};

const starColors = {
  1: 'text-gray-400',
  2: 'text-yellow-400',
  3: 'text-yellow-500',
  4: 'text-teal-400'
};

export function ChampionIcon({ 
  champion, 
  starLevel = 1, 
  size = 'medium', 
  getImagePath, 
  onClick 
}: ChampionIconProps) {
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    getImagePath(champion.id).then(path => {
      setImagePath(path);
      setImageError(false);
    }).catch(() => {
      setImageError(true);
    });
  }, [champion.id, getImagePath]);

  const costColor = costColors[champion.cost as keyof typeof costColors] || 'border-gray-400';
  const starColor = starColors[starLevel as keyof typeof starColors] || 'text-gray-400';

  return (
    <div 
      className={`${sizeClasses[size]} relative cursor-pointer group`}
      onClick={onClick}
      title={`${champion.name} (${champion.cost} cost): ${champion.ability.name}`}
    >
      {imagePath && !imageError ? (
        <img
          src={imagePath}
          alt={champion.name}
          className={`w-full h-full object-cover rounded border-2 ${costColor} group-hover:border-opacity-100 border-opacity-70 transition-all`}
          onError={() => setImageError(true)}
        />
      ) : (
        <div className={`w-full h-full bg-gray-300 rounded border-2 ${costColor} flex items-center justify-center text-xs text-gray-600`}>
          {imageError ? '?' : '...'}
        </div>
      )}
      
      {/* Cost indicator */}
      <div className="absolute -top-1 -left-1 w-4 h-4 bg-gray-800 text-white rounded-full text-xs flex items-center justify-center font-bold">
        {champion.cost}
      </div>
      
      {/* Star level indicator */}
      {starLevel > 1 && (
        <div className="absolute -bottom-1 -right-1 flex">
          {Array.from({ length: starLevel }, (_, i) => (
            <span key={i} className={`text-xs ${starColor}`}>★</span>
          ))}
        </div>
      )}
      
      {/* Traits preview */}
      {champion.traits.length > 0 && (
        <div className="absolute inset-x-0 -bottom-6 bg-black bg-opacity-75 text-white text-xs px-1 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity z-10">
          {champion.traits.slice(0, 2).join(', ')}
          {champion.traits.length > 2 && '...'}
        </div>
      )}
    </div>
  );
}