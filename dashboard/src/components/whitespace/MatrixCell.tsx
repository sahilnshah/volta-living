'use client';

import type { PriceTier, StyleTag } from '@/lib/types';

interface MatrixCellProps {
  count: number;
  score: 'opportunity' | 'thin' | 'crowded';
  styleTag: StyleTag;
  priceTier: PriceTier;
  onClick: (styleTag: StyleTag, priceTier: PriceTier) => void;
}

const SCORE_COLORS: Record<string, string> = {
  opportunity: 'bg-red-100 hover:bg-red-200 border-red-200 text-red-700',
  thin: 'bg-amber-100 hover:bg-amber-200 border-amber-200 text-amber-700',
  crowded: 'bg-green-100 hover:bg-green-200 border-green-200 text-green-700',
};

export function MatrixCell({ count, score, styleTag, priceTier, onClick }: MatrixCellProps) {
  return (
    <button
      onClick={() => onClick(styleTag, priceTier)}
      className={`
        w-full aspect-square flex items-center justify-center rounded-xl
        border transition-all duration-150 cursor-pointer
        ${SCORE_COLORS[score] || SCORE_COLORS.thin}
      `}
      title={`${styleTag} x ${priceTier}: ${count} products (${score})`}
    >
      <span className="text-2xl font-bold drop-shadow-sm">{count}</span>
    </button>
  );
}
