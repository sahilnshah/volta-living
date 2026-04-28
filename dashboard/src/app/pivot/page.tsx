'use client';

import { useState, useMemo, Suspense, useCallback } from 'react';
import useSWR from 'swr';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorDisplay } from '@/components/shared/ErrorBoundary';
import { EmptyState } from '@/components/shared/EmptyState';
import type { PivotResponse, PivotRow } from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

type DimensionKey =
  | 'platform_name'
  | 'category_l1'
  | 'category_l2'
  | 'price_tier'
  | 'style_tag'
  | 'delivery_badge'
  | 'brand_name';

type MetricKey =
  | 'count'
  | 'avg_price'
  | 'avg_rating'
  | 'total_reviews'
  | 'avg_images'
  | 'avg_rank';

const DIMENSION_OPTIONS: { value: DimensionKey; label: string }[] = [
  { value: 'platform_name', label: 'Platform' },
  { value: 'category_l1', label: 'Category L1' },
  { value: 'category_l2', label: 'Category L2' },
  { value: 'price_tier', label: 'Price Tier' },
  { value: 'style_tag', label: 'Style' },
  { value: 'delivery_badge', label: 'Delivery' },
  { value: 'brand_name', label: 'Brand' },
];

const METRIC_OPTIONS: { value: MetricKey; label: string }[] = [
  { value: 'count', label: 'Count' },
  { value: 'avg_price', label: 'Avg Price' },
  { value: 'avg_rating', label: 'Avg Rating' },
  { value: 'total_reviews', label: 'Total Reviews' },
  { value: 'avg_images', label: 'Avg Images' },
  { value: 'avg_rank', label: 'Avg Rank' },
];

function getDimensionValue(row: PivotRow, dim: DimensionKey): string {
  const raw = row[dim];
  if (raw === null || raw === undefined || raw === '') {
    return '(empty)';
  }
  return String(raw);
}

function computeAggregate(rows: PivotRow[], metric: MetricKey): number | null {
  if (rows.length === 0) {
    return null;
  }

  switch (metric) {
    case 'count':
      return rows.length;

    case 'avg_price': {
      const valid = rows.filter((r) => r.price_current !== null);
      if (valid.length === 0) return null;
      return valid.reduce((sum, r) => sum + (r.price_current ?? 0), 0) / valid.length;
    }

    case 'avg_rating': {
      const valid = rows.filter((r) => r.review_rating !== null);
      if (valid.length === 0) return null;
      return valid.reduce((sum, r) => sum + (r.review_rating ?? 0), 0) / valid.length;
    }

    case 'total_reviews': {
      return rows.reduce((sum, r) => sum + (r.review_count ?? 0), 0);
    }

    case 'avg_images': {
      const valid = rows.filter((r) => r.image_count !== null);
      if (valid.length === 0) return null;
      return valid.reduce((sum, r) => sum + (r.image_count ?? 0), 0) / valid.length;
    }

    case 'avg_rank': {
      const valid = rows.filter((r) => r.rank_current !== null);
      if (valid.length === 0) return null;
      return valid.reduce((sum, r) => sum + (r.rank_current ?? 0), 0) / valid.length;
    }

    default:
      return null;
  }
}

function formatValue(value: number | null, metric: MetricKey): string {
  if (value === null) {
    return '-';
  }

  switch (metric) {
    case 'count':
    case 'total_reviews':
      return Math.round(value).toLocaleString();
    case 'avg_price':
      return `\u00a3${value.toFixed(2)}`;
    case 'avg_rating':
      return value.toFixed(2);
    case 'avg_images':
    case 'avg_rank':
      return value.toFixed(1);
    default:
      return String(value);
  }
}

interface PivotResult {
  rowKeys: string[];
  colKeys: string[];
  cells: Map<string, number | null>;
  rowTotals: Map<string, number | null>;
  colTotals: Map<string, number | null>;
  grandTotal: number | null;
}

function buildPivot(
  data: PivotRow[],
  rowDim: DimensionKey,
  colDim: DimensionKey,
  metric: MetricKey
): PivotResult {
  const grouped = new Map<string, PivotRow[]>();
  const rowSet = new Set<string>();
  const colSet = new Set<string>();

  for (const row of data) {
    const rKey = getDimensionValue(row, rowDim);
    const cKey = getDimensionValue(row, colDim);
    rowSet.add(rKey);
    colSet.add(cKey);

    const cellKey = `${rKey}|||${cKey}`;
    const existing = grouped.get(cellKey) ?? [];
    grouped.set(cellKey, [...existing, row]);
  }

  const rowKeys = Array.from(rowSet).sort();
  const colKeys = Array.from(colSet).sort();

  const cells = new Map<string, number | null>();
  for (const rKey of rowKeys) {
    for (const cKey of colKeys) {
      const cellKey = `${rKey}|||${cKey}`;
      const cellRows = grouped.get(cellKey) ?? [];
      cells.set(cellKey, computeAggregate(cellRows, metric));
    }
  }

  const rowGrouped = new Map<string, PivotRow[]>();
  for (const row of data) {
    const rKey = getDimensionValue(row, rowDim);
    const existing = rowGrouped.get(rKey) ?? [];
    rowGrouped.set(rKey, [...existing, row]);
  }

  const rowTotals = new Map<string, number | null>();
  for (const rKey of rowKeys) {
    rowTotals.set(rKey, computeAggregate(rowGrouped.get(rKey) ?? [], metric));
  }

  const colGrouped = new Map<string, PivotRow[]>();
  for (const row of data) {
    const cKey = getDimensionValue(row, colDim);
    const existing = colGrouped.get(cKey) ?? [];
    colGrouped.set(cKey, [...existing, row]);
  }

  const colTotals = new Map<string, number | null>();
  for (const cKey of colKeys) {
    colTotals.set(cKey, computeAggregate(colGrouped.get(cKey) ?? [], metric));
  }

  const grandTotal = computeAggregate(data, metric);

  return { rowKeys, colKeys, cells, rowTotals, colTotals, grandTotal };
}

function getCellHeatColor(
  value: number | null,
  allValues: (number | null)[]
): string {
  if (value === null) {
    return '';
  }

  const validValues = allValues.filter((v): v is number => v !== null);
  if (validValues.length === 0) {
    return '';
  }

  const min = Math.min(...validValues);
  const max = Math.max(...validValues);

  if (max === min) {
    return 'bg-blue-50';
  }

  const ratio = (value - min) / (max - min);
  if (ratio < 0.2) return '';
  if (ratio < 0.4) return 'bg-blue-50/50';
  if (ratio < 0.6) return 'bg-blue-50';
  if (ratio < 0.8) return 'bg-blue-100/70';
  return 'bg-blue-100';
}

function PivotContent() {
  const [rowDim, setRowDim] = useState<DimensionKey>('category_l2');
  const [colDim, setColDim] = useState<DimensionKey>('platform_name');
  const [metric, setMetric] = useState<MetricKey>('count');

  const { data, error, isLoading, mutate } = useSWR<PivotResponse>(
    '/api/pivot',
    fetcher,
    { refreshInterval: 60000 }
  );

  const pivot = useMemo(() => {
    if (!data?.data || data.data.length === 0) {
      return null;
    }
    return buildPivot(data.data, rowDim, colDim, metric);
  }, [data, rowDim, colDim, metric]);

  const allCellValues = useMemo(() => {
    if (!pivot) return [];
    return Array.from(pivot.cells.values());
  }, [pivot]);

  const handleRowDimChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    setRowDim(e.target.value as DimensionKey);
  }, []);

  const handleColDimChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    setColDim(e.target.value as DimensionKey);
  }, []);

  const handleMetricChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    setMetric(e.target.value as MetricKey);
  }, []);

  const metricLabel = METRIC_OPTIONS.find((m) => m.value === metric)?.label ?? metric;

  return (
    <div>
      <div className="mb-6">
        <h1 className="heading-display text-[32px]" style={{ fontFamily: "var(--font-display)" }}>Pivot Table</h1>
        <p className="text-sm text-[#6e6e73] mt-1">
          Configure rows, columns, and metrics to analyze product data
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-4 mb-5">
        <div className="flex items-center gap-2">
          <label htmlFor="pivot-rows" className="text-xs text-[#6e6e73]">Rows</label>
          <select
            id="pivot-rows"
            value={rowDim}
            onChange={handleRowDimChange}
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-white text-[#1d1d1f] border border-[#d2d2d7] hover:bg-[#f5f5f7] transition-colors appearance-none cursor-pointer pr-8"
          >
            {DIMENSION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="pivot-cols" className="text-xs text-[#6e6e73]">Columns</label>
          <select
            id="pivot-cols"
            value={colDim}
            onChange={handleColDimChange}
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-white text-[#1d1d1f] border border-[#d2d2d7] hover:bg-[#f5f5f7] transition-colors appearance-none cursor-pointer pr-8"
          >
            {DIMENSION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="pivot-metric" className="text-xs text-[#6e6e73]">Values</label>
          <select
            id="pivot-metric"
            value={metric}
            onChange={handleMetricChange}
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-white text-[#1d1d1f] border border-[#d2d2d7] hover:bg-[#f5f5f7] transition-colors appearance-none cursor-pointer pr-8"
          >
            {METRIC_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        {data && (
          <span className="text-xs text-[#6e6e73] ml-auto">
            {data.total.toLocaleString()} snapshot{data.total !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {isLoading && <LoadingSpinner message="Loading pivot data..." />}
      {error && (
        <ErrorDisplay
          message="Failed to load pivot data."
          onRetry={() => mutate()}
        />
      )}
      {data && data.data.length === 0 && (
        <EmptyState
          message="No data available"
          description="No product snapshots found for pivot analysis."
        />
      )}
      {pivot && (
        <div className="bg-white rounded-2xl border border-[#d2d2d7] overflow-auto">
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-[#f5f5f7] px-3 py-2.5 text-left text-[#6e6e73] font-semibold border-b border-r border-[#d2d2d7] min-w-[160px]">
                  {DIMENSION_OPTIONS.find((d) => d.value === rowDim)?.label} / {DIMENSION_OPTIONS.find((d) => d.value === colDim)?.label}
                </th>
                {pivot.colKeys.map((col) => (
                  <th
                    key={col}
                    className="px-3 py-2.5 text-right text-[#6e6e73] font-semibold border-b border-[#d2d2d7] whitespace-nowrap min-w-[90px] bg-[#f5f5f7]"
                  >
                    {col}
                  </th>
                ))}
                <th className="px-3 py-2.5 text-right text-[#1d1d1f] font-bold border-b border-l border-[#d2d2d7] whitespace-nowrap min-w-[90px] bg-[#f5f5f7]">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {pivot.rowKeys.map((rowKey) => (
                <tr key={rowKey} className="hover:bg-[#f5f5f7]/50 transition-colors">
                  <td className="sticky left-0 z-10 bg-white px-3 py-2 text-[#1d1d1f] font-medium border-r border-[#d2d2d7] whitespace-nowrap">
                    {rowKey}
                  </td>
                  {pivot.colKeys.map((colKey) => {
                    const cellKey = `${rowKey}|||${colKey}`;
                    const value = pivot.cells.get(cellKey) ?? null;
                    const heatColor = getCellHeatColor(value, allCellValues);

                    return (
                      <td
                        key={colKey}
                        className={`px-3 py-2 text-right text-[#6e6e73] tabular-nums ${heatColor}`}
                      >
                        {formatValue(value, metric)}
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right text-[#1d1d1f] font-semibold border-l border-[#d2d2d7] tabular-nums">
                    {formatValue(pivot.rowTotals.get(rowKey) ?? null, metric)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-[#d2d2d7]">
                <td className="sticky left-0 z-10 bg-[#f5f5f7] px-3 py-2.5 text-[#1d1d1f] font-bold border-r border-[#d2d2d7]">
                  Total
                </td>
                {pivot.colKeys.map((colKey) => (
                  <td
                    key={colKey}
                    className="px-3 py-2.5 text-right text-[#1d1d1f] font-semibold tabular-nums bg-[#f5f5f7]"
                  >
                    {formatValue(pivot.colTotals.get(colKey) ?? null, metric)}
                  </td>
                ))}
                <td className="px-3 py-2.5 text-right text-[#1d1d1f] font-bold border-l border-[#d2d2d7] tabular-nums bg-[#f5f5f7]">
                  {formatValue(pivot.grandTotal, metric)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {pivot && (
        <p className="text-[10px] text-[#86868b] mt-3">
          Metric: {metricLabel} | Cells with higher values show a subtle blue heat map
        </p>
      )}
    </div>
  );
}

export default function PivotPage() {
  return (
    <Suspense fallback={<LoadingSpinner message="Loading pivot data..." />}>
      <PivotContent />
    </Suspense>
  );
}
