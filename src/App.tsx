import { useAssetContext } from './hooks/useAssetContext';
import { LoadingOverlay, AssetLoadingBar } from './components/loading';
import { BoardStateInput } from './components/board';
import { HeaderSearch } from './components/HeaderSearch';
import { ErrorBoundary } from './components/ErrorBoundary';
import './App.css';

function AppContent() {
	const { assets, loading, error, progress, retry, cancel, loadingMode, setLoadingMode } = useAssetContext();

	// Show loading overlay during initial load
	if (loading && loadingMode === 'overlay' && progress) {
		return (
			<LoadingOverlay
				progress={progress}
				error={error}
				onRetry={retry}
				title='TFT Comp Planner'
				subtitle='Preparing your team composition guide'
			/>
		);
	}

	// Show error state if loading failed and not in overlay mode
	if (error && !loading) {
		return (
			<div className='min-h-screen bg-gray-900 flex items-center justify-center p-6'>
				<div className='max-w-md w-full'>
					<AssetLoadingBar
						progress={
							progress || {
								downloaded: 0,
								total: 0,
								percentage: 0,
								stage: 'downloading',
								message: error?.message || 'Failed to load assets',
							}
						}
						error={error}
						onRetry={retry}
						minimizable={false}
					/>
				</div>
			</div>
		);
	}

	// Show main app content when assets are loaded
	if (assets) {
		return (
			<div className='h-screen bg-gray-900 text-white flex flex-col'>
				{/* Header */}
				<header className='bg-gray-800 border-b border-gray-600 p-4 flex-shrink-0'>
					<div className='max-w-7xl mx-auto flex items-center justify-between gap-6'>
						<h1 className='text-2xl font-bold text-tft-gold flex-shrink-0'>TFT Comp Planner</h1>

						{/* Search Bar in Header */}
						<HeaderSearch data={assets} />

						<div className='flex items-center gap-4 flex-shrink-0'>
							<button
								onClick={() => setLoadingMode('minimal')}
								className='px-3 py-1.5 text-sm bg-gray-600 hover:bg-gray-500 text-white rounded border border-gray-500 transition-colors'
							>
								Check for Updates
							</button>
							<div className='text-sm text-gray-300'>
								Assets: <span className='text-tft-gold'>{assets.version}</span>
							</div>
						</div>
					</div>
				</header>

				{/* Main Content */}
				<main className='flex-1 p-6 overflow-hidden'>
					<div className='flex gap-6 h-full'>
						{/* Left Panel - Board State Input */}
						<div className='w-2/3 bg-gray-800 rounded-lg border border-gray-600'>
							<BoardStateInput data={assets} />
						</div>

						{/* Right Panel - Recommendations */}
						<div className='w-1/3 bg-gray-800 rounded-lg border border-gray-600 flex flex-col'>
							<div style={{ padding: '24px', borderBottom: '1px solid #374151' }}>
								<h2 style={{ fontSize: '1.25rem', fontWeight: '600', color: 'white' }}>
									Recommended Team Compositions
								</h2>
							</div>

							<div style={{ flex: 1, padding: '24px', overflowY: 'auto' }}>
								{error ? (
									<div style={{ color: '#f87171', fontSize: '0.875rem' }}>
										<p style={{ fontWeight: '600', marginBottom: '8px' }}>
											❌ Unable to load TFT data
										</p>
										<p style={{ marginBottom: '8px' }}>{error.message}</p>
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
								) : (
									<div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
										{/* Recommendation Cards */}
										{[
											{
												name: 'Recommended Comp #1',
												score: 100,
												units: ['unit1', 'unit2', 'unit3'],
											},
											{ name: 'Recommended Comp #2', score: 90, units: ['unit4', 'unit5'] },
										].map((comp, i) => (
											<div
												key={i}
												style={{
													backgroundColor: '#374151',
													borderRadius: '8px',
													padding: '16px',
													border: '1px solid #4b5563',
													cursor: 'pointer',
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
													{comp.units.map((unitName, idx) => (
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
															{unitName.slice(0, 4)}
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
										))}

										{/* Placeholder message */}
										<div style={{ textAlign: 'center', padding: '32px 0', color: '#6b7280' }}>
											<div style={{ fontSize: '2rem', marginBottom: '8px' }}>⚡</div>
											<p style={{ fontSize: '0.875rem' }}>
												Add items and units to see recommendations
											</p>
										</div>
									</div>
								)}
							</div>
						</div>
					</div>
				</main>

				{/* Minimal Loading Bar */}
				{loading && loadingMode === 'minimal' && progress && (
					<AssetLoadingBar
						progress={progress}
						error={error}
						onRetry={retry}
						onCancel={cancel}
						minimizable={true}
						className='fixed bottom-4 right-4 z-50'
					/>
				)}
			</div>
		);
	}

	// Fallback loading state
	return (
		<div className='min-h-screen bg-gray-900 flex items-center justify-center'>
			<div className='text-center'>
				<div className='w-16 h-16 border-4 border-tft-gold border-t-transparent rounded-full animate-spin mx-auto mb-4'></div>
				<h2 className='text-xl font-semibold text-white mb-2'>Loading TFT Advisor</h2>
				<p className='text-gray-400'>Initializing application...</p>
			</div>
		</div>
	);
}

function App() {
	return (
		<ErrorBoundary>
			<AppContent />
		</ErrorBoundary>
	);
}

export default App;
