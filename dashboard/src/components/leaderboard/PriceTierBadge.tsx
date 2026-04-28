'use client';

import type { PriceTier } from '@/lib/types';

interface PriceTierBadgeProps {
  price: number | null;
  tier: PriceTier | null;
}

const TIER_COLORS: Record<PriceTier, string> = {
  LOW: 'bg-green-50 text-green-700 border-green-200',
  MID: 'bg-blue-50 text-blue-700 border-blue-200',
  HIGH: 'bg-orange-50 text-orange-700 border-orange-200',
  PREMIUM: 'bg-red-50 text-red-700 border-red-200',
};

export function PriceTierBadge({ price, tier }: PriceTierBadgeProps) {
  if (price === null && tier === null) {
    return <span className="text-[#86868b] text-xs">N/A</span>;
  }

  const formattedPrice = price !== null ? `\u00a3${price.toFixed(0)}` : '';
  const tierLabel = tier ?? '';
  const colorClasses = tier ? TIER_COLORS[tier] : 'bg-[#f5f5f7] text-[#6e6e73]';

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full border ${colorClasses}`}
    >
      {formattedPrice && <span>{formattedPrice}</span>}
      {tierLabel && <span className="opacity-70">{tierLabel}</span>}
    </span>
  );
}
