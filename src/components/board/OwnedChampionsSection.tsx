import { memo, useMemo } from 'react';
import { type TFTData} from '../../types/tft';
import { useBoardState } from '../../stores/boardState';
import { ChampionIcon } from '../ChampionIcon';

const starColors = {
  1: 'text-gray-400',
  2: 'text-yellow-400',
  3: 'text-yellow-500',
  4: 'text-teal-400'
};

interface OwnedChampionsSectionProps {
  data: TFTData;
  className?: string;
}

export const OwnedChampionsSection = memo(({ 
  data, 
  className = '' 
}: OwnedChampionsSectionProps) => {
  const { champions: ownedChampions, cycleChampionStars, setChampionStars, getChampionCount } = useBoardState();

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


  if (totalChampions === 0) {
    return (
      <div className={`${className}`}>
        <p className="text-gray-400 text-center py-8">No champions selected</p>
      </div>
    );
  }

  return (
    <div className={`${className}`}>
      {/* Champions indicator */}
      <div className="flex items-center gap-2 mb-4">
        <div className="w-3 h-3 bg-green-500 rounded-full"></div>
        <span className="text-sm text-white">Champions ({totalChampions})</span>
      </div>

      {/* Simple grid of champions */}
      <div className="grid grid-cols-4 gap-2">
        {ownedChampionsList.map(({ champion, starLevel, championId }) => (
          <div
            key={championId}
            onClick={() => cycleChampionStars(championId)}
            onContextMenu={(e) => {
              e.preventDefault();
              setChampionStars(championId, undefined);
            }}
            className="bg-gray-700 border border-gray-600 rounded p-2 cursor-pointer hover:bg-gray-600 transition-colors"
          >
            <div className="flex items-center justify-center h-12 mb-1">
              <ChampionIcon 
                champion={champion}
                starLevel={starLevel}
                size="small"
              />
            </div>
            <div className="text-xs text-white text-center truncate">{champion.name}</div>
            <div className="text-xs text-center">
              <span className={starColors[starLevel as keyof typeof starColors] || 'text-gray-400'}>{'★'.repeat(starLevel)}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 text-xs text-gray-400">
        Total: {totalChampions} • {totalStars} ★
      </div>
    </div>
  );
});

OwnedChampionsSection.displayName = 'OwnedChampionsSection';