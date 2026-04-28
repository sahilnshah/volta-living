'use client';

import type { CompareDetailProduct } from '@/lib/types';

const PLATFORM_LABELS: Record<string, string> = {
  wayfair_uk: 'Wayfair',
  amazon_uk: 'Amazon',
  fableroom: 'Fableroom',
};

function formatPrice(price: number | null): string {
  if (price === null) return 'N/A';
  return `\u00a3${price.toFixed(2)}`;
}

function StarDisplay({ rating }: { rating: number | null }) {
  if (rating === null || rating === undefined) {
    return <span style={{ color: 'var(--text-tertiary)', fontSize: '12px' }}>No rating</span>;
  }

  const fullStars = Math.floor(rating);
  const hasHalf = rating - fullStars >= 0.25 && rating - fullStars < 0.75;
  const emptyStars = 5 - fullStars - (hasHalf ? 1 : 0);

  return (
    <span style={{ fontSize: '13px', color: '#f59e0b' }}>
      {'\u2605'.repeat(fullStars)}
      {hasHalf && '\u00bd'}
      {'\u2606'.repeat(emptyStars)}
      <span style={{ color: 'var(--text-secondary)', marginLeft: '4px', fontSize: '12px' }}>
        {rating.toFixed(1)}
      </span>
    </span>
  );
}

interface FieldRowProps {
  label: string;
  valueA: React.ReactNode;
  valueB: React.ReactNode;
  highlightA?: boolean;
  highlightB?: boolean;
}

function FieldRow({ label, valueA, valueB, highlightA, highlightB }: FieldRowProps) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr 120px 1fr',
        gap: '8px',
        padding: '8px 0',
        borderBottom: '1px solid var(--border-faint)',
        alignItems: 'center',
      }}
    >
      <div
        style={{
          textAlign: 'right',
          fontSize: '13px',
          fontWeight: highlightA ? 600 : 400,
          color: highlightA ? 'var(--success)' : 'var(--text-ink)',
        }}
      >
        {valueA}
      </div>
      <div
        style={{
          textAlign: 'center',
          fontSize: '10px',
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          color: 'var(--text-tertiary)',
        }}
      >
        {label}
      </div>
      <div
        style={{
          textAlign: 'left',
          fontSize: '13px',
          fontWeight: highlightB ? 600 : 400,
          color: highlightB ? 'var(--success)' : 'var(--text-ink)',
        }}
      >
        {valueB}
      </div>
    </div>
  );
}

interface ManualCompareCardProps {
  productA: CompareDetailProduct;
  productB: CompareDetailProduct;
}

export function ManualCompareCard({ productA, productB }: ManualCompareCardProps) {
  const priceABetter =
    productA.price_current !== null &&
    productB.price_current !== null &&
    productA.price_current < productB.price_current;
  const priceBBetter =
    productA.price_current !== null &&
    productB.price_current !== null &&
    productB.price_current < productA.price_current;

  const ratingABetter =
    productA.review_rating !== null &&
    productB.review_rating !== null &&
    productA.review_rating > productB.review_rating;
  const ratingBBetter =
    productA.review_rating !== null &&
    productB.review_rating !== null &&
    productB.review_rating > productA.review_rating;

  const reviewsAMore =
    productA.review_count !== null &&
    productB.review_count !== null &&
    productA.review_count > productB.review_count;
  const reviewsBMore =
    productA.review_count !== null &&
    productB.review_count !== null &&
    productB.review_count > productA.review_count;

  const rankABetter =
    productA.rank_current !== null &&
    productB.rank_current !== null &&
    productA.rank_current < productB.rank_current;
  const rankBBetter =
    productA.rank_current !== null &&
    productB.rank_current !== null &&
    productB.rank_current < productA.rank_current;

  const imagesAMore =
    productA.image_count !== null &&
    productB.image_count !== null &&
    productA.image_count > productB.image_count;
  const imagesBMore =
    productA.image_count !== null &&
    productB.image_count !== null &&
    productB.image_count > productA.image_count;

  return (
    <div
      style={{
        background: 'var(--bg-white)',
        borderRadius: '20px',
        boxShadow: 'var(--shadow-card)',
        padding: '24px',
        marginTop: '20px',
      }}
    >
      {/* Product headers */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 120px 1fr',
          gap: '8px',
          marginBottom: '20px',
        }}
      >
        {/* Product A header */}
        <div style={{ textAlign: 'center' }}>
          {productA.image_url_primary ? (
            <img
              src={productA.image_url_primary}
              alt={productA.name}
              style={{
                width: '120px',
                height: '120px',
                objectFit: 'cover',
                borderRadius: '14px',
                border: '1px solid var(--border-faint)',
                margin: '0 auto 10px',
                display: 'block',
              }}
            />
          ) : (
            <div
              style={{
                width: '120px',
                height: '120px',
                borderRadius: '14px',
                background: 'var(--bg-warm)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-tertiary)',
                fontSize: '28px',
                margin: '0 auto 10px',
              }}
            >
              ?
            </div>
          )}
          <p
            style={{
              fontSize: '14px',
              fontWeight: 600,
              color: 'var(--text-ink)',
              lineHeight: 1.3,
              marginBottom: '4px',
            }}
          >
            {productA.name}
          </p>
          <p style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
            {productA.brand_name}
          </p>
        </div>

        {/* VS badge */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              background: 'var(--bg-warm)',
              color: 'var(--text-tertiary)',
              fontSize: '13px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            VS
          </div>
        </div>

        {/* Product B header */}
        <div style={{ textAlign: 'center' }}>
          {productB.image_url_primary ? (
            <img
              src={productB.image_url_primary}
              alt={productB.name}
              style={{
                width: '120px',
                height: '120px',
                objectFit: 'cover',
                borderRadius: '14px',
                border: '1px solid var(--border-faint)',
                margin: '0 auto 10px',
                display: 'block',
              }}
            />
          ) : (
            <div
              style={{
                width: '120px',
                height: '120px',
                borderRadius: '14px',
                background: 'var(--bg-warm)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-tertiary)',
                fontSize: '28px',
                margin: '0 auto 10px',
              }}
            >
              ?
            </div>
          )}
          <p
            style={{
              fontSize: '14px',
              fontWeight: 600,
              color: 'var(--text-ink)',
              lineHeight: 1.3,
              marginBottom: '4px',
            }}
          >
            {productB.name}
          </p>
          <p style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
            {productB.brand_name}
          </p>
        </div>
      </div>

      {/* Comparison rows */}
      <div style={{ borderTop: '1px solid var(--border-soft)', paddingTop: '12px' }}>
        <FieldRow
          label="Platform"
          valueA={PLATFORM_LABELS[productA.platform_name] ?? productA.platform_name}
          valueB={PLATFORM_LABELS[productB.platform_name] ?? productB.platform_name}
        />
        <FieldRow
          label="Category"
          valueA={productA.category_l2}
          valueB={productB.category_l2}
        />
        <FieldRow
          label="Price"
          valueA={formatPrice(productA.price_current)}
          valueB={formatPrice(productB.price_current)}
          highlightA={priceABetter}
          highlightB={priceBBetter}
        />
        <FieldRow
          label="Price Tier"
          valueA={productA.price_tier ?? '\u2014'}
          valueB={productB.price_tier ?? '\u2014'}
        />
        <FieldRow
          label="Rating"
          valueA={<StarDisplay rating={productA.review_rating} />}
          valueB={<StarDisplay rating={productB.review_rating} />}
          highlightA={ratingABetter}
          highlightB={ratingBBetter}
        />
        <FieldRow
          label="Reviews"
          valueA={productA.review_count !== null ? productA.review_count.toLocaleString() : '\u2014'}
          valueB={productB.review_count !== null ? productB.review_count.toLocaleString() : '\u2014'}
          highlightA={reviewsAMore}
          highlightB={reviewsBMore}
        />
        <FieldRow
          label="Images"
          valueA={productA.image_count !== null ? String(productA.image_count) : '\u2014'}
          valueB={productB.image_count !== null ? String(productB.image_count) : '\u2014'}
          highlightA={imagesAMore}
          highlightB={imagesBMore}
        />
        <FieldRow
          label="Rank"
          valueA={productA.rank_current !== null ? `#${productA.rank_current}` : '\u2014'}
          valueB={productB.rank_current !== null ? `#${productB.rank_current}` : '\u2014'}
          highlightA={rankABetter}
          highlightB={rankBBetter}
        />
        <FieldRow
          label="Delivery"
          valueA={productA.delivery_badge ?? '\u2014'}
          valueB={productB.delivery_badge ?? '\u2014'}
        />
        <FieldRow
          label="Style"
          valueA={productA.style_tag ?? '\u2014'}
          valueB={productB.style_tag ?? '\u2014'}
        />
        <FieldRow
          label="In Stock"
          valueA={productA.oos_flag ? 'Out of Stock' : 'In Stock'}
          valueB={productB.oos_flag ? 'Out of Stock' : 'In Stock'}
          highlightA={!productA.oos_flag && productB.oos_flag}
          highlightB={!productB.oos_flag && productA.oos_flag}
        />
        <FieldRow
          label="Sponsored"
          valueA={productA.sponsored_flag ? 'Yes' : 'No'}
          valueB={productB.sponsored_flag ? 'Yes' : 'No'}
        />
      </div>

      {/* Links */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 120px 1fr',
          gap: '8px',
          marginTop: '16px',
          paddingTop: '16px',
          borderTop: '1px solid var(--border-soft)',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <a
            href={productA.product_url}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-block',
              fontSize: '12px',
              fontWeight: 500,
              color: 'var(--text-secondary)',
              textDecoration: 'none',
              padding: '6px 16px',
              borderRadius: '10px',
              border: '1px solid var(--border-soft)',
              transition: 'all 150ms ease',
            }}
          >
            View on {PLATFORM_LABELS[productA.platform_name] ?? productA.platform_name} &rarr;
          </a>
        </div>
        <div />
        <div style={{ textAlign: 'center' }}>
          <a
            href={productB.product_url}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-block',
              fontSize: '12px',
              fontWeight: 500,
              color: 'var(--text-secondary)',
              textDecoration: 'none',
              padding: '6px 16px',
              borderRadius: '10px',
              border: '1px solid var(--border-soft)',
              transition: 'all 150ms ease',
            }}
          >
            View on {PLATFORM_LABELS[productB.platform_name] ?? productB.platform_name} &rarr;
          </a>
        </div>
      </div>
    </div>
  );
}
