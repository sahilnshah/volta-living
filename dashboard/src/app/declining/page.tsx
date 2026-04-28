'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import useSWR from 'swr';
import { FilterBar } from '@/components/layout/FilterBar';
import { DecliningTable } from '@/components/declining/DecliningTable';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorDisplay } from '@/components/shared/ErrorBoundary';
import { EmptyState } from '@/components/shared/EmptyState';
import { InfoTip } from '@/components/shared/InfoTip';
import { ExportCSVButton } from '@/components/shared/ExportCSVButton';
import type { DecliningProduct } from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

function DecliningContent() {
  const searchParams = useSearchParams();

  const params = new URLSearchParams();
  const platform = searchParams.get('platform');
  const categoryL2 = searchParams.get('category_l2');
  const priceTier = searchParams.get('price_tier');
  if (platform) params.set('platform', platform);
  if (categoryL2) params.set('category_l2', categoryL2);
  if (priceTier) params.set('price_tier', priceTier);

  const apiUrl = `/api/declining?${params.toString()}`;
  const { data, error, isLoading, mutate } = useSWR<{ data: DecliningProduct[]; total: number }>(
    apiUrl,
    fetcher,
    { refreshInterval: 30000 }
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="heading-display text-[32px] flex items-center gap-2" style={{ fontFamily: "var(--font-display)" }}>
            Declining Products
            <InfoTip text="Products with worsening 30-day average rank AND declining review velocity. These are dying products — avoid sourcing into them. They're excluded from white space analysis." size={16} />
          </h1>
          <p className="text-sm text-[#6e6e73] mt-1">
            Products with worsening rank or declining review velocity
          </p>
        </div>
        {data?.data && (
          <ExportCSVButton
            data={data.data}
            filename="declining-products-export"
            columns={[
              { key: 'rank_current', label: 'Current Rank' },
              { key: 'rank_delta_7d', label: '7d Rank Change' },
              { key: 'name', label: 'Product' },
              { key: 'brand_name', label: 'Brand' },
              { key: 'platform_name', label: 'Platform' },
              { key: 'category_l2', label: 'Category' },
              { key: 'price_current', label: 'Price' },
              { key: 'price_tier', label: 'Price Tier' },
              { key: 'rank_30d_avg', label: '30d Avg Rank' },
              { key: 'review_velocity_30d', label: 'Review Velocity' },
            ]}
          />
        )}
      </div>

      <FilterBar />

      {isLoading && <LoadingSpinner message="Loading declining products..." />}
      {error && (
        <ErrorDisplay
          message="Failed to load declining product data."
          onRetry={() => mutate()}
        />
      )}
      {data && data.data.length === 0 && (
        <EmptyState
          message="No declining products found"
          description="No products match the declining criteria with current filters."
        />
      )}
      {data && data.data.length > 0 && (
        <>
          <div className="flex items-center gap-2 mb-4">
            <span className="text-xs text-[#6e6e73]">
              {data.total} product{data.total !== 1 ? 's' : ''} flagged
            </span>
          </div>
          <DecliningTable data={data.data} />
        </>
      )}
    </div>
  );
}

export default function DecliningPage() {
  return (
    <Suspense fallback={<LoadingSpinner message="Loading declining products..." />}>
      <DecliningContent />
    </Suspense>
  );
}
