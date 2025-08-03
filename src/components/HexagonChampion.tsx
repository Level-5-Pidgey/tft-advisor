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
  small: { 
    container: 'w-14 h-16', 
    hexagon: 'w-14 h-14',
    name: 'text-xs', 
    stars: 'text-xs',
    traits: 'w-3 h-3',
    cost: 'text-xs w-3 h-3'
  },
  medium: { 
    container: 'w-18 h-20', 
    hexagon: 'w-18 h-18',
    name: 'text-sm', 
    stars: 'text-sm',
    traits: 'w-4 h-4',
    cost: 'text-sm w-4 h-4'
  },
  large: { 
    container: 'w-22 h-24', 
    hexagon: 'w-22 h-22',
    name: 'text-base', 
    stars: 'text-base',
    traits: 'w-5 h-5',
    cost: 'text-base w-5 h-5'
  }
};

const costColors = {
  1: { border: 'border-gray-400', bg: 'bg-gray-400' },
  2: { border: 'border-green-400', bg: 'bg-green-400' },
  3: { border: 'border-blue-400', bg: 'bg-blue-400' },
  4: { border: 'border-purple-400', bg: 'bg-purple-400' },
  5: { border: 'border-yellow-400', bg: 'bg-yellow-400' }
};

const starColors = {
  1: 'text-yellow-700',
  2: 'text-gray-400',
  3: 'text-yellow-400',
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

  const costColor = costColors[champion.cost as keyof typeof costColors] || { border: 'border-gray-400', bg: 'bg-gray-400' };
  const starColor = starColors[starLevel as keyof typeof starColors] || 'text-gray-400';
  const sizeConfig = sizeClasses[size];

  // Create rotated equilateral hexagon clip path (rotated 90 degrees)
  const hexagonClip = 'polygon(50% 0%, 93.3% 25%, 93.3% 75%, 50% 100%, 6.7% 75%, 6.7% 25%)';

  return (
    <div 
      className={`${sizeConfig.container} relative cursor-pointer group`}
      onClick={onClick}
      onContextMenu={onContextMenu}
      title={`${champion.name} (${champion.cost} cost): ${champion.ability.name}`}
    >
      {/* Hexagon with colored border */}
      <div 
        className={`${sizeConfig.hexagon} relative`}
        style={{
          filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.3))'
        }}
      >
        {/* Colored border layer */}
        <div 
          className={`absolute inset-0 ${costColor.bg} group-hover:scale-105 transition-transform`}
          style={{ clipPath: hexagonClip }}
        />
        
        {/* Inner hexagon with image */}
        <div 
          className="absolute inset-1 bg-gray-800 overflow-hidden"
          style={{ clipPath: hexagonClip }}
        >
          {imagePath && !imageError ? (
            <img
              src={imagePath}
              alt={champion.name}
              className="absolute inset-0 w-full h-full object-cover"
              style={{
                transformOrigin: 'right 15%',
                transform: 'scale(2.2)',
              }}
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="w-full h-full bg-gray-700 flex items-center justify-center text-xs font-bold text-white">
              {imageError ? champion.name.slice(0, 3).toUpperCase() : '...'}
            </div>
          )}
        </div>
        
        {/* Text overlays on the hexagon */}
        {/* Champion name and cost */}
        <div 
          className={`absolute bottom-3 left-0 right-0 text-center ${sizeConfig.name} font-bold text-white flex items-center justify-center gap-1`}
          style={{
            textShadow: '2px 2px 4px rgba(0, 0, 0, 0.9), 0 2px 4px rgba(0, 0, 0, 0.7)'
          }}
        >
          <div className={`${sizeConfig.cost} bg-black bg-opacity-70 text-white rounded-full flex items-center justify-center font-bold border border-gray-500`}>
            {champion.cost}
          </div>
          <span className="truncate">{champion.name}</span>
        </div>
        
        {/* Star level overlay - below name */}
        <div 
          className={`absolute bottom-0 left-0 right-0 text-center ${sizeConfig.stars} ${starColor} font-bold`}
          style={{
            textShadow: '2px 2px 4px rgba(0, 0, 0, 0.7), 0 3px 1px rgba(0, 0, 0, 0.9)'
          }}
        >
          {'★'.repeat(starLevel)}
        </div>
      </div>
      
      {/* Traits - positioned at bottom */}
      {traits && champion.traits.length > 0 && (
        <div className="absolute -bottom-1 left-1/2 transform -translate-x-1/2 flex gap-0.5">
          {champion.traits.slice(0, 3).map(traitId => {
            const trait = traits[traitId];
            if (!trait) return null;
            
            return (
              <div
                key={traitId}
                className={`${sizeConfig.traits} flex-shrink-0 bg-gray-900 rounded border border-gray-600`}
                title={trait.name}
                style={{ boxShadow: '0 1px 2px rgba(0, 0, 0, 0.3)' }}
              >
                <img
                  src={`/assets/traits/${trait.image.full}`}
                  alt={trait.name}
                  className="w-full h-full object-cover rounded"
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