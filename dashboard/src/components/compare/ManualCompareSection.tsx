'use client';

import { useState, useCallback } from 'react';
import useSWR from 'swr';
import { ProductSearchInput } from './ProductSearchInput';
import { ManualCompareCard } from './ManualCompareCard';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import type { ProductSearchResult, CompareDetailProduct } from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface CompareDetailResponse {
  productA: CompareDetailProduct;
  productB: CompareDetailProduct;
  error?: string;
}

export function ManualCompareSection() {
  const [selectedA, setSelectedA] = useState<ProductSearchResult | null>(null);
  const [selectedB, setSelectedB] = useState<ProductSearchResult | null>(null);

  const shouldFetch = selectedA !== null && selectedB !== null;
  const detailUrl = shouldFetch
    ? `/api/compare/detail?a=${selectedA.id}&b=${selectedB.id}`
    : null;

  const { data, error, isLoading } = useSWR<CompareDetailResponse>(
    detailUrl,
    fetcher
  );

  const handleSelectA = useCallback((product: ProductSearchResult) => {
    setSelectedA(product);
  }, []);

  const handleSelectB = useCallback((product: ProductSearchResult) => {
    setSelectedB(product);
  }, []);

  const handleClearA = useCallback(() => {
    setSelectedA(null);
  }, []);

  const handleClearB = useCallback(() => {
    setSelectedB(null);
  }, []);

  return (
    <div
      style={{
        background: 'var(--bg-white)',
        borderRadius: '20px',
        boxShadow: 'var(--shadow-card)',
        padding: '24px',
        marginBottom: '32px',
      }}
    >
      <h2
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: '20px',
          color: 'var(--text-ink)',
          marginBottom: '16px',
        }}
      >
        Manual Compare
      </h2>
      <p
        style={{
          fontSize: '12px',
          color: 'var(--text-tertiary)',
          marginBottom: '20px',
        }}
      >
        Search and select two products to compare side by side
      </p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          gap: '16px',
          alignItems: 'start',
        }}
      >
        <ProductSearchInput
          label="Product A"
          selected={selectedA}
          onSelect={handleSelectA}
          onClear={handleClearA}
        />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            paddingTop: '24px',
          }}
        >
          <span
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: 'var(--text-tertiary)',
            }}
          >
            VS
          </span>
        </div>

        <ProductSearchInput
          label="Product B"
          selected={selectedB}
          onSelect={handleSelectB}
          onClear={handleClearB}
        />
      </div>

      {isLoading && (
        <div style={{ marginTop: '16px' }}>
          <LoadingSpinner message="Loading comparison..." />
        </div>
      )}

      {error && (
        <div
          style={{
            marginTop: '16px',
            padding: '16px',
            borderRadius: '12px',
            background: 'var(--bg-warm)',
            textAlign: 'center',
          }}
        >
          <p style={{ fontSize: '13px', color: 'var(--danger)' }}>
            Failed to load comparison data
          </p>
        </div>
      )}

      {data && data.productA && data.productB && !error && (
        <ManualCompareCard productA={data.productA} productB={data.productB} />
      )}
    </div>
  );
}
