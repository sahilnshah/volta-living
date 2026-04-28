'use client';

interface EmptyStateProps {
  message?: string;
  description?: string;
}

export function EmptyState({
  message = 'No data found',
  description = 'Try adjusting your filters or check back later.',
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-24">
      <div
        className="w-12 h-12 rounded-2xl mb-4 flex items-center justify-center text-[20px]"
        style={{ background: 'var(--bg-warm)', color: 'var(--text-tertiary)' }}
      >
        ∅
      </div>
      <p className="text-[14px] font-medium" style={{ color: 'var(--text-secondary)' }}>{message}</p>
      <p className="text-[12px] mt-1" style={{ color: 'var(--text-tertiary)' }}>{description}</p>
    </div>
  );
}
