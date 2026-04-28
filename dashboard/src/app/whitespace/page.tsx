'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import useSWR from 'swr';
import { FilterBar } from '@/components/layout/FilterBar';
import { WhiteSpaceMatrix } from '@/components/whitespace/WhiteSpaceMatrix';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { InfoTip } from '@/components/shared/InfoTip';
import { ErrorDisplay } from '@/components/shared/ErrorBoundary';
import { EmptyState } from '@/components/shared/EmptyState';
import type { WhiteSpaceResponse } from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

function WhiteSpaceContent() {
  const searchParams = useSearchParams();
  const platform = searchParams.get('platform') || '';
  const categoryL2 = searchParams.get('category_l2') || '';

  const params = new URLSearchParams();
  if (platform) params.set('platform', platform);
  if (categoryL2) params.set('category_l2', categoryL2);

  const apiUrl = `/api/whitespace?${params.toString()}`;
  const { data, error, isLoading, mutate } = useSWR<WhiteSpaceResponse>(
    apiUrl,
    fetcher,
    { refreshInterval: 30000 }
  );

  return (
    <div>
      <div className="mb-6">
        <h1 className="heading-display text-[32px] flex items-center gap-2" style={{ fontFamily: "var(--font-display)" }}>
          White Space Analysis
          <InfoTip text="Maps every style × price combination. Red cells (0-2 products) = sourcing opportunity with little competition. Amber (3-5) = thin. Green (6+) = crowded market." size={16} />
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-tertiary)' }}>
          Identify gaps in the market by style and price tier
        </p>
      </div>

      <FilterBar />

      {isLoading && <LoadingSpinner message="Loading white space matrix..." />}
      {error && (
        <ErrorDisplay
          message="Failed to load white space data."
          onRetry={() => mutate()}
        />
      )}
      {data && data.data.length === 0 && (
        <EmptyState
          message="No white space data available"
          description="Ensure scrape runs have completed and materialized views are refreshed."
        />
      )}
      {data && data.data.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#d2d2d7] p-6">
          <WhiteSpaceMatrix
            data={data.data}
            platform={platform}
            categoryL2={categoryL2}
          />
        </div>
      )}
    </div>
  );
}

export default function WhiteSpacePage() {
  return (
    <Suspense fallback={<LoadingSpinner message="Loading white space..." />}>
      <WhiteSpaceContent />
    </Suspense>
  );
}
