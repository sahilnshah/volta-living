'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createColumnHelper } from '@tanstack/react-table';
import { Star } from 'lucide-react';
import { DataTable } from '@/components/shared/DataTable';
import { RankDeltaBadge } from './RankDeltaBadge';
import { InfoTip } from '@/components/shared/InfoTip';
import type { RankDelta, PriceTier } from '@/lib/types';

const columnHelper = createColumnHelper<RankDelta>();

const TIER_COLORS: Record<string, string> = {
  LOW: '#16a34a',
  MID: '#2563eb',
  HIGH: '#d97706',
  PREMIUM: '#dc2626',
};

interface LeaderboardTableProps {
  data: RankDelta[];
}

export function LeaderboardTable({ data }: LeaderboardTableProps) {
  const router = useRouter();

  const columns = useMemo(
    () => [
      columnHelper.accessor('rank_current', {
        header: '#',
        cell: (info) => (
          <span className="font-mono text-xs" style={{ color: 'var(--text-tertiary)' }}>
            {info.getValue() ?? '—'}
          </span>
        ),
      }),
      columnHelper.display({
        id: 'delta',
        header: () => <span className="flex items-center gap-1">Δ <InfoTip text="Rank change vs 7 days ago. Positive (green) = rising in best-seller rankings. Negative (red) = dropping." size={11} /></span>,
        cell: (info) => (
          <RankDeltaBadge
            delta={info.row.original.rank_delta_7d}
            rank7dAgo={info.row.original.rank_7d_ago}
          />
        ),
      }),
      columnHelper.accessor('name', {
        header: 'Product',
        cell: (info) => (
          <div className="flex items-center gap-3">
            {info.row.original.image_url_primary ? (
              <img
                src={info.row.original.image_url_primary}
                alt=""
                className="w-9 h-9 rounded-lg object-cover flex-shrink-0"
                style={{ border: '1px solid var(--border-faint)' }}
              />
            ) : (
              <div
                className="w-9 h-9 rounded-lg flex-shrink-0"
                style={{ background: 'var(--bg-warm)', border: '1px solid var(--border-faint)' }}
              />
            )}
            <div className="min-w-0">
              <p className="text-[13px] font-medium truncate max-w-[220px]" style={{ color: 'var(--text-ink)' }}>
                {info.getValue()}
              </p>
              <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-tertiary)' }}>
                {info.row.original.platform_name}
              </p>
            </div>
          </div>
        ),
      }),
      columnHelper.display({
        id: 'price',
        header: 'Price',
        cell: (info) => {
          const price = info.row.original.price_current;
          const tier = info.row.original.price_tier as PriceTier;
          const color = TIER_COLORS[tier] || 'var(--text-secondary)';
          return (
            <span className="text-xs font-mono font-medium" style={{ color }}>
              {price !== null ? `£${Math.round(price)}` : '—'}
            </span>
          );
        },
      }),
      columnHelper.accessor('review_rating', {
        header: 'Rating',
        cell: (info) => {
          const rating = info.getValue();
          if (rating === null) return <span className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>—</span>;
          return (
            <div className="flex items-center gap-1">
              <Star size={11} className="fill-amber-400 text-amber-400" />
              <span className="text-xs" style={{ color: 'var(--text-ink)' }}>{rating.toFixed(1)}</span>
            </div>
          );
        },
      }),
      columnHelper.accessor('review_count', {
        header: 'Reviews',
        cell: (info) => (
          <span className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
            {info.getValue()?.toLocaleString() ?? '—'}
          </span>
        ),
      }),
      columnHelper.accessor('review_velocity_30d', {
        header: () => <span className="flex items-center gap-1">Vel. <InfoTip text="Review velocity — new reviews gained in last 30 days. A proxy for sales momentum: more sales → more reviews." size={11} /></span>,
        cell: (info) => {
          const val = info.getValue();
          if (val === null || val === undefined) return <span className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>—</span>;
          const color = val > 0 ? 'var(--success)' : val < 0 ? 'var(--danger)' : 'var(--text-tertiary)';
          return (
            <span className="text-xs font-mono" style={{ color }}>
              {val > 0 ? '+' : ''}{val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val.toFixed(0)}
            </span>
          );
        },
      }),
      columnHelper.accessor('image_count', {
        header: () => <span className="flex items-center gap-1">Img <InfoTip text="Number of product images on the listing. More images generally correlate with higher conversion rates." size={11} /></span>,
        cell: (info) => (
          <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{info.getValue() ?? '—'}</span>
        ),
      }),
      columnHelper.accessor('delivery_badge', {
        header: 'Delivery',
        cell: (info) => {
          const badge = info.getValue();
          const days = info.row.original.delivery_days_min;
          const text = badge ?? (days !== null ? `${days}d` : '—');
          if (text === '—') return <span className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>—</span>;
          return (
            <span
              className="stat-badge"
              style={{
                background: text.includes('Ready') ? '#f0fdf4' : text.includes('Pre') ? '#fffbeb' : 'var(--bg-warm)',
                color: text.includes('Ready') ? '#15803d' : text.includes('Pre') ? '#b45309' : 'var(--text-secondary)',
                fontSize: '10px',
              }}
            >
              {text}
            </span>
          );
        },
      }),
    ],
    []
  );

  return (
    <DataTable
      data={data}
      columns={columns}
      onRowClick={(row) => router.push(`/product/${row.product_id_fk}`)}
    />
  );
}
