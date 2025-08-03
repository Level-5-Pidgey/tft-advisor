import { AssetLoadingBar } from './AssetLoadingBar';
import type { DownloadProgress } from '../../types/tft';

interface LoadingOverlayProps {
  progress: DownloadProgress;
  error?: Error | null;
  onRetry?: () => void;
  title?: string;
  subtitle?: string;
  showLogo?: boolean;
}

export function LoadingOverlay({
  progress,
  error,
  onRetry,
  title = "TFT Advisor",
  subtitle = "Preparing your composition guide",
  showLogo = true
}: LoadingOverlayProps) {
  return (
    <div className="fixed inset-0 bg-gray-900 flex items-center justify-center z-50">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute inset-0 bg-gradient-to-br from-tft-gold/20 via-transparent to-blue-500/20" />
        <div className="absolute inset-0" style={{
          backgroundImage: `radial-gradient(circle at 25% 25%, rgba(200, 155, 60, 0.1) 0%, transparent 50%),
                           radial-gradient(circle at 75% 75%, rgba(59, 130, 246, 0.1) 0%, transparent 50%)`
        }} />
      </div>

      {/* Main Content */}
      <div className="relative w-full max-w-md mx-auto px-6">
        {/* Logo/Branding */}
        {showLogo && (
          <div className="text-center mb-8">
            <div className="w-20 h-20 mx-auto mb-4 bg-gradient-to-br from-tft-gold to-yellow-500 rounded-full flex items-center justify-center shadow-lg">
              <span className="text-2xl font-bold text-gray-900">TFT</span>
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">{title}</h1>
            <p className="text-gray-400 text-sm">{subtitle}</p>
          </div>
        )}

        {/* Loading Bar */}
        <AssetLoadingBar
          progress={progress}
          error={error}
          onRetry={onRetry}
          minimizable={false}
          className="shadow-2xl"
        />

        {/* Version Info */}
        <div className="text-center mt-6 text-xs text-gray-500">
          {progress.stage === 'complete' ? (
            <p>Ready to analyze team compositions</p>
          ) : (
            <p>First-time setup • This may take a few moments</p>
          )}
        </div>
      </div>

      {/* Corner decorations */}
      <div className="absolute top-0 left-0 w-32 h-32 opacity-20">
        <div className="w-full h-full bg-gradient-to-br from-tft-gold via-transparent to-transparent" style={{
          clipPath: 'polygon(0 0, 100% 0, 0 100%)'
        }} />
      </div>
      <div className="absolute bottom-0 right-0 w-32 h-32 opacity-20">
        <div className="w-full h-full bg-gradient-to-tl from-blue-500 via-transparent to-transparent" style={{
          clipPath: 'polygon(100% 100%, 0 100%, 100% 0)'
        }} />
      </div>
    </div>
  );
}