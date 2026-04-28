'use client';

import { useState, useMemo, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import useSWR from 'swr';
import { ExternalLink, Grid3x3, List } from 'lucide-react';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorDisplay } from '@/components/shared/ErrorBoundary';
import { EmptyState } from '@/components/shared/EmptyState';
import type { FableroomResponse, FableroomProduct, DeliveryBadge } from '@/lib/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

type DeliveryFilter = DeliveryBadge | 'all';
type ViewMode = 'grid' | 'list';

const DELIVERY_OPTIONS: { value: DeliveryFilter; label: string }[] = [
  { value: 'Ready to Ship', label: 'Ready to Ship' },
  { value: 'Pre-Order', label: 'Pre-Order' },
  { value: 'Standard', label: 'Standard' },
  { value: 'all', label: 'All' },
];

const BADGE_COLORS: Record<string, string> = {
  'Ready to Ship': 'bg-green-50 text-green-700 border-green-200',
  'Pre-Order': 'bg-amber-50 text-amber-700 border-amber-200',
  'Standard': 'bg-blue-50 text-blue-700 border-blue-200',
};

const TIER_COLORS: Record<string, string> = {
  LOW: 'text-[#34c759]',
  MID: 'text-[#0071e3]',
  HIGH: 'text-[#ff9f0a]',
  PREMIUM: 'text-purple-600',
};

function ProductCard({ product }: { product: FableroomProduct }) {
  return (
    <a
      key={product.product_id_fk}
      href={product.product_url}
      target="_blank"
      rel="noopener noreferrer"
      className="group bg-white rounded-2xl border border-[#d2d2d7] hover:border-[#0071e3]/40 transition-all duration-200 overflow-hidden flex flex-col shadow-sm hover:shadow-md"
    >
      <div className="aspect-square bg-[#f5f5f7] relative overflow-hidden">
        {product.image_url_primary ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image_url_primary}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[#86868b]">
            <span className="text-xs">No image</span>
          </div>
        )}
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <ExternalLink size={16} className="text-[#1d1d1f] drop-shadow-lg" />
        </div>
      </div>

      <div className="p-3 flex flex-col gap-2 flex-1">
        <h3 className="text-sm font-medium text-[#1d1d1f] line-clamp-2 leading-tight">
          {product.name}
        </h3>

        <div className="flex items-center justify-between mt-auto">
          <span className={`text-base font-bold ${TIER_COLORS[product.price_tier ?? ''] ?? 'text-[#1d1d1f]'}`}>
            {product.price_current !== null
              ? `\u00a3${product.price_current.toFixed(2)}`
              : '\u2014'}
          </span>
          {product.price_tier && (
            <span className="text-[10px] text-[#86868b] uppercase tracking-wide">
              {product.price_tier}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex px-2 py-0.5 text-[10px] font-medium rounded-full bg-[#f5f5f7] text-[#6e6e73] border border-[#d2d2d7]">
            {product.category_l2}
          </span>
          {product.delivery_badge && (
            <span className={`inline-flex px-2 py-0.5 text-[10px] font-medium rounded-full border ${BADGE_COLORS[product.delivery_badge] ?? 'bg-[#f5f5f7] text-[#6e6e73] border-[#d2d2d7]'}`}>
              {product.delivery_badge}
            </span>
          )}
        </div>
      </div>
    </a>
  );
}

function ProductListRow({ product }: { product: FableroomProduct }) {
  return (
    <a
      href={product.product_url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center gap-4 px-4 py-3 bg-white border border-[#d2d2d7] rounded-xl hover:border-[#0071e3]/40 transition-all duration-200"
    >
      <div className="w-10 h-10 flex-shrink-0 rounded-lg overflow-hidden bg-[#f5f5f7]">
        {product.image_url_primary ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image_url_primary}
            alt={product.name}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[#86868b]">
            <span className="text-[8px]">N/A</span>
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <span className="text-sm text-[#1d1d1f] truncate block group-hover:text-[#0071e3] transition-colors">
          {product.name}
        </span>
      </div>

      <span className="text-xs text-[#6e6e73] flex-shrink-0 w-28 text-left hidden sm:block">
        {product.category_l2}
      </span>

      <span className={`text-sm font-semibold flex-shrink-0 w-20 text-right ${TIER_COLORS[product.price_tier ?? ''] ?? 'text-[#1d1d1f]'}`}>
        {product.price_current !== null
          ? `\u00a3${product.price_current.toFixed(2)}`
          : '\u2014'}
      </span>

      <div className="flex-shrink-0 w-28 text-right hidden md:block">
        {product.delivery_badge ? (
          <span className={`inline-flex px-2 py-0.5 text-[10px] font-medium rounded-full border ${BADGE_COLORS[product.delivery_badge] ?? 'bg-[#f5f5f7] text-[#6e6e73] border-[#d2d2d7]'}`}>
            {product.delivery_badge}
          </span>
        ) : (
          <span className="text-xs text-[#86868b]">&mdash;</span>
        )}
      </div>

      <ExternalLink size={14} className="text-[#86868b] opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
    </a>
  );
}

function FableroomContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const viewFromUrl = searchParams.get('view');
  const initialView: ViewMode = viewFromUrl === 'list' ? 'list' : 'grid';

  const [delivery, setDelivery] = useState<DeliveryFilter>('Ready to Ship');
  const [category, setCategory] = useState<string>('');
  const [view, setView] = useState<ViewMode>(initialView);

  const updateView = useCallback((newView: ViewMode) => {
    setView(newView);
    const params = new URLSearchParams(searchParams.toString());
    params.set('view', newView);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [searchParams, router, pathname]);

  const apiUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.set('delivery', delivery);
    if (category) {
      params.set('category', category);
    }
    return `/api/fableroom?${params.toString()}`;
  }, [delivery, category]);

  const { data, error, isLoading, mutate } = useSWR<FableroomResponse>(
    apiUrl,
    fetcher,
    { refreshInterval: 30000 }
  );

  const title = delivery === 'all'
    ? 'Fableroom — All Products'
    : `Fableroom — ${delivery}`;

  return (
    <div>
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[#1d1d1f] tracking-[-0.02em]">{title}</h1>
          <p className="text-sm text-[#6e6e73] mt-1">
            Browse Fableroom products by delivery status
          </p>
        </div>

        <div className="flex items-center gap-1 bg-white border border-[#d2d2d7] rounded-lg p-1">
          <button
            onClick={() => updateView('grid')}
            className={`p-1.5 rounded transition-colors ${
              view === 'grid'
                ? 'bg-[#0071e3] text-white'
                : 'text-[#6e6e73] hover:text-[#1d1d1f] hover:bg-[#f5f5f7]'
            }`}
            title="Grid view"
          >
            <Grid3x3 size={16} />
          </button>
          <button
            onClick={() => updateView('list')}
            className={`p-1.5 rounded transition-colors ${
              view === 'list'
                ? 'bg-[#0071e3] text-white'
                : 'text-[#6e6e73] hover:text-[#1d1d1f] hover:bg-[#f5f5f7]'
            }`}
            title="List view"
          >
            <List size={16} />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 mb-5">
        <div className="flex items-center gap-1">
          <span className="text-xs text-[#6e6e73] mr-2">Delivery</span>
          {DELIVERY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setDelivery(opt.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors ${
                delivery === opt.value
                  ? 'bg-[#0071e3] text-white'
                  : 'bg-white text-[#6e6e73] hover:text-[#1d1d1f] border border-[#d2d2d7] hover:bg-[#f5f5f7]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {data?.categories && data.categories.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#6e6e73]">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-white text-[#1d1d1f] border border-[#d2d2d7] hover:bg-[#f5f5f7] transition-colors appearance-none cursor-pointer pr-8"
            >
              <option value="">All Categories</option>
              {data.categories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        )}

        {data && (
          <div className="ml-auto">
            <span className="text-xs text-[#6e6e73]">
              {data.total} product{data.total !== 1 ? 's' : ''}
            </span>
          </div>
        )}
      </div>

      {isLoading && <LoadingSpinner message="Loading Fableroom products..." />}
      {error && (
        <ErrorDisplay
          message="Failed to load Fableroom product data."
          onRetry={() => mutate()}
        />
      )}
      {data && data.data.length === 0 && (
        <EmptyState
          message="No products found"
          description="No Fableroom products match the current filters."
        />
      )}

      {data && data.data.length > 0 && view === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {data.data.map((product) => (
            <ProductCard key={product.product_id_fk} product={product} />
          ))}
        </div>
      )}

      {data && data.data.length > 0 && view === 'list' && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-4 px-4 py-2 text-[10px] uppercase tracking-wider text-[#86868b] font-medium">
            <span className="w-10 flex-shrink-0">Image</span>
            <span className="flex-1">Name</span>
            <span className="w-28 text-left hidden sm:block">Category</span>
            <span className="w-20 text-right">Price</span>
            <span className="w-28 text-right hidden md:block">Delivery</span>
            <span className="w-3.5 flex-shrink-0" />
          </div>
          {data.data.map((product) => (
            <ProductListRow key={product.product_id_fk} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function FableroomPage() {
  return (
    <Suspense fallback={<LoadingSpinner message="Loading Fableroom products..." />}>
      <FableroomContent />
    </Suspense>
  );
}
