import { useAssetContext } from './hooks/useAssetContext';
import { LoadingOverlay, AssetLoadingBar } from './components/loading';
import { BoardStateInput } from './components/board';
import { HeaderSearch } from './components/HeaderSearch';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Recommendations } from './components/Recommendations';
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
						<Recommendations error={error} retry={retry} />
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
