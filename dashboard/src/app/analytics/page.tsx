'use client';

import { Suspense, useMemo } from 'react';
import useSWR from 'swr';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorDisplay } from '@/components/shared/ErrorBoundary';
import { EmptyState } from '@/components/shared/EmptyState';
import { useTheme } from '@/components/ThemeProvider';
import { PriceRatingScatter } from '@/components/analytics/PriceRatingScatter';
import { AvgPriceByCategoryChart } from '@/components/analytics/AvgPriceByCategoryChart';
import { ImagesVsReviewsScatter } from '@/components/analytics/ImagesVsReviewsScatter';
import { PriceTierStackedChart } from '@/components/analytics/PriceTierStackedChart';
import { CategoryCompetitivenessChart } from '@/components/analytics/CategoryCompetitivenessChart';
import type { PivotResponse, PivotRow } from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

function AnalyticsContent() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const { data, error, isLoading, mutate } = useSWR<PivotResponse>(
    '/api/pivot',
    fetcher,
    { refreshInterval: 60000 }
  );

  const rows: readonly PivotRow[] = useMemo(() => data?.data ?? [], [data]);

  return (
    <div>
      <div className="mb-8">
        <h1
          className="heading-display text-[32px]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Analytics
        </h1>
        <p className="text-[13px] mt-1" style={{ color: 'var(--text-tertiary)' }}>
          Insights across all platforms and categories
        </p>
      </div>

      {isLoading && <LoadingSpinner message="Loading analytics..." />}
      {error && (
        <ErrorDisplay
          message="Failed to load analytics data."
          onRetry={() => mutate()}
        />
      )}
      {data && rows.length === 0 && (
        <EmptyState
          message="No data available"
          description="No product snapshots found for analytics."
        />
      )}
      {rows.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <PriceRatingScatter data={rows} isDark={isDark} />
          <AvgPriceByCategoryChart data={rows} isDark={isDark} />
          <ImagesVsReviewsScatter data={rows} isDark={isDark} />
          <PriceTierStackedChart data={rows} isDark={isDark} />
          <div className="lg:col-span-2">
            <CategoryCompetitivenessChart data={rows} isDark={isDark} />
          </div>
        </div>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<LoadingSpinner message="Loading analytics..." />}>
      <AnalyticsContent />
    </Suspense>
  );
}
