import { memo, useMemo } from 'react';
import {TFTChampion, type TFTData} from '../../types/tft';
import { useBoardState } from '../../stores/boardState';
import { ChampionIcon } from '../ChampionIcon';
import type { ChampionStarLevel } from '../../types/champion';

interface OwnedChampionsSectionProps {
  data: TFTData;
  getImagePath: (championId: string) => Promise<string | null>;
  className?: string;
}

export const OwnedChampionsSection = memo(({ 
  data, 
  getImagePath, 
  className = '' 
}: OwnedChampionsSectionProps) => {
  const { champions: ownedChampions, cycleChampionStars, getChampionCount } = useBoardState();

  // Get owned champions with their data
  const ownedChampionsList = useMemo(() => {
    return Object.entries(ownedChampions)
      .map(([championId, starLevel]) => ({
        champion: data.champions[championId],
        starLevel,
        championId
      }))
      .filter(({ champion }) => champion) // Filter out champions that don't exist in data
      .sort((a, b) => {
        // Sort by cost, then by name
        if (a.champion.cost !== b.champion.cost) {
          return a.champion.cost - b.champion.cost;
        }
        return a.champion.name.localeCompare(b.champion.name);
      });
  }, [ownedChampions, data.champions]);

  const totalChampions = getChampionCount();
  const totalStars = Object.values(ownedChampions).reduce((sum, stars) => sum + stars, 0);

  // Group champions by cost
  const championsByCost = useMemo(() => {
    const grouped: Record<number, typeof ownedChampionsList> = {};
    ownedChampionsList.forEach(item => {
      const cost = item.champion.cost;
      if (!grouped[cost]) grouped[cost] = [];
      grouped[cost].push(item);
    });
    return grouped;
  }, [ownedChampionsList]);

  if (totalChampions === 0) {
    return (
      <div className={`bg-gray-800 rounded-lg p-6 ${className}`}>
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <div className="w-3 h-3 bg-green-500 rounded-full"></div>
          Champions
          <span className="text-sm text-gray-400 font-normal">(0)</span>
        </h3>
        <div className="text-center py-8">
          <div className="text-4xl mb-2">⚔️</div>
          <p className="text-gray-400 text-sm">No champions selected</p>
          <p className="text-gray-500 text-xs mt-1">Search above to add champions</p>
        </div>
      </div>
    );
  }

  const costColors = {
    1: 'border-gray-500',
    2: 'border-green-500',
    3: 'border-blue-500',
    4: 'border-purple-500',
    5: 'border-yellow-500'
  };

  return (
    <div className={`bg-gray-800 rounded-lg p-6 ${className}`}>
      <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <div className="w-3 h-3 bg-green-500 rounded-full"></div>
        Champions
        <span className="text-sm text-gray-400 font-normal">({totalChampions})</span>
      </h3>

      <div className="space-y-4">
        {[1, 2, 3, 4, 5].map(cost => {
          const championsForCost = championsByCost[cost] || [];
          if (championsForCost.length === 0) return null;

          return (
            <div key={cost} className={`border-l-4 ${costColors[cost as keyof typeof costColors]} pl-4`}>
              <h4 className="text-sm font-medium text-gray-300 mb-3 flex items-center gap-2">
                <span>{cost} Cost</span>
                <span className="text-xs text-gray-500">({championsForCost.length})</span>
              </h4>
              <div className="space-y-2">
                {championsForCost.map(({ champion, starLevel, championId }) => (
                  <OwnedChampionCard
                    key={championId}
                    champion={champion}
                    starLevel={starLevel}
                    getImagePath={getImagePath}
                    onCycleStars={() => cycleChampionStars(championId)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Stats and Actions */}
      <div className="mt-6 pt-4 border-t border-gray-700">
        <div className="flex justify-between items-center text-sm mb-2">
          <span className="text-gray-400">Total: {totalChampions} champions</span>
          <span className="text-gray-400">Total ★: {totalStars}</span>
        </div>
        <button
          onClick={() => {
            Object.keys(ownedChampions).forEach(championId => {
              // Cycle through to remove (None → 1★ → 2★ → 3★ → None)
              const currentStars = ownedChampions[championId];
              for (let i = 0; i <= currentStars; i++) {
                cycleChampionStars(championId);
              }
            });
          }}
          className="w-full px-3 py-2 text-xs bg-red-600 hover:bg-red-500 text-white rounded transition-colors"
          disabled={totalChampions === 0}
        >
          Clear All Champions
        </button>
      </div>
    </div>
  );
});

// Individual owned champion card component
interface OwnedChampionCardProps {
  champion: TFTChampion;
  starLevel: ChampionStarLevel;
  getImagePath: (championId: string) => Promise<string | null>;
  onCycleStars: () => void;
}

const OwnedChampionCard = memo(({ 
  champion, 
  starLevel, 
  getImagePath, 
  onCycleStars 
}: OwnedChampionCardProps) => {
  const starText = '★'.repeat(starLevel);

  return (
    <div className="flex items-center gap-3 p-3 bg-gray-700 rounded-lg group hover:bg-gray-650 transition-colors">
      {/* Champion Icon */}
      <div className="flex-shrink-0">
        <ChampionIcon 
          champion={champion}
          starLevel={starLevel}
          size="medium"
          getImagePath={getImagePath}
        />
      </div>

      {/* Champion Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-medium text-white truncate">{champion.name}</span>
          <span className="text-tft-gold font-bold text-sm">{starText}</span>
        </div>
        <div className="text-sm text-gray-400 truncate">
          {champion.cost} cost • {champion.traits.slice(0, 2).join(', ')}
          {champion.traits.length > 2 && '...'}
        </div>
      </div>

      {/* Star Level Control */}
      <div className="flex items-center gap-2">
        <button
          onClick={onCycleStars}
          className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded text-xs font-medium transition-colors"
          title="Click to cycle star level (1★ → 2★ → 3★ → 4★ → Remove)"
        >
          Cycle ★
        </button>
      </div>
    </div>
  );
});

OwnedChampionCard.displayName = 'OwnedChampionCard';
OwnedChampionsSection.displayName = 'OwnedChampionsSection';