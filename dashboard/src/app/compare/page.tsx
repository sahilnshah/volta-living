'use client';

import { useState, useMemo, Suspense, useCallback } from 'react';
import useSWR from 'swr';
import { Grid3x3, List } from 'lucide-react';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorDisplay } from '@/components/shared/ErrorBoundary';
import { EmptyState } from '@/components/shared/EmptyState';
import { ManualCompareSection } from '@/components/compare/ManualCompareSection';
import { MatchListView } from '@/components/compare/MatchListView';
import type { CompareResponse, ProductMatch } from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

type MatchThreshold = 'high' | 'medium' | 'all';
type ViewMode = 'card' | 'list';

const THRESHOLD_VALUES: Record<MatchThreshold, number> = {
  high: 0.6,
  medium: 0.4,
  all: 0.35,
};

const THRESHOLD_LABELS: Record<MatchThreshold, string> = {
  high: 'High (>60%)',
  medium: 'Medium (>40%)',
  all: 'All (>35%)',
};

const PLATFORM_COLORS: Record<string, string> = {
  wayfair_uk: '#7928ca',
  amazon_uk: '#f59e0b',
  fableroom: '#16a34a',
};

const PLATFORM_LABELS: Record<string, string> = {
  wayfair_uk: 'Wayfair',
  amazon_uk: 'Amazon',
  fableroom: 'Fableroom',
};

function PlatformBadge({ platform }: { platform: string }) {
  const color = PLATFORM_COLORS[platform] ?? '#6b7280';
  const label = PLATFORM_LABELS[platform] ?? platform;

  return (
    <span
      style={{
        background: `${color}18`,
        color: color,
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

function MatchScoreBadge({ score }: { score: number }) {
  const percentage = Math.round(score * 100);
  const color =
    score > 0.6 ? '#16a34a' : score > 0.4 ? '#d97706' : '#6b7280';

  return (
    <span
      style={{
        background: `${color}18`,
        color: color,
        padding: '3px 10px',
        borderRadius: '8px',
        fontSize: '12px',
        fontWeight: 600,
      }}
    >
      {percentage}% similar
    </span>
  );
}

function StarRating({ rating }: { rating: number | null }) {
  if (rating === null || rating === undefined) {
    return <span style={{ color: 'var(--text-tertiary)', fontSize: '12px' }}>No rating</span>;
  }

  const fullStars = Math.floor(rating);
  const hasHalf = rating - fullStars >= 0.25 && rating - fullStars < 0.75;
  const emptyStars = 5 - fullStars - (hasHalf ? 1 : 0);

  return (
    <span style={{ fontSize: '12px', color: '#f59e0b' }}>
      {'\u2605'.repeat(fullStars)}
      {hasHalf && '\u00bd'}
      {'\u2606'.repeat(emptyStars)}
      <span style={{ color: 'var(--text-secondary)', marginLeft: '4px' }}>
        {rating.toFixed(1)}
      </span>
    </span>
  );
}

function ProductSide({
  name,
  brand,
  image,
  url,
  platform,
  price,
  rating,
  reviews,
  images,
  isCheaper,
}: {
  name: string;
  brand: string;
  image: string | null;
  url: string;
  platform: string;
  price: number | null;
  rating: number | null;
  reviews: number | null;
  images: number | null;
  isCheaper: boolean;
}) {
  return (
    <div style={{ flex: 1, minWidth: 0, padding: '0 12px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          marginBottom: '12px',
        }}
      >
        {image ? (
          <img
            src={image}
            alt={name}
            style={{
              width: '80px',
              height: '80px',
              objectFit: 'cover',
              borderRadius: '12px',
              border: '1px solid var(--border-faint)',
            }}
          />
        ) : (
          <div
            style={{
              width: '80px',
              height: '80px',
              borderRadius: '12px',
              background: 'var(--bg-warm)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-tertiary)',
              fontSize: '24px',
            }}
          >
            ?
          </div>
        )}
      </div>

      <div style={{ textAlign: 'center' }}>
        <p
          style={{
            fontSize: '13px',
            fontWeight: 500,
            color: 'var(--text-ink)',
            lineHeight: 1.4,
            marginBottom: '6px',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {name}
        </p>

        <p
          style={{
            fontSize: '11px',
            color: 'var(--text-tertiary)',
            marginBottom: '6px',
          }}
        >
          {brand}
        </p>

        <div style={{ marginBottom: '8px' }}>
          <PlatformBadge platform={platform} />
        </div>

        <p
          style={{
            fontSize: '22px',
            fontWeight: 700,
            color: isCheaper ? '#16a34a' : 'var(--text-ink)',
            marginBottom: '6px',
          }}
        >
          {price !== null ? `\u00a3${price.toFixed(2)}` : 'N/A'}
        </p>

        <div style={{ marginBottom: '4px' }}>
          <StarRating rating={rating} />
        </div>

        <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginBottom: '4px' }}>
          {reviews !== null ? `${reviews.toLocaleString()} reviews` : 'No reviews'}
        </p>

        <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginBottom: '10px' }}>
          {images !== null ? `${images} images` : 'No images'}
        </p>

        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-block',
            fontSize: '12px',
            fontWeight: 500,
            color: 'var(--text-secondary)',
            textDecoration: 'none',
            padding: '4px 12px',
            borderRadius: '8px',
            border: '1px solid var(--border-soft)',
            transition: 'all 150ms ease',
          }}
        >
          View &rarr;
        </a>
      </div>
    </div>
  );
}

function PriceDiffBar({ match }: { match: ProductMatch }) {
  const { price_a, price_b, platform_a, platform_b } = match;

  if (price_a === null || price_b === null) {
    return (
      <p style={{ fontSize: '12px', color: 'var(--text-tertiary)', textAlign: 'center' }}>
        Price comparison unavailable
      </p>
    );
  }

  if (price_a === price_b) {
    return (
      <p style={{ fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'center' }}>
        Same price on both platforms
      </p>
    );
  }

  const diff = Math.abs(price_a - price_b);
  const cheaperPlatform = price_a < price_b ? platform_a : platform_b;
  const expensivePrice = Math.max(price_a, price_b);
  const percentage = Math.round((diff / expensivePrice) * 100);
  const cheaperLabel = PLATFORM_LABELS[cheaperPlatform] ?? cheaperPlatform;

  return (
    <p style={{ fontSize: '12px', color: '#16a34a', textAlign: 'center', fontWeight: 500 }}>
      Price difference: {`\u00a3${diff.toFixed(2)}`} ({cheaperLabel} is {percentage}% cheaper)
    </p>
  );
}

function ComparisonCard({ match }: { match: ProductMatch }) {
  const isCheaperA =
    match.price_a !== null &&
    match.price_b !== null &&
    match.price_a < match.price_b;
  const isCheaperB =
    match.price_a !== null &&
    match.price_b !== null &&
    match.price_b < match.price_a;

  return (
    <div
      style={{
        background: 'var(--bg-white)',
        borderRadius: '20px',
        boxShadow: 'var(--shadow-card)',
        padding: '24px',
        marginBottom: '20px',
      }}
    >
      {/* Header: category + match score */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '20px',
        }}
      >
        <span
          style={{
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--text-secondary)',
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
          }}
        >
          {match.category}
        </span>
        <MatchScoreBadge score={match.match_score} />
      </div>

      {/* Two product columns side by side */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '8px',
        }}
      >
        <ProductSide
          name={match.product_a_name}
          brand={match.product_a_brand}
          image={match.product_a_image}
          url={match.product_a_url}
          platform={match.platform_a}
          price={match.price_a}
          rating={match.rating_a}
          reviews={match.reviews_a}
          images={match.images_a}
          isCheaper={isCheaperA}
        />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            alignSelf: 'center',
            flexShrink: 0,
            width: '40px',
            height: '40px',
            borderRadius: '50%',
            background: 'var(--bg-warm)',
            color: 'var(--text-tertiary)',
            fontSize: '12px',
            fontWeight: 700,
          }}
        >
          VS
        </div>

        <ProductSide
          name={match.product_b_name}
          brand={match.product_b_brand}
          image={match.product_b_image}
          url={match.product_b_url}
          platform={match.platform_b}
          price={match.price_b}
          rating={match.rating_b}
          reviews={match.reviews_b}
          images={match.images_b}
          isCheaper={isCheaperB}
        />
      </div>

      {/* Price difference bar */}
      <div
        style={{
          marginTop: '20px',
          paddingTop: '16px',
          borderTop: '1px solid var(--border-faint)',
        }}
      >
        <PriceDiffBar match={match} />
      </div>
    </div>
  );
}

function CompareContent() {
  const [category, setCategory] = useState<string>('');
  const [threshold, setThreshold] = useState<MatchThreshold>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('card');

  const apiUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (category) {
      params.set('category', category);
    }
    const qs = params.toString();
    return qs ? `/api/compare?${qs}` : '/api/compare';
  }, [category]);

  const { data, error, isLoading, mutate } = useSWR<CompareResponse>(
    apiUrl,
    fetcher,
    { refreshInterval: 60000 }
  );

  const filteredMatches = useMemo(() => {
    if (!data?.data) return [];
    const minScore = THRESHOLD_VALUES[threshold];
    return data.data.filter((m) => m.match_score >= minScore);
  }, [data, threshold]);

  const handleCategoryChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      setCategory(e.target.value);
    },
    []
  );

  const handleThresholdChange = useCallback(
    (value: MatchThreshold) => {
      setThreshold(value);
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
          Compare
        </h1>
        <p className="text-[13px] mt-1" style={{ color: 'var(--text-tertiary)' }}>
          Find similar products across platforms
        </p>
      </div>

      {/* Manual Compare Section */}
      <ManualCompareSection />

      {/* Auto-matched section header */}
      <div className="mb-4">
        <h2
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '22px',
            color: 'var(--text-ink)',
            marginBottom: '4px',
          }}
        >
          Auto-Matched Products
        </h2>
        <p className="text-[12px]" style={{ color: 'var(--text-tertiary)' }}>
          Automatically discovered product matches based on name similarity
        </p>
      </div>

      {/* Filters row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          marginBottom: '24px',
          flexWrap: 'wrap',
        }}
      >
        {/* Category dropdown */}
        <select
          value={category}
          onChange={handleCategoryChange}
          style={{
            padding: '8px 14px',
            fontSize: '13px',
            borderRadius: '12px',
            border: '1px solid var(--border-soft)',
            background: 'var(--bg-white)',
            color: 'var(--text-ink)',
            outline: 'none',
            cursor: 'pointer',
            minWidth: '200px',
          }}
        >
          <option value="">All Categories</option>
          {(data?.categories ?? []).map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        {/* Threshold buttons */}
        <div style={{ display: 'flex', gap: '6px' }}>
          {(Object.keys(THRESHOLD_VALUES) as MatchThreshold[]).map((key) => {
            const isActive = threshold === key;
            return (
              <button
                key={key}
                onClick={() => handleThresholdChange(key)}
                style={{
                  padding: '6px 14px',
                  fontSize: '12px',
                  fontWeight: isActive ? 600 : 400,
                  borderRadius: '10px',
                  border: '1px solid var(--border-soft)',
                  background: isActive ? 'var(--bg-cream)' : 'var(--bg-white)',
                  color: isActive ? 'var(--text-ink)' : 'var(--text-tertiary)',
                  cursor: 'pointer',
                  transition: 'all 150ms ease',
                }}
              >
                {THRESHOLD_LABELS[key]}
              </button>
            );
          })}
        </div>

        {/* View toggle */}
        <div
          style={{
            display: 'flex',
            gap: '2px',
            padding: '3px',
            borderRadius: '10px',
            border: '1px solid var(--border-soft)',
            background: 'var(--bg-white)',
          }}
        >
          <button
            onClick={() => setViewMode('card')}
            style={{
              padding: '5px 8px',
              borderRadius: '7px',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: viewMode === 'card' ? 'var(--text-ink)' : 'transparent',
              color: viewMode === 'card' ? 'var(--bg-white)' : 'var(--text-tertiary)',
              transition: 'all 150ms ease',
            }}
            title="Card view"
            aria-label="Card view"
          >
            <Grid3x3 size={14} />
          </button>
          <button
            onClick={() => setViewMode('list')}
            style={{
              padding: '5px 8px',
              borderRadius: '7px',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: viewMode === 'list' ? 'var(--text-ink)' : 'transparent',
              color: viewMode === 'list' ? 'var(--bg-white)' : 'var(--text-tertiary)',
              transition: 'all 150ms ease',
            }}
            title="List view"
            aria-label="List view"
          >
            <List size={14} />
          </button>
        </div>

        {/* Count badge */}
        {data && (
          <span
            style={{
              fontSize: '12px',
              color: 'var(--text-tertiary)',
              marginLeft: 'auto',
            }}
          >
            {filteredMatches.length} match{filteredMatches.length !== 1 ? 'es' : ''}
          </span>
        )}
      </div>

      {isLoading && <LoadingSpinner message="Finding similar products..." />}
      {error && (
        <ErrorDisplay
          message="Failed to load product comparisons."
          onRetry={() => mutate()}
        />
      )}

      {data && filteredMatches.length === 0 && !isLoading && (
        <EmptyState
          message="No matches found"
          description="Try lowering the match threshold or selecting a different category."
        />
      )}

      {data && filteredMatches.length > 0 && viewMode === 'card' && (
        <div>
          {filteredMatches.map((match) => (
            <ComparisonCard
              key={`${match.product_a_id}-${match.product_b_id}`}
              match={match}
            />
          ))}
        </div>
      )}

      {data && filteredMatches.length > 0 && viewMode === 'list' && (
        <MatchListView matches={filteredMatches} />
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<LoadingSpinner message="Finding similar products..." />}>
      <CompareContent />
    </Suspense>
  );
}
