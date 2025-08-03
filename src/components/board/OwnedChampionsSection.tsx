import { memo, useMemo } from 'react';
import { type TFTData} from '../../types/tft';
import { useBoardState } from '../../stores/boardState';
import { HexagonChampion } from '../HexagonChampion';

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

  // Calculate trait counts and determine trait tiers
  const traitsSummary = useMemo(() => {
    const traitCounts: Record<string, number> = {};
    
    // Count all traits from owned champions
    ownedChampionsList.forEach(({ champion }) => {
      champion.traits.forEach(traitId => {
        traitCounts[traitId] = (traitCounts[traitId] || 0) + 1;
      });
    });
    
    // Create summary with trait data and tier information
    return Object.entries(traitCounts)
      .map(([traitId, count]) => {
        const trait = data.traits[traitId];
        if (!trait) return null;
        
        // Determine trait tier based on count and trait sets
        let tier = 0;
        let tierColor = 'text-gray-400';
        
        for (const set of trait.sets) {
          if (count >= set.min && (!set.max || count <= set.max)) {
            tier = set.style;
            break;
          }
        }
        
        // Color based on tier
        switch (tier) {
          case 1:
            tierColor = 'text-yellow-600'; // Bronze
            break;
          case 2:
            tierColor = 'text-gray-300'; // Silver
            break;
          case 3:
            tierColor = 'text-yellow-400'; // Gold
            break;
          case 4:
            tierColor = 'text-purple-400'; // Prismatic
            break;
          default:
            tierColor = 'text-gray-500'; // No tier
        }
        
        return {
          trait,
          count,
          tier,
          tierColor,
          active: tier > 0
        };
      })
      .filter(Boolean)
      .sort((a, b) => {
        // Sort by active traits first, then by tier, then by count
        if (a!.active !== b!.active) return b!.active ? 1 : -1;
        if (a!.tier !== b!.tier) return b!.tier - a!.tier;
        return b!.count - a!.count;
      }) as Array<{
        trait: any;
        count: number;
        tier: number;
        tierColor: string;
        active: boolean;
      }>;
  }, [ownedChampionsList, data.traits]);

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

      {/* Traits Summary */}
      {traitsSummary.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
            <span className="text-sm text-white">Active Traits</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {traitsSummary.map(({ trait, count, tier, tierColor, active }) => (
              <div
                key={trait.id}
                className={`flex items-center gap-2 px-2 py-1 rounded ${
                  active ? 'bg-gray-700 border border-gray-600' : 'bg-gray-800 border border-gray-700'
                } transition-colors`}
                title={`${trait.name}: ${count} champions (Tier ${tier})`}
              >
                <img
                  src={`/assets/traits/${trait.image.full}`}
                  alt={trait.name}
                  className="w-4 h-4 object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <span className={`text-xs font-medium ${tierColor}`}>
                  {count}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Hexagon grid of champions */}
      <div className="flex flex-wrap gap-1 justify-start">
        {ownedChampionsList.map(({ champion, starLevel, championId }) => (
          <HexagonChampion
            key={championId}
            champion={champion}
            starLevel={starLevel}
            size="large"
            traits={data.traits}
            onClick={() => cycleChampionStars(championId)}
            onContextMenu={(e) => {
              e.preventDefault();
              setChampionStars(championId, undefined);
            }}
          />
        ))}
      </div>

      <div className="mt-4 text-xs text-gray-400">
        Total: {totalChampions} • {totalStars} ★
      </div>
    </div>
  );
});

OwnedChampionsSection.displayName = 'OwnedChampionsSection';