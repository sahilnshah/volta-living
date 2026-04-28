'use client';

import { useEffect, useCallback } from 'react';
import { X, Star, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import useSWR from 'swr';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { EmptyState } from '@/components/shared/EmptyState';
import type { RankDelta, PriceTier, StyleTag } from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface CellDrilldownProps {
  styleTag: StyleTag;
  priceTier: PriceTier;
  platform?: string;
  categoryL2?: string;
  onClose: () => void;
}

export function CellDrilldown({
  styleTag,
  priceTier,
  platform,
  categoryL2,
  onClose,
}: CellDrilldownProps) {
  const params = new URLSearchParams({
    drilldown: 'true',
    style_tag: styleTag,
    price_tier: priceTier,
  });
  if (platform) params.set('platform', platform);
  if (categoryL2) params.set('category_l2', categoryL2);

  const { data, isLoading } = useSWR<{ data: RankDelta[] }>(
    `/api/whitespace?${params.toString()}`,
    fetcher
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    },
    [onClose]
  );

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-semibold text-[#1d1d1f]">{styleTag}</h2>
            <p className="text-sm text-[#6e6e73] mt-0.5">
              Price Tier: {priceTier}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#f5f5f7] text-[#6e6e73] hover:text-[#1d1d1f] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {isLoading && <LoadingSpinner message="Loading products..." />}

        {data && data.data.length === 0 && (
          <EmptyState message="No products in this cell" />
        )}

        {data && data.data.length > 0 && (
          <div className="space-y-3 max-h-[60vh] overflow-y-auto">
            {data.data.map((product) => (
              <div
                key={product.product_id}
                className="flex items-center gap-4 p-3 rounded-xl bg-[#f5f5f7] hover:bg-[#e8e8ed] transition-colors border border-[#d2d2d7]"
              >
                {product.image_url_primary && (
                  <img
                    src={product.image_url_primary}
                    alt={product.name}
                    className="w-14 h-14 rounded-lg object-cover bg-white flex-shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <Link
                    href={`/product/${product.product_id_fk}`}
                    className="text-sm font-medium text-[#1d1d1f] hover:text-[#0071e3] transition-colors truncate block"
                  >
                    {product.name}
                  </Link>
                  <p className="text-xs text-[#6e6e73] mt-0.5">
                    {product.brand_name} &middot; {product.platform_name}
                  </p>
                  <div className="flex items-center gap-3 mt-1.5">
                    {product.price_current !== null && (
                      <span className="text-xs font-medium text-[#1d1d1f]">
                        {'\u00a3'}{product.price_current.toFixed(0)}
                      </span>
                    )}
                    {product.rank_current !== null && (
                      <span className="text-xs text-[#6e6e73]">
                        Rank #{product.rank_current}
                      </span>
                    )}
                    {product.review_rating !== null && (
                      <span className="flex items-center gap-0.5 text-xs text-[#6e6e73]">
                        <Star size={11} className="text-[#ff9f0a] fill-[#ff9f0a]" />
                        {product.review_rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
                <Link
                  href={`/product/${product.product_id_fk}`}
                  className="flex-shrink-0 p-2 rounded-lg hover:bg-white text-[#86868b] hover:text-[#0071e3] transition-colors"
                >
                  <ExternalLink size={14} />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
