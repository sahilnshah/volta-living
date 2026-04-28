'use client';

import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useCallback, Suspense } from 'react';
import useSWR from 'swr';
import { FilterBar } from '@/components/layout/FilterBar';
import { LeaderboardTable } from '@/components/leaderboard/LeaderboardTable';

import { ExportCSVButton } from '@/components/shared/ExportCSVButton';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorDisplay } from '@/components/shared/ErrorBoundary';
import { EmptyState } from '@/components/shared/EmptyState';
import type { LeaderboardResponse, SortField } from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const LIMIT_OPTIONS = [10, 20, 30] as const;
const SORT_OPTIONS: { value: SortField; label: string }[] = [
  { value: 'rank_velocity', label: 'Velocity' },
  { value: 'rank', label: 'Rank' },
  { value: 'reviews', label: 'Reviews' },
  { value: 'price', label: 'Price' },
];

function LeaderboardContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const sort = (searchParams.get('sort') as SortField) || 'rank_velocity';

  const apiUrl = `/api/leaderboard?${searchParams.toString()}`;
  const { data, error, isLoading, mutate } = useSWR<LeaderboardResponse>(
    apiUrl,
    fetcher,
    { refreshInterval: 30000 }
  );

  const updateParam = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set(key, value);
      router.push(`${pathname}?${params.toString()}`);
    },
    [router, pathname, searchParams]
  );

  return (
    <div>
      <div className="flex items-end justify-between mb-8">
        <div>
          <h1 className="heading-display text-[32px]" style={{ fontFamily: 'var(--font-display)' }}>
            Leaderboard
          </h1>
          <p className="text-[13px] mt-1" style={{ color: 'var(--text-tertiary)' }}>
            Top performing products across all platforms
          </p>
        </div>
        {data?.data && (
          <ExportCSVButton
            data={data.data}
            filename="leaderboard-export"
            columns={[
              { key: 'rank_current', label: 'Rank' },
              { key: 'rank_delta_7d', label: 'Delta 7d' },
              { key: 'name', label: 'Product Name' },
              { key: 'brand_name', label: 'Brand' },
              { key: 'platform_name', label: 'Platform' },
              { key: 'price_current', label: 'Price' },
              { key: 'price_tier', label: 'Price Tier' },
              { key: 'review_rating', label: 'Rating' },
              { key: 'review_count', label: 'Reviews' },
              { key: 'review_velocity_30d', label: 'Review Velocity' },
              { key: 'delivery_badge', label: 'Delivery' },
              { key: 'image_count', label: 'Images' },
              { key: 'sponsored_flag', label: 'Sponsored' },
            ]}
          />
        )}
      </div>

      <FilterBar />

      <div className="flex items-center gap-5 mb-5">
        <div className="flex items-center gap-1 p-1 rounded-full" style={{ background: 'var(--bg-warm)' }}>
          {LIMIT_OPTIONS.map((n) => (
            <button
              key={n}
              onClick={() => updateParam('limit', String(n))}
              className="pill pill-sm"
              style={{
                background: limit === n ? 'var(--bg-white)' : 'transparent',
                color: limit === n ? 'var(--text-ink)' : 'var(--text-tertiary)',
                boxShadow: limit === n ? 'var(--shadow-sm)' : 'none',
                fontWeight: limit === n ? 600 : 400,
              }}
            >
              {n}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-full" style={{ background: 'var(--bg-warm)' }}>
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => updateParam('sort', opt.value)}
              className="pill pill-sm"
              style={{
                background: sort === opt.value ? 'var(--bg-white)' : 'transparent',
                color: sort === opt.value ? 'var(--text-ink)' : 'var(--text-tertiary)',
                boxShadow: sort === opt.value ? 'var(--shadow-sm)' : 'none',
                fontWeight: sort === opt.value ? 600 : 400,
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <LoadingSpinner message="Loading leaderboard..." />}
      {error && (
        <ErrorDisplay
          message="Failed to load leaderboard data."
          onRetry={() => mutate()}
        />
      )}
      {data && data.data.length === 0 && <EmptyState />}
      {data && data.data.length > 0 && (
        <LeaderboardTable data={data.data} />
      )}
    </div>
  );
}

export default function LeaderboardPage() {
  return (
    <Suspense fallback={<LoadingSpinner message="Loading leaderboard..." />}>
      <LeaderboardContent />
    </Suspense>
  );
}
