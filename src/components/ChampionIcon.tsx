import { useEffect, useState } from 'react';
import { type TFTChampion } from '../types/tft';
import type { ChampionStarLevel } from '../types/champion';

interface ChampionIconProps {
  champion: TFTChampion;
  starLevel?: ChampionStarLevel;
  size?: 'small' | 'medium' | 'large';
  getImagePath?: (championId: string) => Promise<string | null>;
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


export function ChampionIcon({ 
  champion, 
  starLevel = 1, // Kept for interface compatibility, stars displayed by parent component
  size = 'medium', 
  onClick 
}: ChampionIconProps) {
  // Suppress unused variable warning - starLevel kept for interface compatibility
  void starLevel;
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    // Use the image path from public assets
    if (champion.image?.full) {
      const imageUrl = `/assets/champions/${champion.image.full}`;
      setImagePath(imageUrl);
      setImageError(false);
    } else {
      setImageError(true);
      setImagePath(null);
    }
  }, [champion]);

  const costColor = costColors[champion.cost as keyof typeof costColors] || 'border-gray-400';

  return (
    <div 
      className={`${sizeClasses[size]} relative cursor-pointer group`}
      onClick={onClick}
      title={`${champion.name} (${champion.cost} cost): ${champion.ability.name}`}
    >
      {imagePath && !imageError ? (
        <div className={`w-full h-full rounded border-2 ${costColor} group-hover:border-opacity-100 border-opacity-70 transition-all overflow-hidden relative`}>
          <img
            src={imagePath}
            alt={champion.name}
            className="absolute inset-0 w-full h-full object-cover"
            style={{
              transformOrigin: 'right 33%',
              transform: 'scale(2.5)',
            }}
            onError={() => setImageError(true)}
          />
        </div>
      ) : (
        <div className={`w-full h-full bg-gray-700 rounded border-2 ${costColor} flex items-center justify-center text-xs font-bold text-white`}>
          {imageError ? champion.name.slice(0, 3).toUpperCase() : '...'}
        </div>
      )}
      
      {/* Cost indicator */}
      <div className="absolute -top-1 -left-1 w-4 h-4 bg-gray-800 text-white rounded-full text-xs flex items-center justify-center font-bold">
        {champion.cost}
      </div>
      
      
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