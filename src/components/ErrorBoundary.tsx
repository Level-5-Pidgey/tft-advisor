import React from 'react';

interface ErrorBoundaryState {
	hasError: boolean;
	error: Error | null;
	errorInfo: React.ErrorInfo | null;
}

interface ErrorBoundaryProps {
	children: React.ReactNode;
	fallback?: React.ComponentType<{ error: Error; errorInfo: React.ErrorInfo }>;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
	constructor(props: ErrorBoundaryProps) {
		super(props);
		this.state = { hasError: false, error: null, errorInfo: null };
	}

	static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
		return { hasError: true, error };
	}

	componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
		console.error('🚨 React Error Boundary caught an error:', error);
		console.error('📍 Error Info:', errorInfo);
		console.error('📊 Component Stack:', errorInfo.componentStack);

		this.setState({
			error,
			errorInfo,
		});
	}

	render() {
		if (this.state.hasError) {
			if (this.props.fallback) {
				const FallbackComponent = this.props.fallback;
				return <FallbackComponent error={this.state.error!} errorInfo={this.state.errorInfo!} />;
			}

			return (
				<div className='min-h-screen bg-gray-900 text-white p-6'>
					<div className='max-w-4xl mx-auto'>
						<div className='bg-red-900/20 border border-red-500 rounded-lg p-6'>
							<h1 className='text-2xl font-bold text-red-400 mb-4'>🚨 Application Error</h1>

							<div className='mb-4'>
								<h2 className='text-lg font-semibold text-red-300 mb-2'>Error Details:</h2>
								<div className='bg-gray-800 p-4 rounded font-mono text-sm overflow-x-auto'>
									<div className='text-red-400'>
										{this.state.error?.name}: {this.state.error?.message}
									</div>
								</div>
							</div>

							{this.state.error?.stack && (
								<div className='mb-4'>
									<h2 className='text-lg font-semibold text-red-300 mb-2'>Stack Trace:</h2>
									<div className='bg-gray-800 p-4 rounded font-mono text-xs overflow-x-auto max-h-60 overflow-y-auto'>
										<pre className='text-gray-300 whitespace-pre-wrap'>
											{this.state.error.stack}
										</pre>
									</div>
								</div>
							)}

							{this.state.errorInfo?.componentStack && (
								<div className='mb-4'>
									<h2 className='text-lg font-semibold text-red-300 mb-2'>Component Stack:</h2>
									<div className='bg-gray-800 p-4 rounded font-mono text-xs overflow-x-auto max-h-60 overflow-y-auto'>
										<pre className='text-gray-300 whitespace-pre-wrap'>
											{this.state.errorInfo.componentStack}
										</pre>
									</div>
								</div>
							)}

							<button
								onClick={() => {
									this.setState({ hasError: false, error: null, errorInfo: null });
									window.location.reload();
								}}
								className='bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded transition-colors'
							>
								🔄 Reload Page
							</button>
						</div>
					</div>
				</div>
			);
		}

		return this.props.children;
	}
}

// Hook version for debugging
export function useErrorHandler() {
	return (error: Error, errorInfo?: unknown) => {
		console.error('🚨 useErrorHandler caught error:', error);
		console.error('📍 Error Info:', errorInfo);
	};
}
