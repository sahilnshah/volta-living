'use client';

import { ExternalLink, Star, Truck, Image, Tag, Calendar, Hash } from 'lucide-react';
import { PriceTierBadge } from '@/components/leaderboard/PriceTierBadge';
import { RankDeltaBadge } from '@/components/leaderboard/RankDeltaBadge';
import type { Product, ProductSnapshot } from '@/lib/types';

interface ProductMetaProps {
  product: Product;
  snapshot: ProductSnapshot | null;
  reviewVelocity: number | null;
  rank30dAvg: number | null;
}

interface MetaItemProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}

function MetaItem({ icon, label, value }: MetaItemProps) {
  return (
    <div className="flex items-start gap-3 py-3 border-b border-[#d2d2d7]/50 last:border-b-0">
      <div className="text-[#86868b] mt-0.5 flex-shrink-0">{icon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-[#6e6e73]">{label}</p>
        <div className="text-sm text-[#1d1d1f] mt-0.5">{value}</div>
      </div>
    </div>
  );
}

export function ProductMeta({ product, snapshot, reviewVelocity, rank30dAvg }: ProductMetaProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
      <div>
        <MetaItem
          icon={<Hash size={14} />}
          label="Product ID"
          value={product.product_id}
        />
        <MetaItem
          icon={<Tag size={14} />}
          label="Brand"
          value={product.brand_name}
        />
        <MetaItem
          icon={<ExternalLink size={14} />}
          label="Product URL"
          value={
            <a
              href={product.product_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#0071e3] hover:text-[#0066cc] truncate block"
            >
              {product.product_url}
            </a>
          }
        />
        <MetaItem
          icon={<Calendar size={14} />}
          label="First Seen"
          value={new Date(product.created_at).toLocaleDateString('en-GB')}
        />
        {snapshot && (
          <>
            <MetaItem
              icon={<Tag size={14} />}
              label="Price"
              value={
                <PriceTierBadge
                  price={snapshot.price_current}
                  tier={snapshot.price_tier}
                />
              }
            />
            <MetaItem
              icon={<Tag size={14} />}
              label="Style"
              value={snapshot.style_tag || 'N/A'}
            />
          </>
        )}
      </div>
      <div>
        {snapshot && (
          <>
            <MetaItem
              icon={<Hash size={14} />}
              label="Current Rank"
              value={
                <span className="font-mono font-medium">
                  {snapshot.rank_current ?? 'N/A'}
                </span>
              }
            />
            <MetaItem
              icon={<Star size={14} />}
              label="Rating"
              value={
                snapshot.review_rating !== null ? (
                  <span className="flex items-center gap-1">
                    <Star size={13} className="text-[#ff9f0a] fill-[#ff9f0a]" />
                    {snapshot.review_rating.toFixed(1)} ({snapshot.review_count?.toLocaleString() ?? 0} reviews)
                  </span>
                ) : (
                  'N/A'
                )
              }
            />
            <MetaItem
              icon={<Truck size={14} />}
              label="Delivery"
              value={
                snapshot.delivery_badge ??
                (snapshot.delivery_days_min !== null
                  ? `${snapshot.delivery_days_min} days`
                  : 'N/A')
              }
            />
            <MetaItem
              icon={<Image size={14} />}
              label="Image Count"
              value={snapshot.image_count ?? 'N/A'}
            />
          </>
        )}
        <MetaItem
          icon={<Star size={14} />}
          label="Review Velocity (30d)"
          value={
            reviewVelocity !== null ? (
              <span className={reviewVelocity > 0 ? 'text-[#34c759]' : reviewVelocity < 0 ? 'text-[#ff3b30]' : ''}>
                {reviewVelocity > 0 ? '+' : ''}{reviewVelocity.toFixed(1)}/month
              </span>
            ) : (
              'N/A'
            )
          }
        />
        <MetaItem
          icon={<Hash size={14} />}
          label="30d Avg Rank"
          value={
            rank30dAvg !== null ? (
              <span className="font-mono">{rank30dAvg.toFixed(1)}</span>
            ) : (
              'N/A'
            )
          }
        />
      </div>
    </div>
  );
}
