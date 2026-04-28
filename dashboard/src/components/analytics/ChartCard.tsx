'use client';

import type { ReactNode } from 'react';
import { getCardStyle } from './chart-utils';

interface ChartCardProps {
  readonly title: string;
  readonly subtitle: string;
  readonly isDark: boolean;
  readonly children: ReactNode;
}

export function ChartCard({ title, subtitle, isDark, children }: ChartCardProps) {
  return (
    <div style={getCardStyle(isDark)}>
      <h3
        className="text-[13px] font-semibold"
        style={{ color: 'var(--text-ink)' }}
      >
        {title}
      </h3>
      <p
        className="text-[11px] mb-3"
        style={{ color: 'var(--text-tertiary)' }}
      >
        {subtitle}
      </p>
      {children}
    </div>
  );
}
