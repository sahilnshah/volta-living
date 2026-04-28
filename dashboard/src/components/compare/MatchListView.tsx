'use client';

import React, { useState, useCallback } from 'react';
import type { ProductMatch } from '@/lib/types';

const PLATFORM_LABELS: Record<string, string> = {
  wayfair_uk: 'Wayfair',
  amazon_uk: 'Amazon',
  fableroom: 'Fableroom',
};

function formatPrice(price: number | null): string {
  if (price === null) return '\u2014';
  return `\u00a3${price.toFixed(2)}`;
}

function priceDiff(a: number | null, b: number | null): string {
  if (a === null || b === null) return '\u2014';
  const diff = Math.abs(a - b);
  if (diff < 0.01) return 'Same';
  const sign = a < b ? '-' : '+';
  return `${sign}\u00a3${diff.toFixed(2)}`;
}

interface MatchListViewProps {
  matches: ProductMatch[];
}

function ExpandedRow({ match }: { match: ProductMatch }) {
  const isCheaperA =
    match.price_a !== null &&
    match.price_b !== null &&
    match.price_a < match.price_b;
  const isCheaperB =
    match.price_a !== null &&
    match.price_b !== null &&
    match.price_b < match.price_a;

  return (
    <tr>
      <td colSpan={9} style={{ padding: 0 }}>
        <div
          style={{
            padding: '16px 20px',
            background: 'var(--bg-cream)',
            borderBottom: '1px solid var(--border-faint)',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              gap: '16px',
              alignItems: 'start',
            }}
          >
            {/* Product A detail */}
            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
              {match.product_a_image ? (
                <img
                  src={match.product_a_image}
                  alt={match.product_a_name}
                  style={{
                    width: '64px',
                    height: '64px',
                    objectFit: 'cover',
                    borderRadius: '10px',
                    border: '1px solid var(--border-faint)',
                    flexShrink: 0,
                  }}
                />
              ) : (
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '10px',
                    background: 'var(--bg-warm)',
                    flexShrink: 0,
                  }}
                />
              )}
              <div style={{ minWidth: 0 }}>
                <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-ink)', marginBottom: '4px' }}>
                  {match.product_a_name}
                </p>
                <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginBottom: '4px' }}>
                  {match.product_a_brand}
                </p>
                <p
                  style={{
                    fontSize: '18px',
                    fontWeight: 700,
                    color: isCheaperA ? 'var(--success)' : 'var(--text-ink)',
                  }}
                >
                  {formatPrice(match.price_a)}
                </p>
                <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                  {match.rating_a !== null ? `${match.rating_a.toFixed(1)} rating` : 'No rating'}
                  {' \u00b7 '}
                  {match.reviews_a !== null ? `${match.reviews_a.toLocaleString()} reviews` : 'No reviews'}
                </p>
                <a
                  href={match.product_a_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-block',
                    marginTop: '6px',
                    fontSize: '11px',
                    color: 'var(--accent)',
                    textDecoration: 'none',
                  }}
                >
                  View &rarr;
                </a>
              </div>
            </div>

            {/* VS */}
            <div style={{ display: 'flex', alignItems: 'center', paddingTop: '20px' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: 'var(--bg-white)',
                  border: '1px solid var(--border-soft)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '10px',
                  fontWeight: 700,
                  color: 'var(--text-tertiary)',
                }}
              >
                VS
              </div>
            </div>

            {/* Product B detail */}
            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
              {match.product_b_image ? (
                <img
                  src={match.product_b_image}
                  alt={match.product_b_name}
                  style={{
                    width: '64px',
                    height: '64px',
                    objectFit: 'cover',
                    borderRadius: '10px',
                    border: '1px solid var(--border-faint)',
                    flexShrink: 0,
                  }}
                />
              ) : (
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '10px',
                    background: 'var(--bg-warm)',
                    flexShrink: 0,
                  }}
                />
              )}
              <div style={{ minWidth: 0 }}>
                <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-ink)', marginBottom: '4px' }}>
                  {match.product_b_name}
                </p>
                <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginBottom: '4px' }}>
                  {match.product_b_brand}
                </p>
                <p
                  style={{
                    fontSize: '18px',
                    fontWeight: 700,
                    color: isCheaperB ? 'var(--success)' : 'var(--text-ink)',
                  }}
                >
                  {formatPrice(match.price_b)}
                </p>
                <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                  {match.rating_b !== null ? `${match.rating_b.toFixed(1)} rating` : 'No rating'}
                  {' \u00b7 '}
                  {match.reviews_b !== null ? `${match.reviews_b.toLocaleString()} reviews` : 'No reviews'}
                </p>
                <a
                  href={match.product_b_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-block',
                    marginTop: '6px',
                    fontSize: '11px',
                    color: 'var(--accent)',
                    textDecoration: 'none',
                  }}
                >
                  View &rarr;
                </a>
              </div>
            </div>
          </div>
        </div>
      </td>
    </tr>
  );
}

export function MatchListView({ matches }: MatchListViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleExpand = useCallback(
    (id: string) => {
      setExpandedId((prev) => (prev === id ? null : id));
    },
    []
  );

  return (
    <div className="table-container">
      <table>
        <thead>
          <tr>
            <th>Match</th>
            <th>Category</th>
            <th>Product A</th>
            <th>Platform A</th>
            <th>Price A</th>
            <th>Product B</th>
            <th>Platform B</th>
            <th>Price B</th>
            <th>Diff</th>
          </tr>
        </thead>
        <tbody>
          {matches.map((match) => {
            const rowId = `${match.product_a_id}-${match.product_b_id}`;
            const isExpanded = expandedId === rowId;
            const percentage = Math.round(match.match_score * 100);
            const diffStr = priceDiff(match.price_a, match.price_b);
            const diffColor =
              match.price_a !== null && match.price_b !== null
                ? match.price_a < match.price_b
                  ? 'var(--success)'
                  : match.price_a > match.price_b
                    ? 'var(--danger)'
                    : 'var(--text-secondary)'
                : 'var(--text-tertiary)';

            return (
              <React.Fragment key={rowId}>
                <tr
                  onClick={() => toggleExpand(rowId)}
                  style={{ cursor: 'pointer' }}
                >
                  <td>
                    <span
                      style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color:
                          match.match_score > 0.6
                            ? 'var(--success)'
                            : match.match_score > 0.4
                              ? 'var(--warning)'
                              : 'var(--text-tertiary)',
                      }}
                    >
                      {percentage}%
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: '12px' }}>{match.category}</span>
                  </td>
                  <td>
                    <span
                      style={{
                        fontSize: '12px',
                        display: '-webkit-box',
                        WebkitLineClamp: 1,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        maxWidth: '180px',
                      }}
                    >
                      {match.product_a_name}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      {PLATFORM_LABELS[match.platform_a] ?? match.platform_a}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: '12px', fontWeight: 500 }}>
                      {formatPrice(match.price_a)}
                    </span>
                  </td>
                  <td>
                    <span
                      style={{
                        fontSize: '12px',
                        display: '-webkit-box',
                        WebkitLineClamp: 1,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        maxWidth: '180px',
                      }}
                    >
                      {match.product_b_name}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      {PLATFORM_LABELS[match.platform_b] ?? match.platform_b}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: '12px', fontWeight: 500 }}>
                      {formatPrice(match.price_b)}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: diffColor }}>
                      {diffStr}
                    </span>
                  </td>
                </tr>
                {isExpanded && <ExpandedRow match={match} />}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
