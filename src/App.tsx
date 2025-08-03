import { useAssetContext } from './hooks/useAssetContext'
import { LoadingOverlay, AssetLoadingBar } from './components/loading'
import { BoardStateInput } from './components/board'
import './App.css'

function AppContent() {
  const { 
    assets, 
    loading, 
    error, 
    progress, 
    retry, 
    cancel, 
    loadingMode,
    setLoadingMode 
  } = useAssetContext()

  // Show loading overlay during initial load
  if (loading && loadingMode === 'overlay' && progress) {
    return (
      <LoadingOverlay
        progress={progress}
        error={error}
        onRetry={retry}
        title="TFT Advisor"
        subtitle="Preparing your team composition guide"
      />
    )
  }

  // Show error state if loading failed and not in overlay mode
  if (error && !loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <AssetLoadingBar
            progress={progress || {
              downloaded: 0,
              total: 0,
              percentage: 0,
              stage: 'downloading',
              message: error?.message || 'Failed to load assets'
            }}
            error={error}
            onRetry={retry}
            minimizable={false}
          />
        </div>
      </div>
    )
  }

  // Show main app content when assets are loaded
  if (assets) {
    return (
      <div className="min-h-screen bg-gray-900 text-white">
        {/* Header */}
        <header className="bg-gray-800 border-b border-gray-700 p-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <h1 className="text-2xl font-bold text-tft-gold">TFT Advisor</h1>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setLoadingMode('minimal')}
                className="px-3 py-1 text-sm bg-gray-700 hover:bg-gray-600 rounded transition-colors"
              >
                Check for Updates
              </button>
              <div className="text-sm text-gray-400">
                Assets: {assets.version}
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="max-w-full mx-auto p-6">
          <div className="grid grid-cols-4 gap-6 h-[calc(100vh-120px)]">
            {/* Board State Input - Takes up 3 columns */}
            <div className="col-span-3">
              <BoardStateInput 
                data={assets}
                getItemImagePath={async (itemId: string) => {
                  // Use API service for HTTP-based image serving
                  try {
                    const { apiService } = await import('./services/apiService');
                    return await apiService.getImagePath('items', itemId);
                  } catch (error) {
                    console.warn('Failed to get item image path:', error);
                    return null;
                  }
                }}
                getChampionImagePath={async (championId: string) => {
                  // Use API service for HTTP-based image serving
                  try {
                    const { apiService } = await import('./services/apiService');
                    return await apiService.getImagePath('champions', championId);
                  } catch (error) {
                    console.warn('Failed to get champion image path:', error);
                    return null;
                  }
                }}
                getAugmentImagePath={async (augmentId: string) => {
                  // Use API service for HTTP-based image serving
                  try {
                    const { apiService } = await import('./services/apiService');
                    return await apiService.getImagePath('augments', augmentId);
                  } catch (error) {
                    console.warn('Failed to get augment image path:', error);
                    return null;
                  }
                }}
              />
            </div>

            {/* Recommendations Panel - Takes up 1 column */}
            <div className="col-span-1 space-y-6">
              <div className="bg-gray-800 rounded-lg p-6 h-full">
                <h2 className="text-xl font-semibold mb-4 text-white">Recommended Compositions</h2>
                {error ? (
                  <div className="text-red-400 text-sm">
                    <p className="font-semibold mb-2">❌ Unable to load TFT data</p>
                    <p className="mb-2">{error.message}</p>
                    <button 
                      onClick={retry}
                      className="px-3 py-1 bg-red-600 hover:bg-red-500 rounded text-white transition-colors"
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-gray-400 text-sm">
                      Select items, champions, and augments to see personalized composition recommendations.
                    </p>
                    
                    {/* Placeholder for recommendation components */}
                    <div className="space-y-3">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="bg-gray-700 rounded-lg p-3 opacity-50">
                          <div className="flex items-center gap-2 mb-2">
                            <div className="w-4 h-4 bg-tft-gold rounded"></div>
                            <span className="text-sm font-medium text-gray-300">Composition {i}</span>
                          </div>
                          <div className="text-xs text-gray-500">
                            Score: --/100 | Missing: -- items
                          </div>
                        </div>
                      ))}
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
            className="fixed bottom-4 right-4 z-50"
          />
        )}
      </div>
    )
  }

  // Fallback loading state
  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center">
      <div className="text-center">
        <div className="w-16 h-16 border-4 border-tft-gold border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <h2 className="text-xl font-semibold text-white mb-2">Loading TFT Advisor</h2>
        <p className="text-gray-400">Initializing application...</p>
      </div>
    </div>
  )
}

function App() {
  return (
      <AppContent />
  )
}

export default App
