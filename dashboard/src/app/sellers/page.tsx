'use client';

import { useState, useMemo, Suspense, useCallback } from 'react';
import useSWR from 'swr';
import { createColumnHelper } from '@tanstack/react-table';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorDisplay } from '@/components/shared/ErrorBoundary';
import { EmptyState } from '@/components/shared/EmptyState';
import { DataTable } from '@/components/shared/DataTable';
import type {
  SellersResponse,
  SellerData,
  CategoryPriceComparison,
} from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const PLATFORM_COLORS: Record<string, { bg: string; text: string }> = {
  wayfair_uk: { bg: 'rgba(121, 40, 202, 0.12)', text: 'rgb(121, 40, 202)' },
  amazon_uk: { bg: 'rgba(255, 153, 0, 0.12)', text: 'rgb(204, 122, 0)' },
  fableroom: { bg: 'rgba(52, 168, 83, 0.12)', text: 'rgb(39, 126, 62)' },
};

const PLATFORM_LABELS: Record<string, string> = {
  wayfair_uk: 'Wayfair',
  amazon_uk: 'Amazon',
  fableroom: 'Fableroom',
};

const PLATFORM_ORDER = ['wayfair_uk', 'amazon_uk', 'fableroom'];

function PlatformBadge({ platform }: { platform: string }) {
  const colors = PLATFORM_COLORS[platform] ?? {
    bg: 'rgba(128, 128, 128, 0.12)',
    text: 'rgb(100, 100, 100)',
  };
  const label = PLATFORM_LABELS[platform] ?? platform;

  return (
    <span
      style={{
        background: colors.bg,
        color: colors.text,
        padding: '2px 8px',
        borderRadius: '6px',
        fontSize: '11px',
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </span>
  );
}

const columnHelper = createColumnHelper<SellerData>();

const sellerColumns = [
  columnHelper.accessor('brand_name', {
    header: 'Brand Name',
    cell: (info) => (
      <span style={{ fontWeight: 500, color: 'var(--text-ink)' }}>
        {info.getValue()}
      </span>
    ),
  }),
  columnHelper.accessor('platform_name', {
    header: 'Platform',
    cell: (info) => <PlatformBadge platform={info.getValue()} />,
  }),
  columnHelper.accessor('product_count', {
    header: 'Products',
    cell: (info) => Number(info.getValue()).toLocaleString(),
  }),
  columnHelper.accessor('avg_price', {
    header: 'Avg Price',
    cell: (info) => {
      const v = info.getValue();
      return v != null ? `\u00a3${Number(v).toFixed(2)}` : '-';
    },
  }),
  columnHelper.display({
    id: 'price_range',
    header: 'Price Range',
    cell: (info) => {
      const row = info.row.original;
      if (row.min_price == null || row.max_price == null) return '-';
      return (
        <span style={{ color: 'var(--text-secondary)' }}>
          {`\u00a3${Number(row.min_price).toFixed(0)} - \u00a3${Number(row.max_price).toFixed(0)}`}
        </span>
      );
    },
  }),
  columnHelper.accessor('avg_rating', {
    header: 'Avg Rating',
    cell: (info) => {
      const v = info.getValue();
      return v != null ? Number(v).toFixed(2) : '-';
    },
  }),
  columnHelper.accessor('total_reviews', {
    header: 'Total Reviews',
    cell: (info) => {
      const v = info.getValue();
      return v != null ? Number(v).toLocaleString() : '-';
    },
  }),
  columnHelper.accessor('avg_images', {
    header: 'Avg Images',
    cell: (info) => {
      const v = info.getValue();
      return v != null ? Number(v).toFixed(1) : '-';
    },
  }),
];

interface CategoryRow {
  category: string;
  platforms: Record<
    string,
    { avg_price: number; min_price: number; max_price: number } | null
  >;
  cheapestPlatform: string | null;
}

function buildCategoryRows(
  data: CategoryPriceComparison[]
): CategoryRow[] {
  const byCategory = new Map<
    string,
    Record<string, { avg_price: number; min_price: number; max_price: number }>
  >();

  for (const row of data) {
    const existing = byCategory.get(row.category_l2) ?? {};
    const updated = {
      ...existing,
      [row.platform_name]: {
        avg_price: row.avg_price,
        min_price: row.min_price,
        max_price: row.max_price,
      },
    };
    byCategory.set(row.category_l2, updated);
  }

  const result: CategoryRow[] = [];

  for (const [category, platforms] of Array.from(byCategory.entries())) {
    let cheapestPlatform: string | null = null;
    let lowestPrice = Infinity;

    for (const [platform, info] of Object.entries(platforms)) {
      if (info.avg_price < lowestPrice) {
        lowestPrice = info.avg_price;
        cheapestPlatform = platform;
      }
    }

    result.push({ category, platforms, cheapestPlatform });
  }

  return result.sort((a, b) => a.category.localeCompare(b.category));
}

function PriceComparisonGrid({
  data,
}: {
  data: CategoryPriceComparison[];
}) {
  const rows = useMemo(() => buildCategoryRows(data), [data]);

  if (rows.length === 0) {
    return (
      <EmptyState
        message="No category data"
        description="No category price comparison data available."
      />
    );
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
        <thead>
          <tr>
            <th
              style={{
                textAlign: 'left',
                padding: '12px 16px',
                borderBottom: '1px solid var(--border-soft)',
                color: 'var(--text-tertiary)',
                fontWeight: 600,
                fontSize: '11px',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                minWidth: '180px',
              }}
            >
              Category
            </th>
            {PLATFORM_ORDER.map((platform) => (
              <th
                key={platform}
                style={{
                  textAlign: 'center',
                  padding: '12px 16px',
                  borderBottom: '1px solid var(--border-soft)',
                  color: 'var(--text-tertiary)',
                  fontWeight: 600,
                  fontSize: '11px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  minWidth: '140px',
                }}
              >
                {PLATFORM_LABELS[platform] ?? platform}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.category}>
              <td
                style={{
                  padding: '10px 16px',
                  borderBottom: '1px solid var(--border-faint)',
                  fontWeight: 500,
                  color: 'var(--text-ink)',
                  whiteSpace: 'nowrap',
                }}
              >
                {row.category}
              </td>
              {PLATFORM_ORDER.map((platform) => {
                const info = row.platforms[platform] ?? null;
                const isCheapest = row.cheapestPlatform === platform && info !== null;

                return (
                  <td
                    key={platform}
                    style={{
                      padding: '10px 16px',
                      borderBottom: '1px solid var(--border-faint)',
                      textAlign: 'center',
                      background: isCheapest
                        ? 'rgba(52, 168, 83, 0.08)'
                        : 'transparent',
                      borderRadius: isCheapest ? '8px' : '0',
                    }}
                  >
                    {info ? (
                      <div>
                        <div
                          style={{
                            fontWeight: 600,
                            color: isCheapest
                              ? 'rgb(39, 126, 62)'
                              : 'var(--text-ink)',
                            fontSize: '13px',
                          }}
                        >
                          {`\u00a3${info.avg_price.toFixed(2)}`}
                        </div>
                        <div
                          style={{
                            fontSize: '11px',
                            color: 'var(--text-tertiary)',
                            marginTop: '2px',
                          }}
                        >
                          {`\u00a3${info.min_price.toFixed(0)} - \u00a3${info.max_price.toFixed(0)}`}
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--text-tertiary)' }}>&mdash;</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SellersContent() {
  const [search, setSearch] = useState('');

  const { data, error, isLoading, mutate } = useSWR<SellersResponse>(
    '/api/sellers',
    fetcher,
    { refreshInterval: 60000 }
  );

  const filteredSellers = useMemo(() => {
    if (!data?.sellers) return [];
    if (!search.trim()) return data.sellers;
    const q = search.toLowerCase();
    return data.sellers.filter((s) =>
      s.brand_name.toLowerCase().includes(q)
    );
  }, [data, search]);

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setSearch(e.target.value);
    },
    []
  );

  return (
    <div>
      <div className="mb-8">
        <h1
          className="heading-display text-[32px]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Sellers
        </h1>
        <p className="text-[13px] mt-1" style={{ color: 'var(--text-tertiary)' }}>
          Brand directory and cross-platform price comparison
        </p>
      </div>

      {isLoading && <LoadingSpinner message="Loading sellers data..." />}
      {error && (
        <ErrorDisplay
          message="Failed to load sellers data."
          onRetry={() => mutate()}
        />
      )}

      {data && (
        <>
          {/* Section 1: Seller Directory */}
          <div
            style={{
              background: 'var(--bg-white)',
              borderRadius: '20px',
              boxShadow: 'var(--shadow-card)',
              padding: '24px',
              marginBottom: '32px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '20px',
              }}
            >
              <h2
                className="text-[18px]"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 600,
                  color: 'var(--text-ink)',
                }}
              >
                Seller Directory
              </h2>
              <span
                className="text-xs"
                style={{ color: 'var(--text-tertiary)' }}
              >
                {filteredSellers.length.toLocaleString()} brand
                {filteredSellers.length !== 1 ? 's' : ''}
              </span>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <input
                type="text"
                placeholder="Search brands..."
                value={search}
                onChange={handleSearchChange}
                style={{
                  width: '100%',
                  maxWidth: '360px',
                  padding: '8px 14px',
                  fontSize: '13px',
                  borderRadius: '12px',
                  border: '1px solid var(--border-soft)',
                  background: 'var(--bg-white)',
                  color: 'var(--text-ink)',
                  outline: 'none',
                }}
              />
            </div>

            {filteredSellers.length === 0 ? (
              <EmptyState
                message="No brands found"
                description={
                  search
                    ? 'Try a different search term.'
                    : 'No seller data available.'
                }
              />
            ) : (
              <DataTable
                data={filteredSellers}
                columns={sellerColumns}
                initialSorting={[{ id: 'product_count', desc: true }]}
              />
            )}
          </div>

          {/* Section 2: Price Comparison by Category */}
          <div
            style={{
              background: 'var(--bg-white)',
              borderRadius: '20px',
              boxShadow: 'var(--shadow-card)',
              padding: '24px',
            }}
          >
            <div style={{ marginBottom: '20px' }}>
              <h2
                className="text-[18px]"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 600,
                  color: 'var(--text-ink)',
                }}
              >
                Price Comparison by Category
              </h2>
              <p
                className="text-[12px] mt-1"
                style={{ color: 'var(--text-tertiary)' }}
              >
                Average prices across platforms — cheapest highlighted in green
              </p>
            </div>

            <PriceComparisonGrid data={data.priceComparison} />
          </div>
        </>
      )}
    </div>
  );
}

export default function SellersPage() {
  return (
    <Suspense fallback={<LoadingSpinner message="Loading sellers data..." />}>
      <SellersContent />
    </Suspense>
  );
}
