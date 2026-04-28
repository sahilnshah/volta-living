'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useCallback } from 'react';
import { X } from 'lucide-react';
import { PLATFORMS, PRICE_TIERS, STYLE_TAGS, PRICE_TIER_RANGES } from '@/lib/types';
import type { PriceTier } from '@/lib/types';
import useSWR from 'swr';
import type { CategoryOption } from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function FilterBar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const platform = searchParams.get('platform') || '';
  const categoryL2 = searchParams.get('category_l2') || '';
  const priceTier = searchParams.get('price_tier') || '';
  const styleTag = searchParams.get('style_tag') || '';
  const excludeSponsored = searchParams.get('exclude_sponsored') === 'true';

  const { data: categories } = useSWR<CategoryOption[]>('/api/categories', fetcher);

  const updateParam = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      router.push(`${pathname}?${params.toString()}`);
    },
    [router, pathname, searchParams]
  );

  const resetFilters = useCallback(() => {
    router.push(pathname);
  }, [router, pathname]);

  const hasFilters = platform || categoryL2 || priceTier || styleTag || excludeSponsored;

  return (
    <div className="flex flex-wrap items-center gap-2.5 mb-6">
      <select value={platform} onChange={(e) => updateParam('platform', e.target.value)} className="select-refined">
        <option value="">All Platforms</option>
        {PLATFORMS.map((p) => (
          <option key={p.value} value={p.value}>{p.label}</option>
        ))}
      </select>

      <select value={categoryL2} onChange={(e) => updateParam('category_l2', e.target.value)} className="select-refined">
        <option value="">All Categories</option>
        {(categories ?? []).map((c) => (
          <option key={c.category_id} value={c.category_l2}>{c.category_l2}</option>
        ))}
      </select>

      <select value={priceTier} onChange={(e) => updateParam('price_tier', e.target.value)} className="select-refined">
        <option value="">All Prices</option>
        {PRICE_TIERS.map((pt) => (
          <option key={pt} value={pt}>{pt} ({PRICE_TIER_RANGES[pt as PriceTier]})</option>
        ))}
      </select>

      <select value={styleTag} onChange={(e) => updateParam('style_tag', e.target.value)} className="select-refined">
        <option value="">All Styles</option>
        {STYLE_TAGS.map((st) => (
          <option key={st} value={st}>{st}</option>
        ))}
      </select>

      <button
        onClick={() => updateParam('exclude_sponsored', excludeSponsored ? '' : 'true')}
        className="pill pill-sm"
        style={{
          background: excludeSponsored ? 'var(--text-ink)' : 'transparent',
          color: excludeSponsored ? 'white' : 'var(--text-tertiary)',
          border: excludeSponsored ? 'none' : '1px solid var(--border-soft)',
        }}
      >
        {excludeSponsored ? '✓ ' : ''}No Sponsored
      </button>

      {hasFilters && (
        <button onClick={resetFilters} className="pill pill-sm pill-inactive flex items-center gap-1">
          <X size={12} />
          Clear
        </button>
      )}
    </div>
  );
}
