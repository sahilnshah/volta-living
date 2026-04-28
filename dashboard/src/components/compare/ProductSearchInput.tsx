'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import useSWR from 'swr';
import type { ProductSearchResult } from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const PLATFORM_LABELS: Record<string, string> = {
  wayfair_uk: 'Wayfair',
  amazon_uk: 'Amazon',
  fableroom: 'Fableroom',
};

interface ProductSearchInputProps {
  label: string;
  selected: ProductSearchResult | null;
  onSelect: (product: ProductSearchResult) => void;
  onClear: () => void;
}

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);

  return debouncedValue;
}

export function ProductSearchInput({
  label,
  selected,
  onSelect,
  onClear,
}: ProductSearchInputProps) {
  const [inputValue, setInputValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const debouncedQuery = useDebounce(inputValue, 300);
  const shouldFetch = debouncedQuery.length >= 2 && !selected;

  const { data } = useSWR<{ data: ProductSearchResult[] }>(
    shouldFetch ? `/api/compare/search?q=${encodeURIComponent(debouncedQuery)}` : null,
    fetcher
  );

  const results = data?.data ?? [];

  const handleSelect = useCallback(
    (product: ProductSearchResult) => {
      onSelect(product);
      setInputValue('');
      setIsOpen(false);
    },
    [onSelect]
  );

  const handleClear = useCallback(() => {
    onClear();
    setInputValue('');
    setIsOpen(false);
  }, [onClear]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (selected) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '8px 12px',
          borderRadius: '12px',
          border: '1px solid var(--border-soft)',
          background: 'var(--bg-white)',
          minHeight: '44px',
        }}
      >
        {selected.image_url_primary ? (
          <img
            src={selected.image_url_primary}
            alt={selected.name}
            style={{
              width: '32px',
              height: '32px',
              objectFit: 'cover',
              borderRadius: '8px',
              border: '1px solid var(--border-faint)',
              flexShrink: 0,
            }}
          />
        ) : (
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              background: 'var(--bg-warm)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-tertiary)',
              fontSize: '12px',
              flexShrink: 0,
            }}
          >
            ?
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p
            style={{
              fontSize: '12px',
              fontWeight: 500,
              color: 'var(--text-ink)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {selected.name}
          </p>
          <p style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
            {selected.brand_name} · {PLATFORM_LABELS[selected.platform_name] ?? selected.platform_name}
          </p>
        </div>
        <button
          onClick={handleClear}
          style={{
            width: '20px',
            height: '20px',
            borderRadius: '50%',
            border: 'none',
            background: 'var(--bg-warm)',
            color: 'var(--text-tertiary)',
            cursor: 'pointer',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
          title="Clear selection"
          aria-label="Clear selection"
        >
          x
        </button>
      </div>
    );
  }

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <label
        style={{
          display: 'block',
          fontSize: '10px',
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          color: 'var(--text-tertiary)',
          marginBottom: '6px',
        }}
      >
        {label}
      </label>
      <input
        type="text"
        value={inputValue}
        onChange={(e) => {
          setInputValue(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => {
          if (inputValue.length >= 2) setIsOpen(true);
        }}
        placeholder="Search by product name..."
        style={{
          width: '100%',
          padding: '10px 14px',
          fontSize: '13px',
          borderRadius: '12px',
          border: '1px solid var(--border-soft)',
          background: 'var(--bg-white)',
          color: 'var(--text-ink)',
          outline: 'none',
        }}
      />

      {isOpen && results.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: '4px',
            background: 'var(--bg-white)',
            borderRadius: '12px',
            border: '1px solid var(--border-soft)',
            boxShadow: 'var(--shadow-lg)',
            maxHeight: '280px',
            overflowY: 'auto',
            zIndex: 50,
          }}
        >
          {results.map((product) => (
            <button
              key={product.id}
              onClick={() => handleSelect(product)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                width: '100%',
                padding: '8px 12px',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                textAlign: 'left',
                borderBottom: '1px solid var(--border-faint)',
                transition: 'background 150ms ease',
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.background = 'var(--bg-cream)';
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.background = 'transparent';
              }}
            >
              {product.image_url_primary ? (
                <img
                  src={product.image_url_primary}
                  alt={product.name}
                  style={{
                    width: '28px',
                    height: '28px',
                    objectFit: 'cover',
                    borderRadius: '6px',
                    border: '1px solid var(--border-faint)',
                    flexShrink: 0,
                  }}
                />
              ) : (
                <div
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    background: 'var(--bg-warm)',
                    flexShrink: 0,
                  }}
                />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p
                  style={{
                    fontSize: '12px',
                    fontWeight: 500,
                    color: 'var(--text-ink)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {product.name}
                </p>
                <p style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
                  {product.brand_name} · {PLATFORM_LABELS[product.platform_name] ?? product.platform_name}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {isOpen && debouncedQuery.length >= 2 && results.length === 0 && data && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: '4px',
            background: 'var(--bg-white)',
            borderRadius: '12px',
            border: '1px solid var(--border-soft)',
            boxShadow: 'var(--shadow-lg)',
            padding: '16px',
            textAlign: 'center',
            zIndex: 50,
          }}
        >
          <p style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>
            No products found
          </p>
        </div>
      )}
    </div>
  );
}
