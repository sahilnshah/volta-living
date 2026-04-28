'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import useSWR from 'swr';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { ProductMeta } from '@/components/product/ProductMeta';
import { RankHistoryChart } from '@/components/product/RankHistoryChart';
import { PriceHistoryChart } from '@/components/product/PriceHistoryChart';
import { ReviewVelocityChart } from '@/components/product/ReviewVelocityChart';
import { VariantSiblings } from '@/components/product/VariantSiblings';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorDisplay } from '@/components/shared/ErrorBoundary';
import type { Product, ProductSnapshot, ProductHistoryPoint, RankDelta } from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface ProductDetailData {
  product: Product;
  latestSnapshot: ProductSnapshot | null;
  reviewVelocity: number | null;
  rank30dAvg: number | null;
  history: ProductHistoryPoint[];
  siblings: RankDelta[];
}

export default function ProductDetailPage() {
  const params = useParams();
  const productId = params.id as string;

  const { data, error, isLoading, mutate } = useSWR<ProductDetailData>(
    `/api/product/${productId}`,
    fetcher,
    { refreshInterval: 30000 }
  );

  if (isLoading) {
    return <LoadingSpinner message="Loading product details..." />;
  }

  if (error || !data) {
    return (
      <ErrorDisplay
        message={error?.message || 'Failed to load product details.'}
        onRetry={() => mutate()}
      />
    );
  }

  const { product, latestSnapshot, reviewVelocity, rank30dAvg, history, siblings } = data;

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link
          href="/leaderboard"
          className="flex items-center gap-1.5 text-sm text-[#6e6e73] hover:text-[#1d1d1f] transition-colors"
        >
          <ArrowLeft size={16} />
          Back
        </Link>
      </div>

      <div className="flex items-start gap-6 mb-6">
        {product.image_url_primary && (
          <img
            src={product.image_url_primary}
            alt={product.name}
            className="w-24 h-24 rounded-2xl object-cover bg-[#f5f5f7] border border-[#d2d2d7] flex-shrink-0"
          />
        )}
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-semibold text-[#1d1d1f] tracking-[-0.02em]">{product.name}</h1>
          <p className="text-sm text-[#6e6e73] mt-1">{product.brand_name}</p>
          <a
            href={product.product_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-[#0071e3] hover:text-[#0066cc] mt-2 transition-colors"
          >
            View on retailer site
            <ExternalLink size={12} />
          </a>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#d2d2d7] p-6 mb-6">
        <h2 className="text-xs font-semibold text-[#6e6e73] uppercase tracking-wider mb-4">
          Product Details
        </h2>
        <ProductMeta
          product={product}
          snapshot={latestSnapshot}
          reviewVelocity={reviewVelocity}
          rank30dAvg={rank30dAvg}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-2xl border border-[#d2d2d7] p-6">
          <h2 className="text-xs font-semibold text-[#6e6e73] uppercase tracking-wider mb-4">
            Rank History (90 days)
          </h2>
          <RankHistoryChart data={history} />
        </div>

        <div className="bg-white rounded-2xl border border-[#d2d2d7] p-6">
          <h2 className="text-xs font-semibold text-[#6e6e73] uppercase tracking-wider mb-4">
            Price History (90 days)
          </h2>
          <PriceHistoryChart data={history} />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#d2d2d7] p-6 mb-6">
        <h2 className="text-xs font-semibold text-[#6e6e73] uppercase tracking-wider mb-4">
          Review Velocity
        </h2>
        <ReviewVelocityChart data={history} />
      </div>

      <div className="bg-white rounded-2xl border border-[#d2d2d7] p-6">
        <h2 className="text-xs font-semibold text-[#6e6e73] uppercase tracking-wider mb-4">
          Variant Siblings (Same Brand &amp; Category)
        </h2>
        <VariantSiblings data={siblings} currentProductId={parseInt(productId, 10)} />
      </div>
    </div>
  );
}
