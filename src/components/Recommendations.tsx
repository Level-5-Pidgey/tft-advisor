import { RecommendationCard } from './recommendations/RecommendationCard';
import { useBoardState } from '../stores/boardState';
import type { CompositionRecommendation } from '../types/recommendation';

interface RecommendationsProps {
	error?: Error | null;
	retry?: () => void;
}

export function Recommendations({ error, retry }: RecommendationsProps) {
	// Get player's current items from board state
	const items = useBoardState(state => state.items);
	// Mock data to showcase the UI components
	const mockRecommendations: CompositionRecommendation[] = [
		{
			id: '1',
			name: 'Heartsteel Reroll',
			score: 87,
			tier: 'A',
			playstyle: 'Reroll',
			units: {
				early: [
					{
						name: 'TFT15_Lux',
						stars: 2,
						status: 'owned',
						items: [],
					},
					{
						name: 'TFT15_Garen',
						stars: 2,
						status: 'missing',
						items: [],
					},
					{
						name: 'TFT15_Udyr',
						stars: 1,
						status: 'owned',
						items: [],
					},
				],
				late: [
					{
						name: 'TFT15_Ahri',
						stars: 3,
						status: 'owned',
						position: { x: 2, y: 3 },
						items: [
							{
								name: 'TFT_Item_InfinityEdge',
								status: 'available',
								alternatives: ['TFT_Item_GuinsoosRageblade', 'TFT_Item_JeweledGauntlet'],
							},
							{
								name: 'TFT_Item_ArchangelsStaff',
								status: 'has_components',
								alternatives: ['TFT_Item_RabadonsDeathcap'],
							},
							{
								name: 'TFT_Item_Bloodthirster',
								status: 'missing',
							},
						],
					},
					{
						name: 'TFT15_Swain',
						stars: 2,
						status: 'upgradable',
						position: { x: 1, y: 2 },
						items: [
							{
								name: 'TFT_Item_DragonsClaw',
								status: 'available',
							},
							{
								name: 'TFT_Item_WarmogsArmor',
								status: 'missing',
							},
						],
					},
					{
						name: 'TFT15_Lux',
						stars: 3,
						status: 'owned',
						position: { x: 4, y: 2 },
						items: [
							{
								name: 'TFT_Item_RabadonsDeathcap',
								status: 'has_components',
							},
						],
					},
					{
						name: 'TFT15_Karma',
						stars: 2,
						status: 'missing',
						position: { x: 0, y: 1 },
						items: [
							{
								name: 'TFT_Item_JeweledGauntlet',
								status: 'missing',
							},
						],
					},
					{
						name: 'TFT15_Gwen',
						stars: 2,
						status: 'owned',
						position: { x: 5, y: 1 },
						items: [],
					},
				],
			},
			traits: [
				{ name: 'Heartsteel', level: 5 },
				{ name: 'Disco', level: 3 },
				{ name: 'Pentakill', level: 2 },
			],
			guideUrl: 'https://metatft.com/comps/heartsteel-reroll',
		},
		{
			id: '2',
			name: 'Pentakill Kayle',
			score: 96,
			tier: 'S',
			playstyle: '4-cost Fast 8',
			units: {
				early: [
					{
						name: 'TFT15_Darius',
						stars: 2,
						status: 'owned',
						items: [],
					},
					{
						name: 'TFT15_Viego',
						stars: 1,
						status: 'missing',
						items: [],
					},
				],
				late: [
					{
						name: 'TFT15_Kayle',
						stars: 2,
						status: 'missing',
						position: { x: 3, y: 3 },
						items: [
							{
								name: 'TFT_Item_GuinsoosRageblade',
								status: 'has_components',
								alternatives: ['TFT_Item_InfinityEdge'],
							},
							{
								name: 'TFT_Item_LastWhisper',
								status: 'available',
							},
							{
								name: 'TFT_Item_Bloodthirster',
								status: 'missing',
							},
						],
					},
					{
						name: 'TFT15_Darius',
						stars: 3,
						status: 'owned',
						position: { x: 2, y: 2 },
						items: [
							{
								name: 'TFT_Item_Redemption',
								status: 'available',
							},
						],
					},
					{
						name: 'TFT15_Viego',
						stars: 2,
						status: 'upgradable',
						position: { x: 4, y: 2 },
						items: [
							{
								name: 'TFT_Item_BansheesVeil',
								status: 'missing',
							},
						],
					},
					{
						name: 'TFT15_Malzahar',
						stars: 2,
						status: 'owned',
						position: { x: 1, y: 1 },
						items: [],
					},
					{
						name: 'TFT15_Gangplank',
						stars: 2,
						status: 'missing',
						position: { x: 5, y: 1 },
						items: [],
					},
					{
						name: 'TFT15_Braum',
						stars: 2,
						status: 'owned',
						position: { x: 0, y: 0 },
						items: [],
					},
				],
			},
			traits: [
				{ name: 'Pentakill', level: 5 },
				{ name: 'Country', level: 3 },
				{ name: 'Mosher', level: 2 },
			],
			guideUrl: 'https://tactics.tools/team-builder/pentakill-kayle',
		},
		{
			id: '3',
			name: 'True Damage Yasuo',
			score: 74,
			tier: 'B',
			playstyle: 'Standard',
			units: {
				early: [
					{
						name: 'TFT15_Yasuo',
						stars: 1,
						status: 'owned',
						items: [],
					},
					{
						name: 'TFT15_Akali',
						stars: 2,
						status: 'owned',
						items: [],
					},
					{
						name: 'TFT15_KaiSa',
						stars: 1,
						status: 'missing',
						items: [],
					},
				],
				late: [
					{
						name: 'TFT15_Yasuo',
						stars: 3,
						status: 'upgradable',
						position: { x: 3, y: 2 },
						items: [
							{
								name: 'TFT_Item_InfinityEdge',
								status: 'available',
							},
							{
								name: 'TFT_Item_Bloodthirster',
								status: 'has_components',
							},
						],
					},
					{
						name: 'TFT15_Akali',
						stars: 3,
						status: 'owned',
						position: { x: 1, y: 3 },
						items: [
							{
								name: 'TFT_Item_BansheesVeil',
								status: 'missing',
							},
						],
					},
					{
						name: 'TFT15_KaiSa',
						stars: 2,
						status: 'missing',
						position: { x: 5, y: 3 },
						items: [],
					},
					{
						name: 'TFT15_Ekko',
						stars: 2,
						status: 'owned',
						position: { x: 2, y: 1 },
						items: [],
					},
					{
						name: 'TFT15_Senna',
						stars: 2,
						status: 'missing',
						position: { x: 4, y: 1 },
						items: [],
					},
				],
			},
			traits: [
				{ name: 'True Damage', level: 5 },
				{ name: 'Breakout', level: 2 },
				{ name: 'Edgelord', level: 2 },
			],
			guideUrl: 'https://tftacademy.gg/true-damage-yasuo',
		},
	];

	const handleGuideClick = (url: string) => {
		window.open(url, '_blank');
	};

	const errorElement = (error: Error | null | undefined) => (
		<div style={{ color: '#f87171', fontSize: '0.875rem' }}>
			<p style={{ fontWeight: '600', marginBottom: '8px' }}>❌ Unable to load TFT data</p>
			<p style={{ marginBottom: '8px' }}>{error?.message}</p>
			<button
				onClick={retry}
				style={{
					padding: '4px 12px',
					backgroundColor: '#dc2626',
					color: 'white',
					borderRadius: '4px',
					border: 'none',
					cursor: 'pointer',
				}}
			>
				Retry
			</button>
		</div>
	);

	return (
		<div className='w-1/3 bg-gray-800 rounded-lg border border-gray-600 flex flex-col'>
			<div style={{ padding: '24px', borderBottom: '1px solid #374151' }}>
				<h2 style={{ fontSize: '1.25rem', fontWeight: '600', color: 'white' }}>
					Recommended Team Compositions
				</h2>
			</div>

			<div style={{ flex: 1, padding: '24px', overflowY: 'auto' }}>
				{error ? (
					errorElement(error)
				) : (
					<div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
						{mockRecommendations.length > 0 ? (
							mockRecommendations.map(recommendation => (
								<RecommendationCard
									key={recommendation.id}
									recommendation={recommendation}
									playerItems={items}
									onGuideClick={handleGuideClick}
									defaultExpanded={false}
								/>
							))
						) : (
							<div style={{ textAlign: 'center', padding: '32px 0', color: '#6b7280' }}>
								<div style={{ fontSize: '2rem', marginBottom: '8px' }}>⚡</div>
								<p style={{ fontSize: '0.875rem' }}>Add items and units to see recommendations</p>
							</div>
						)}
					</div>
				)}
			</div>
		</div>
	);
}
