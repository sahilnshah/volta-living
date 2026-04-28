'use client';

interface LoadingSpinnerProps {
  message?: string;
}

export function LoadingSpinner({ message = 'Loading...' }: LoadingSpinnerProps) {
  return (
    <div className="flex flex-col items-center justify-center py-24">
      <div
        className="w-7 h-7 rounded-full animate-spin"
        style={{
          border: '2px solid var(--border-faint)',
          borderTopColor: 'var(--text-ink)',
        }}
      />
      <p className="mt-4 text-[13px]" style={{ color: 'var(--text-tertiary)' }}>{message}</p>
    </div>
  );
}
