'use client';

import Link from 'next/link';
import { Star } from 'lucide-react';
import { RankDeltaBadge } from '@/components/leaderboard/RankDeltaBadge';
import type { RankDelta } from '@/lib/types';

interface VariantSiblingsProps {
  data: RankDelta[];
  currentProductId: number | string;
}

export function VariantSiblings({ data, currentProductId }: VariantSiblingsProps) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center py-8 text-[#86868b] text-sm">
        No variant siblings found
      </div>
    );
  }

  return (
    <div className="table-container rounded-xl border border-[#d2d2d7] overflow-hidden">
      <table>
        <thead>
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-[#6e6e73] uppercase tracking-wider bg-[#f5f5f7] border-b border-[#d2d2d7]">
              Rank
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-[#6e6e73] uppercase tracking-wider bg-[#f5f5f7] border-b border-[#d2d2d7]">
              Delta
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-[#6e6e73] uppercase tracking-wider bg-[#f5f5f7] border-b border-[#d2d2d7]">
              Product
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-[#6e6e73] uppercase tracking-wider bg-[#f5f5f7] border-b border-[#d2d2d7]">
              Price
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-[#6e6e73] uppercase tracking-wider bg-[#f5f5f7] border-b border-[#d2d2d7]">
              Rating
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-[#6e6e73] uppercase tracking-wider bg-[#f5f5f7] border-b border-[#d2d2d7]">
              Reviews
            </th>
          </tr>
        </thead>
        <tbody>
          {data.map((sibling) => (
            <tr
              key={sibling.product_id}
              className={`hover:bg-[#f5f5f7]/50 ${
                String(sibling.product_id) === String(currentProductId) ? 'bg-blue-50/50' : ''
              }`}
            >
              <td className="px-4 py-3 text-sm font-mono border-b border-[#d2d2d7]/50">
                {sibling.rank_current ?? '-'}
              </td>
              <td className="px-4 py-3 border-b border-[#d2d2d7]/50">
                <RankDeltaBadge
                  delta={sibling.rank_delta_7d}
                  rank7dAgo={sibling.rank_7d_ago}
                />
              </td>
              <td className="px-4 py-3 border-b border-[#d2d2d7]/50">
                <Link
                  href={`/product/${sibling.product_id_fk}`}
                  className="text-sm text-[#1d1d1f] hover:text-[#0071e3] transition-colors truncate block max-w-[280px]"
                >
                  {sibling.name}
                </Link>
              </td>
              <td className="px-4 py-3 text-sm border-b border-[#d2d2d7]/50">
                {sibling.price_current !== null
                  ? `\u00a3${sibling.price_current.toFixed(0)}`
                  : '-'}
              </td>
              <td className="px-4 py-3 border-b border-[#d2d2d7]/50">
                {sibling.review_rating !== null ? (
                  <span className="flex items-center gap-1 text-sm">
                    <Star size={12} className="text-[#ff9f0a] fill-[#ff9f0a]" />
                    {sibling.review_rating.toFixed(1)}
                  </span>
                ) : (
                  <span className="text-[#86868b] text-xs">N/A</span>
                )}
              </td>
              <td className="px-4 py-3 text-sm font-mono border-b border-[#d2d2d7]/50">
                {sibling.review_count?.toLocaleString() ?? '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
