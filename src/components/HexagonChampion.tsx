import { useEffect, useState } from 'react';
import { type TFTChampion, type TFTTrait } from '../types/tft';
import type { ChampionStarLevel } from '../types/champion';

interface HexagonChampionProps {
  champion: TFTChampion;
  starLevel?: ChampionStarLevel;
  size?: 'small' | 'medium' | 'large';
  traits?: Record<string, TFTTrait>;
  onClick?: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
}

const sizeClasses = {
  small: { container: 'w-16 h-16', name: 'text-xs', traits: 'w-4 h-4' },
  medium: { container: 'w-20 h-20', name: 'text-sm', traits: 'w-5 h-5' },
  large: { container: 'w-24 h-24', name: 'text-base', traits: 'w-6 h-6' }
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

export function HexagonChampion({ 
  champion, 
  starLevel = 1,
  size = 'medium',
  traits,
  onClick,
  onContextMenu
}: HexagonChampionProps) {
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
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
  const starColor = starColors[starLevel as keyof typeof starColors] || 'text-gray-400';
  const sizeConfig = sizeClasses[size];

  // Create hexagon clip path
  const hexagonClip = 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)';

  return (
    <div 
      className={`${sizeConfig.container} relative cursor-pointer group flex flex-col items-center`}
      onClick={onClick}
      onContextMenu={onContextMenu}
      title={`${champion.name} (${champion.cost} cost): ${champion.ability.name}`}
    >
      {/* Hexagon container */}
      <div 
        className={`${sizeConfig.container} relative border-2 ${costColor} group-hover:border-opacity-100 border-opacity-70 transition-all`}
        style={{ clipPath: hexagonClip }}
      >
        {imagePath && !imageError ? (
          <div className="w-full h-full relative overflow-hidden">
            <img
              src={imagePath}
              alt={champion.name}
              className="absolute inset-0 w-full h-full object-cover"
              style={{
                transformOrigin: 'right 33%',
                transform: 'scale(2.5)',
                clipPath: hexagonClip
              }}
              onError={() => setImageError(true)}
            />
          </div>
        ) : (
          <div 
            className="w-full h-full bg-gray-700 flex items-center justify-center text-xs font-bold text-white"
            style={{ clipPath: hexagonClip }}
          >
            {imageError ? champion.name.slice(0, 3).toUpperCase() : '...'}
          </div>
        )}
        
        {/* Cost indicator */}
        <div className="absolute -top-1 -left-1 w-4 h-4 bg-gray-800 text-white rounded-full text-xs flex items-center justify-center font-bold z-10">
          {champion.cost}
        </div>
      </div>
      
      {/* Champion name */}
      <div className={`${sizeConfig.name} text-white text-center mt-1 truncate max-w-full font-medium`}>
        {champion.name}
      </div>
      
      {/* Star level */}
      <div className={`text-xs text-center ${starColor}`}>
        {'★'.repeat(starLevel)}
      </div>
      
      {/* Traits */}
      {traits && champion.traits.length > 0 && (
        <div className="flex gap-1 mt-1 flex-wrap justify-center max-w-full">
          {champion.traits.slice(0, 4).map(traitId => {
            const trait = traits[traitId];
            if (!trait) return null;
            
            return (
              <div
                key={traitId}
                className={`${sizeConfig.traits} flex-shrink-0`}
                title={trait.name}
              >
                <img
                  src={`/assets/traits/${trait.image.full}`}
                  alt={trait.name}
                  className="w-full h-full object-cover rounded-sm"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}