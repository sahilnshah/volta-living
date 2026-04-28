'use client';

import { useState, Suspense } from 'react';
import useSWR from 'swr';
import { OOSAlertTable } from '@/components/oos/OOSAlertTable';
import { OOSTimeline } from '@/components/oos/OOSTimeline';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorDisplay } from '@/components/shared/ErrorBoundary';
import { InfoTip } from '@/components/shared/InfoTip';
import { EmptyState } from '@/components/shared/EmptyState';
import { ExportCSVButton } from '@/components/shared/ExportCSVButton';
import type { OOSAlertResponse } from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const DAYS_OPTIONS = [3, 7, 14, 30] as const;

function OOSContent() {
  const [days, setDays] = useState<number>(7);
  const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');

  const { data, error, isLoading, mutate } = useSWR<OOSAlertResponse>(
    `/api/oos?days=${days}`,
    fetcher,
    { refreshInterval: 30000 }
  );

  const activeCount = data?.data.filter((e) => e.resolved_at === null).length ?? 0;
  const resolvedCount = data?.data.filter((e) => e.resolved_at !== null).length ?? 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="heading-display text-[32px] flex items-center gap-2" style={{ fontFamily: "var(--font-display)" }}>
            Out-of-Stock Alerts
            <InfoTip text="Products out of stock for 3+ consecutive scrapes. These represent entry windows — when a top seller goes OOS, their customers need alternatives. Act fast." size={16} />
          </h1>
          <p className="text-sm text-[#6e6e73] mt-1">
            Monitor products going out of stock across platforms
          </p>
        </div>
        {data?.data && (
          <ExportCSVButton
            data={data.data}
            filename="oos-alerts-export"
            columns={[
              { key: 'product_name', label: 'Product' },
              { key: 'brand_name', label: 'Brand' },
              { key: 'platform_name', label: 'Platform' },
              { key: 'category_l2', label: 'Category' },
              { key: 'detected_at', label: 'Detected' },
              { key: 'resolved_at', label: 'Resolved' },
              { key: 'duration_hours', label: 'Duration (hours)' },
              { key: 'price_current', label: 'Price' },
              { key: 'rank_current', label: 'Rank' },
            ]}
          />
        )}
      </div>

      <div className="flex items-center gap-4 mb-5">
        <div className="flex items-center gap-1">
          <span className="text-xs text-[#6e6e73] mr-2">Period</span>
          {DAYS_OPTIONS.map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors ${
                days === d
                  ? 'bg-[#0071e3] text-white'
                  : 'bg-white text-[#6e6e73] hover:text-[#1d1d1f] border border-[#d2d2d7] hover:bg-[#f5f5f7]'
              }`}
            >
              {d}d
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 ml-4">
          <span className="text-xs text-[#6e6e73] mr-2">View</span>
          <button
            onClick={() => setViewMode('table')}
            className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors ${
              viewMode === 'table'
                ? 'bg-[#0071e3] text-white'
                : 'bg-white text-[#6e6e73] hover:text-[#1d1d1f] border border-[#d2d2d7] hover:bg-[#f5f5f7]'
            }`}
          >
            Table
          </button>
          <button
            onClick={() => setViewMode('timeline')}
            className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors ${
              viewMode === 'timeline'
                ? 'bg-[#0071e3] text-white'
                : 'bg-white text-[#6e6e73] hover:text-[#1d1d1f] border border-[#d2d2d7] hover:bg-[#f5f5f7]'
            }`}
          >
            Timeline
          </button>
        </div>

        {data && (
          <div className="flex items-center gap-4 ml-auto">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-[#ff3b30]" />
              <span className="text-xs text-[#6e6e73]">{activeCount} Active</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-[#34c759]" />
              <span className="text-xs text-[#6e6e73]">{resolvedCount} Resolved</span>
            </div>
          </div>
        )}
      </div>

      {isLoading && <LoadingSpinner message="Loading OOS alerts..." />}
      {error && (
        <ErrorDisplay
          message="Failed to load OOS alert data."
          onRetry={() => mutate()}
        />
      )}
      {data && data.data.length === 0 && (
        <EmptyState
          message="No out-of-stock events"
          description={`No OOS events detected in the last ${days} days.`}
        />
      )}
      {data && data.data.length > 0 && (
        <>
          {viewMode === 'table' && <OOSAlertTable data={data.data} />}
          {viewMode === 'timeline' && (
            <div className="bg-white rounded-2xl border border-[#d2d2d7] p-6">
              <OOSTimeline data={data.data} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function OOSPage() {
  return (
    <Suspense fallback={<LoadingSpinner message="Loading OOS alerts..." />}>
      <OOSContent />
    </Suspense>
  );
}
