import { useAssetContext } from './hooks/useAssetContext'
import { LoadingOverlay, AssetLoadingBar } from './components/loading'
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
        <main className="max-w-7xl mx-auto p-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Input Panel */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-gray-800 rounded-lg p-6">
                <h2 className="text-xl font-semibold mb-4">Current Board State</h2>
                <p className="text-gray-400">
                  Input your current items, units, and augments to get personalized composition recommendations.
                </p>
                {/* TODO: Add input components */}
              </div>
            </div>

            {/* Recommendations Panel */}
            <div className="space-y-6">
              <div className="bg-gray-800 rounded-lg p-6">
                <h2 className="text-xl font-semibold mb-4">Recommended Compositions</h2>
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
                  <p className="text-gray-400">
                    Recommendations will appear here based on your board state.
                  </p>
                )}
                {/* TODO: Add recommendation components */}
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
