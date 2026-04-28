'use client';

import { ArrowUp, ArrowDown, Minus } from 'lucide-react';

interface RankDeltaBadgeProps {
  delta: number | null;
  rank7dAgo: number | null;
}

export function RankDeltaBadge({ delta, rank7dAgo }: RankDeltaBadgeProps) {
  if (rank7dAgo === null && delta === null) {
    return (
      <span
        className="stat-badge"
        style={{ background: '#faf5ff', color: '#7c3aed', fontSize: '10px', fontWeight: 600 }}
      >
        NEW
      </span>
    );
  }

  if (delta === null || delta === 0) {
    return (
      <span className="inline-flex items-center gap-0.5" style={{ color: 'var(--text-tertiary)' }}>
        <Minus size={12} />
      </span>
    );
  }

  if (delta > 0) {
    return (
      <span className="inline-flex items-center gap-0.5" style={{ color: 'var(--success)' }}>
        <ArrowUp size={12} strokeWidth={2.5} />
        <span className="text-[11px] font-semibold">{delta}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-0.5" style={{ color: 'var(--danger)' }}>
      <ArrowDown size={12} strokeWidth={2.5} />
      <span className="text-[11px] font-semibold">{delta}</span>
    </span>
  );
}
