import React from 'react';

interface ErrorMessageProps {
	message: string;
	className?: string;
	onRetry?: () => void;
}

export const ErrorMessage: React.FC<ErrorMessageProps> = ({ message, className = '', onRetry }) => {
	return (
		<div className={`bg-red-900/20 border border-red-500/30 rounded-lg p-4 ${className}`}>
			<div className='flex items-start gap-3'>
				<div className='text-red-400 text-xl'>⚠️</div>
				<div className='flex-1'>
					<h4 className='text-red-400 font-medium mb-1'>Error</h4>
					<p className='text-red-200 text-sm'>{message}</p>
					{onRetry && (
						<button
							onClick={onRetry}
							className='mt-2 px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-sm rounded transition-colors'
						>
							Try Again
						</button>
					)}
				</div>
			</div>
		</div>
	);
};
