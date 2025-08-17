import { memo, useMemo } from 'react';
import { type TFTData } from '../../types/tft';
import { useBoardState } from '../../stores/boardState';
import { type ContestationLevel, type ContestedUnits } from '../../types/contestation';
import { ChampionIcon } from '../ChampionIcon';

interface ContestationTrackerProps {
	data: TFTData;
	className?: string;
}

// Visual styling for each contestation level
const contestationStyles: Record<
	ContestationLevel,
	{
		color: string;
		bgColor: string;
		borderColor: string;
		textColor: string;
		description: string;
		playerCount: string;
	}
> = {
	low: {
		color: 'text-yellow-400',
		bgColor: 'bg-yellow-900/30',
		borderColor: 'border-yellow-400',
		textColor: 'text-yellow-200',
		description: 'Low contestation',
		playerCount: '1-2 players',
	},
	medium: {
		color: 'text-orange-400',
		bgColor: 'bg-orange-900/30',
		borderColor: 'border-orange-400',
		textColor: 'text-orange-200',
		description: 'Medium contestation',
		playerCount: '3-4 players',
	},
	high: {
		color: 'text-red-400',
		bgColor: 'bg-red-900/30',
		borderColor: 'border-red-400',
		textColor: 'text-red-200',
		description: 'High contestation',
		playerCount: '5-6 players',
	},
	'very-high': {
		color: 'text-red-600',
		bgColor: 'bg-red-900/50',
		borderColor: 'border-red-600',
		textColor: 'text-red-100',
		description: 'Very high contestation',
		playerCount: '7+ players',
	},
};

// Preset configurations for common lobby scenarios
const contestationPresets: Record<string, { name: string; description: string; units: ContestedUnits }> = {
	'reroll-lobby': {
		name: 'Reroll Lobby',
		description: 'Most 1-2 cost units contested',
		units: {}, // Will be populated with 1-2 cost units
	},
	'fast-8-lobby': {
		name: 'Fast 8 Lobby',
		description: 'Most 4-5 cost units contested',
		units: {}, // Will be populated with 4-5 cost units
	},
};

export const ContestationTracker = memo(({ data, className = '' }: ContestationTrackerProps) => {
	const {
		contestedUnits,
		cycleContestationLevel,
		reverseContestationLevel,
		setContestedUnitsFromPreset,
		clearContestedUnits,
		getContestedUnitsCount,
	} = useBoardState();

	// Group champions by cost
	const championsByCost = useMemo(() => {
		const grouped: Record<number, (typeof data.champions)[string][]> = {};

		Object.values(data.champions).forEach(champion => {
			if (!grouped[champion.cost]) {
				grouped[champion.cost] = [];
			}
			grouped[champion.cost].push(champion);
		});

		// Sort champions within each cost group by name
		Object.keys(grouped).forEach(cost => {
			grouped[Number(cost)].sort((a, b) => a.name.localeCompare(b.name));
		});

		return grouped;
	}, [data]);

	// Generate preset configurations based on current data
	const generatedPresets = useMemo(() => {
		const presets = { ...contestationPresets };

		// Generate reroll lobby preset (1-2 cost units)
		const rerollUnits: ContestedUnits = {};
		[1, 2].forEach(cost => {
			if (championsByCost[cost]) {
				championsByCost[cost].forEach(champion => {
					rerollUnits[champion.id] = 'medium';
				});
			}
		});
		presets['reroll-lobby'].units = rerollUnits;

		// Generate fast 8 lobby preset (4-5 cost units)
		const fast8Units: ContestedUnits = {};
		[4, 5].forEach(cost => {
			if (championsByCost[cost]) {
				championsByCost[cost].forEach(champion => {
					fast8Units[champion.id] = 'high';
				});
			}
		});
		presets['fast-8-lobby'].units = fast8Units;

		return presets;
	}, [championsByCost]);

	const handlePresetClick = (presetKey: string) => {
		const preset = generatedPresets[presetKey];
		if (preset) {
			setContestedUnitsFromPreset(preset.units);
		}
	};

	const handleChampionClick = (championId: string) => {
		cycleContestationLevel(championId);
	};

	const handleChampionRightClick = (e: React.MouseEvent, championId: string) => {
		e.preventDefault();
		reverseContestationLevel(championId);
	};

	const contestedCount = getContestedUnitsCount();

	return (
		<div className={`space-y-4 ${className}`}>
			{/* Header with presets and actions */}
			<div className='flex flex-wrap items-center justify-between gap-2'>
				<div className='flex flex-wrap gap-2'>
					{Object.entries(generatedPresets).map(([key, preset]) => (
						<button
							key={key}
							onClick={() => handlePresetClick(key)}
							className='px-3 py-1 text-xs bg-blue-600/20 hover:bg-blue-600/40 
								border border-blue-400/30 rounded transition-colors'
							title={preset.description}
						>
							{preset.name}
						</button>
					))}
				</div>

				<div className='flex items-center gap-2'>
					<span className='text-sm text-gray-400'>{contestedCount} contested</span>
					{contestedCount > 0 && (
						<button
							onClick={clearContestedUnits}
							className='px-2 py-1 text-xs bg-red-600/20 hover:bg-red-600/40 
								border border-red-400/30 rounded transition-colors'
						>
							Clear All
						</button>
					)}
				</div>
			</div>

			{/* Legend */}
			<div className='flex flex-wrap gap-3 text-xs'>
				{Object.entries(contestationStyles).map(([level, style]) => (
					<div key={level} className='flex items-center gap-1'>
						<div className={`w-3 h-3 rounded border ${style.borderColor} ${style.bgColor}`} />
						<span className={style.textColor}>{style.playerCount}</span>
					</div>
				))}
			</div>

			{/* Champions grid organized by cost */}
			<div className='space-y-4'>
				{[1, 2, 3, 4, 5].map(cost => {
					const champions = championsByCost[cost] || [];
					if (champions.length === 0) return null;

					return (
						<div key={cost} className='space-y-2'>
							<h3 className='text-sm font-medium text-gray-300 flex items-center gap-2'>
								<span
									className={`px-2 py-1 rounded text-xs font-bold ${
										cost === 1
											? 'bg-gray-400/20 text-gray-200'
											: cost === 2
												? 'bg-green-400/20 text-green-200'
												: cost === 3
													? 'bg-blue-400/20 text-blue-200'
													: cost === 4
														? 'bg-purple-400/20 text-purple-200'
														: 'bg-yellow-400/20 text-yellow-200'
									}`}
								>
									{cost} Cost
								</span>
								<span className='text-gray-500'>
									({champions.filter(c => contestedUnits[c.id]).length}/{champions.length} contested)
								</span>
							</h3>

							<div className='grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-2'>
								{champions.map(champion => {
									const contestationLevel = contestedUnits[champion.id];
									const style = contestationLevel ? contestationStyles[contestationLevel] : null;

									return (
										<div
											key={champion.id}
											className='relative group cursor-pointer flex items-center gap-2 p-2 rounded-lg transition-all duration-200 hover:bg-gray-800/50'
											onClick={() => handleChampionClick(champion.id)}
											onContextMenu={(e) => handleChampionRightClick(e, champion.id)}
											title={`${champion.name}${contestationLevel ? ` - ${style?.description} (${style?.playerCount})` : ' - Click to mark as contested, right-click to decrease'}`}
										>
											<div
												className={`relative transition-all duration-200 rounded-lg overflow-hidden flex-shrink-0
												${
													contestationLevel
														? `${style?.bgColor} ${style?.borderColor} border-2 shadow-lg`
														: 'border border-gray-600 hover:border-gray-400'
												}`}
											>
												<ChampionIcon champion={champion} size='small' className='w-12 h-12' />

												{/* Contestation indicator */}
												{contestationLevel && (
													<div
														className={`absolute -top-1 -right-1 w-4 h-4 rounded-full 
														${style?.bgColor} ${style?.borderColor} border flex items-center justify-center`}
													>
														<span className={`text-xs font-bold ${style?.textColor}`}>
															{contestationLevel === 'low'
																? '2'
																: contestationLevel === 'medium'
																	? '4'
																	: contestationLevel === 'high'
																		? '6'
																		: '7+'}
														</span>
													</div>
												)}
											</div>
											
											{/* Champion name */}
											<span className={`text-sm font-medium flex-1 min-w-0 ${
												contestationLevel ? style?.textColor : 'text-gray-300'
											}`}>
												{champion.name}
											</span>
										</div>
									);
								})}
							</div>
						</div>
					);
				})}
			</div>

			{/* Usage hint */}
			<div className='text-xs text-gray-500 mt-4'>
				Left-click to increase contestation level, right-click to decrease. Cycle: None ⇄ Low ⇄ Medium ⇄ High ⇄ Very High
			</div>
		</div>
	);
});

ContestationTracker.displayName = 'ContestationTracker';
