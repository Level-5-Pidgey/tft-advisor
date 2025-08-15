import { CompositionRecommendation } from '../types/recommendation.ts';

interface RecommendationCardProps {
	comp: CompositionRecommendation;
}

interface RecommendationsProps {
	error?: Error | null;
	retry?: () => void;
}

function RecommendationCard({ comp }: RecommendationCardProps) {
	return (
		<div
			style={{
				backgroundColor: '#374151',
				borderRadius: '8px',
				padding: '16px',
				border: '1px solid #4b5563',
			}}
		>
			<div
				style={{
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'space-between',
					marginBottom: '12px',
				}}
			>
				<h3 style={{ fontWeight: '600', color: 'white' }}>{comp.name}</h3>
				<span
					style={{
						color: 'white',
						fontWeight: 'bold',
						fontSize: '1.125rem',
					}}
				>
					Score: <span style={{ color: '#c9aa71' }}>{comp.score}</span>
				</span>
			</div>

			<div
				style={{
					display: 'flex',
					gap: '8px',
					marginBottom: '12px',
					flexWrap: 'wrap',
				}}
			>
				{comp.units.late.map((unit, idx) => (
					<div
						key={idx}
						style={{
							width: '32px',
							height: '32px',
							backgroundColor: '#4b5563',
							border: '1px solid #6b7280',
							borderRadius: '4px',
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
							fontSize: '0.75rem',
							color: 'white',
							fontWeight: '600',
						}}
					>
						{unit.name.slice(0, 4)}
					</div>
				))}
			</div>

			<div
				style={{
					fontSize: '0.75rem',
					color: '#9ca3af',
					marginBottom: '8px',
				}}
			>
				Missing: -- items
			</div>

			<button
				style={{
					width: '100%',
					marginTop: '8px',
					padding: '8px 12px',
					backgroundColor: '#c9aa71',
					color: '#1f2937',
					borderRadius: '6px',
					fontSize: '0.875rem',
					fontWeight: '600',
					border: 'none',
					cursor: 'pointer',
				}}
			>
				View Guide
			</button>
		</div>
	);
}

export function Recommendations({ error, retry }: RecommendationsProps) {
	const mockRecommendations: CompositionRecommendation[] = [];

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
							mockRecommendations.map((comp, i) => <RecommendationCard key={i} comp={comp} />)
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
