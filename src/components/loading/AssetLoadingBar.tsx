import { useState } from 'react';
import type { DownloadProgress } from '../../types/tft';

interface AssetLoadingBarProps {
  progress: DownloadProgress;
  error?: Error | null;
  onRetry?: () => void;
  onCancel?: () => void;
  minimizable?: boolean;
  className?: string;
}

const stages: DownloadProgress['stage'][] = ['connecting', 'downloading', 'extracting', 'processing', 'complete'];

const stageLabels = {
  connecting: 'Connecting to Riot Servers',
  downloading: 'Downloading Game Assets',
  extracting: 'Extracting Asset Files',
  processing: 'Processing & Organizing',
  complete: 'Complete'
};

export function AssetLoadingBar({
  progress,
  error,
  onRetry,
  onCancel,
  minimizable = true,
  className = ''
}: AssetLoadingBarProps) {
  const [isMinimized, setIsMinimized] = useState(false);
  const [showStats, setShowStats] = useState(false);

  const hasError = !!error;
  const isComplete = progress.stage === 'complete' && !hasError;

  const containerStyle: React.CSSProperties = {
    position: minimizable && isMinimized && !hasError ? 'fixed' : 'relative',
    bottom: minimizable && isMinimized && !hasError ? '16px' : 'auto',
    right: minimizable && isMinimized && !hasError ? '16px' : 'auto',
    zIndex: minimizable && isMinimized && !hasError ? 50 : 'auto',
    backgroundColor: 'rgba(17, 24, 39, 0.95)',
    backdropFilter: 'blur(8px)',
    border: '1px solid rgba(75, 85, 99, 0.5)',
    borderRadius: '8px',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
    transition: 'all 0.3s ease',
    minWidth: minimizable && isMinimized && !hasError ? '280px' : 'auto',
    maxWidth: '600px'
  };

  const progressBarStyle: React.CSSProperties = {
    width: '100%',
    height: '8px',
    backgroundColor: 'rgba(55, 65, 81, 1)',
    borderRadius: '4px',
    overflow: 'hidden',
    position: 'relative'
  };

  const progressFillStyle: React.CSSProperties = {
    height: '100%',
    background: 'linear-gradient(to right, #eab308, #facc15)',
    borderRadius: '4px',
    transition: 'width 0.3s ease',
    width: `${Math.min(100, progress.percentage)}%`,
    position: 'relative',
    overflow: 'hidden'
  };

  const shimmerStyle: React.CSSProperties = {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.2), transparent)',
    animation: 'shimmer 2s infinite',
    transform: 'translateX(-100%)'
  };

  if (isMinimized && !hasError) {
    return (
      <div style={containerStyle} className={className}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px' }}>
          {/* Progress Circle */}
          <div style={{ position: 'relative', width: '32px', height: '32px' }}>
            <svg style={{ width: '32px', height: '32px', transform: 'rotate(-90deg)' }} viewBox="0 0 32 32">
              <circle
                cx="16"
                cy="16"
                r="14"
                fill="none"
                stroke="rgba(55, 65, 81, 1)"
                strokeWidth="2"
              />
              <circle
                cx="16"
                cy="16"
                r="14"
                fill="none"
                stroke="#facc15"
                strokeWidth="2"
                strokeDasharray={87.96}
                strokeDashoffset={87.96 - (87.96 * progress.percentage) / 100}
                style={{ transition: 'stroke-dashoffset 0.3s ease' }}
                strokeLinecap="round"
              />
            </svg>
            <div style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '10px',
              fontWeight: 500,
              color: 'white'
            }}>
              {Math.round(progress.percentage)}%
            </div>
          </div>

          {/* Status */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ 
              fontSize: '14px', 
              fontWeight: 500, 
              color: 'white', 
              margin: 0, 
              overflow: 'hidden', 
              textOverflow: 'ellipsis', 
              whiteSpace: 'nowrap' 
            }}>
              {progress.message}
            </p>
            <p style={{ 
              fontSize: '12px', 
              color: 'rgba(156, 163, 175, 1)', 
              margin: 0,
              textTransform: 'capitalize'
            }}>
              {stageLabels[progress.stage]}
            </p>
          </div>

          {/* Expand Button */}
          <button
            onClick={() => setIsMinimized(false)}
            style={{
              padding: '4px',
              color: 'rgba(156, 163, 175, 1)',
              backgroundColor: 'transparent',
              border: 'none',
              cursor: 'pointer',
              borderRadius: '4px',
              transition: 'color 0.2s ease'
            }}
            onMouseEnter={(e) => e.currentTarget.style.color = 'white'}
            onMouseLeave={(e) => e.currentTarget.style.color = 'rgba(156, 163, 175, 1)'}
            aria-label="Expand loading details"
          >
            ↑
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyle} className={className}>
      {/* Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px',
        borderBottom: '1px solid rgba(75, 85, 99, 1)'
      }}>
        <div>
          <h2 style={{
            fontSize: '18px',
            fontWeight: 600,
            color: 'white',
            margin: '0 0 4px 0'
          }}>
            {hasError ? 'Asset Download Failed' : isComplete ? 'Assets Ready!' : 'Downloading TFT Assets'}
          </h2>
          <p style={{
            fontSize: '14px',
            color: 'rgba(156, 163, 175, 1)',
            margin: 0
          }}>
            {hasError 
              ? 'Failed to download game assets from Riot servers'
              : isComplete 
                ? 'All assets have been successfully downloaded and processed'
                : 'Fetching the latest game data and images'
            }
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {/* Stats Toggle */}
          {!hasError && !isComplete && (
            <button
              onClick={() => setShowStats(!showStats)}
              style={{
                padding: '8px',
                color: 'rgba(156, 163, 175, 1)',
                backgroundColor: 'transparent',
                border: 'none',
                cursor: 'pointer',
                borderRadius: '6px',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = 'white';
                e.currentTarget.style.backgroundColor = 'rgba(31, 41, 55, 1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'rgba(156, 163, 175, 1)';
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
              aria-label={showStats ? 'Hide statistics' : 'Show statistics'}
            >
              {showStats ? '↑' : '↓'}
            </button>
          )}

          {/* Minimize Button */}
          {minimizable && !hasError && (
            <button
              onClick={() => setIsMinimized(true)}
              style={{
                padding: '8px',
                color: 'rgba(156, 163, 175, 1)',
                backgroundColor: 'transparent',
                border: 'none',
                cursor: 'pointer',
                borderRadius: '6px',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = 'white';
                e.currentTarget.style.backgroundColor = 'rgba(31, 41, 55, 1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'rgba(156, 163, 175, 1)';
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
              aria-label="Minimize"
            >
              ↓
            </button>
          )}

          {/* Cancel Button */}
          {onCancel && !isComplete && (
            <button
              onClick={onCancel}
              style={{
                padding: '8px',
                color: 'rgba(156, 163, 175, 1)',
                backgroundColor: 'transparent',
                border: 'none',
                cursor: 'pointer',
                borderRadius: '6px',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = 'rgba(248, 113, 113, 1)';
                e.currentTarget.style.backgroundColor = 'rgba(31, 41, 55, 1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'rgba(156, 163, 175, 1)';
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
              aria-label="Cancel download"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Error State */}
      {hasError && (
        <div style={{
          padding: '16px',
          backgroundColor: 'rgba(239, 68, 68, 0.1)',
          borderBottom: '1px solid rgba(239, 68, 68, 0.2)'
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
            <div style={{
              color: 'rgba(248, 113, 113, 1)',
              marginTop: '2px',
              flexShrink: 0,
              fontSize: '18px'
            }}>
              ⚠️
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h3 style={{
                fontSize: '14px',
                fontWeight: 500,
                color: 'rgba(248, 113, 113, 1)',
                margin: '0 0 4px 0'
              }}>
                Download Error
              </h3>
              <p style={{
                fontSize: '14px',
                color: 'rgba(252, 165, 165, 1)',
                margin: '0 0 12px 0'
              }}>
                {error?.message || 'An unexpected error occurred while downloading assets.'}
              </p>
              <div style={{ display: 'flex', gap: '8px' }}>
                {onRetry && (
                  <button
                    onClick={onRetry}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '6px 12px',
                      backgroundColor: 'rgba(220, 38, 38, 1)',
                      color: 'white',
                      fontSize: '14px',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      transition: 'background-color 0.2s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(185, 28, 28, 1)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(220, 38, 38, 1)'}
                  >
                    🔄 Retry Download
                  </button>
                )}
                <button
                  onClick={() => window.location.reload()}
                  style={{
                    padding: '6px 12px',
                    border: '1px solid rgba(239, 68, 68, 0.5)',
                    color: 'rgba(248, 113, 113, 1)',
                    backgroundColor: 'transparent',
                    fontSize: '14px',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    transition: 'background-color 0.2s ease'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                >
                  Reload App
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Progress */}
      {!hasError && (
        <div style={{ padding: '16px' }}>
          {/* Overall Progress Bar */}
          <div style={{ marginBottom: '24px' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '8px'
            }}>
              <span style={{
                fontSize: '14px',
                fontWeight: 500,
                color: 'white'
              }}>
                Overall Progress
              </span>
              <span style={{
                fontSize: '14px',
                color: 'rgba(156, 163, 175, 1)'
              }}>
                {Math.round(progress.percentage)}%
              </span>
            </div>
            <div style={progressBarStyle}>
              <div style={progressFillStyle}>
                <div style={shimmerStyle} />
              </div>
            </div>
          </div>

          {/* Stage Indicators */}
          <div style={{ marginBottom: '16px' }}>
            {stages.filter(stage => stage !== 'complete').map((stage) => {
              const isCurrentStage = progress.stage === stage;
              const isCompleted = getStageOrder(progress.stage) > getStageOrder(stage);

              return (
                <div
                  key={stage}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px',
                    borderRadius: '6px',
                    marginBottom: '8px',
                    backgroundColor: isCurrentStage ? 'rgba(59, 130, 246, 0.1)' : 
                                   isCompleted ? 'rgba(34, 197, 94, 0.1)' : 
                                   'rgba(107, 114, 128, 0.1)',
                    border: `1px solid ${isCurrentStage ? 'rgba(59, 130, 246, 0.2)' : 
                                        isCompleted ? 'rgba(34, 197, 94, 0.2)' : 
                                        'rgba(107, 114, 128, 0.2)'}`,
                    transition: 'all 0.3s ease'
                  }}
                >
                  <div style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    backgroundColor: isCurrentStage ? 'rgba(59, 130, 246, 0.2)' : 
                                    isCompleted ? 'rgba(34, 197, 94, 0.2)' : 
                                    'rgba(107, 114, 128, 0.2)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '12px',
                    color: isCurrentStage ? '#60a5fa' : 
                           isCompleted ? '#4ade80' : 
                           '#9ca3af'
                  }}>
                    {isCompleted ? '✓' : isCurrentStage ? '⏳' : '⭕'}
                  </div>
                  <div style={{ flex: 1 }}>
                    <h4 style={{
                      fontSize: '14px',
                      fontWeight: 500,
                      margin: '0 0 2px 0',
                      color: isCurrentStage ? '#60a5fa' : 
                             isCompleted ? '#4ade80' : 
                             '#9ca3af'
                    }}>
                      {stageLabels[stage]}
                    </h4>
                    <p style={{
                      fontSize: '12px',
                      margin: 0,
                      color: isCurrentStage ? 'rgba(209, 213, 219, 1)' : 
                             isCompleted ? 'rgba(156, 163, 175, 1)' : 
                             'rgba(107, 114, 128, 1)'
                    }}>
                      {isCurrentStage ? 'In progress...' : 
                       isCompleted ? 'Completed' : 
                       'Pending'}
                    </p>
                  </div>
                  {isCurrentStage && (
                    <div style={{
                      width: '16px',
                      height: '16px',
                      border: '2px solid #60a5fa',
                      borderTop: '2px solid transparent',
                      borderRadius: '50%',
                      animation: 'spin 1s linear infinite'
                    }} />
                  )}
                </div>
              );
            })}
          </div>

          {/* Statistics */}
          {showStats && !isComplete && progress.speed && (
            <div style={{
              borderTop: '1px solid rgba(75, 85, 99, 1)',
              paddingTop: '16px'
            }}>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                gap: '12px'
              }}>
                <div style={{
                  padding: '12px',
                  backgroundColor: 'rgba(31, 41, 55, 0.5)',
                  borderRadius: '6px'
                }}>
                  <p style={{
                    fontSize: '10px',
                    color: 'rgba(156, 163, 175, 1)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    margin: '0 0 4px 0'
                  }}>
                    Speed
                  </p>
                  <p style={{
                    fontSize: '14px',
                    fontWeight: 500,
                    color: 'white',
                    margin: 0
                  }}>
                    {formatSpeed(progress.speed)}
                  </p>
                </div>
                {progress.eta && (
                  <div style={{
                    padding: '12px',
                    backgroundColor: 'rgba(31, 41, 55, 0.5)',
                    borderRadius: '6px'
                  }}>
                    <p style={{
                      fontSize: '10px',
                      color: 'rgba(156, 163, 175, 1)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      margin: '0 0 4px 0'
                    }}>
                      ETA
                    </p>
                    <p style={{
                      fontSize: '14px',
                      fontWeight: 500,
                      color: 'white',
                      margin: 0
                    }}>
                      {formatTime(progress.eta)}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Success State */}
      {isComplete && (
        <div style={{
          padding: '16px',
          backgroundColor: 'rgba(34, 197, 94, 0.1)',
          borderTop: '1px solid rgba(34, 197, 94, 0.2)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '32px',
              height: '32px',
              backgroundColor: 'rgba(34, 197, 94, 0.2)',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '16px'
            }}>
              ✅
            </div>
            <div>
              <h3 style={{
                fontSize: '14px',
                fontWeight: 500,
                color: 'rgba(74, 222, 128, 1)',
                margin: '0 0 4px 0'
              }}>
                Assets Successfully Downloaded
              </h3>
              <p style={{
                fontSize: '14px',
                color: 'rgba(134, 239, 172, 1)',
                margin: 0
              }}>
                TFT Advisor is ready to help you dominate the Rift!
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getStageOrder(stage: DownloadProgress['stage']): number {
  const order = {
    connecting: 1,
    downloading: 2,
    extracting: 3,
    processing: 4,
    complete: 5,
  };
  return order[stage] || 0;
}

function formatSpeed(bytesPerSecond: number): string {
  if (bytesPerSecond === 0) return '0 B/s';
  
  const k = 1024;
  const sizes = ['B/s', 'KB/s', 'MB/s', 'GB/s'];
  const i = Math.floor(Math.log(bytesPerSecond) / Math.log(k));
  
  return `${(bytesPerSecond / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

function formatTime(seconds: number): string {
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  }
  
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.round(seconds % 60);
  
  if (minutes < 60) {
    return `${minutes}m ${remainingSeconds}s`;
  }
  
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = Math.round(minutes % 60);
  
  return `${hours}h ${remainingMinutes}m`;
}