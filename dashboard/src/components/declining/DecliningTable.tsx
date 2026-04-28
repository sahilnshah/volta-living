'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createColumnHelper } from '@tanstack/react-table';
import { TrendingDown, Star } from 'lucide-react';
import { DataTable } from '@/components/shared/DataTable';
import { PriceTierBadge } from '@/components/leaderboard/PriceTierBadge';
import type { DecliningProduct } from '@/lib/types';

const columnHelper = createColumnHelper<DecliningProduct>();

interface DecliningTableProps {
  data: DecliningProduct[];
}

export function DecliningTable({ data }: DecliningTableProps) {
  const router = useRouter();

  const columns = useMemo(
    () => [
      columnHelper.accessor('rank_current', {
        header: 'Rank',
        cell: (info) => (
          <span className="font-mono text-sm font-medium">
            {info.getValue() ?? '-'}
          </span>
        ),
        size: 60,
      }),
      columnHelper.accessor('rank_delta_7d', {
        header: '7d Change',
        cell: (info) => {
          const val = info.getValue();
          if (val === null) return <span className="text-[#86868b] text-xs">-</span>;
          return (
            <span className={`text-sm font-mono ${val < 0 ? 'text-[#ff3b30]' : val > 0 ? 'text-[#34c759]' : 'text-[#86868b]'}`}>
              {val > 0 ? '+' : ''}{val}
            </span>
          );
        },
        size: 80,
      }),
      columnHelper.accessor('name', {
        header: 'Product',
        cell: (info) => (
          <div className="max-w-[280px]">
            <p className="text-sm font-medium text-[#1d1d1f] truncate">
              {info.getValue()}
            </p>
            <p className="text-xs text-[#86868b] mt-0.5">
              {info.row.original.brand_name}
            </p>
          </div>
        ),
        size: 280,
      }),
      columnHelper.accessor('platform_name', {
        header: 'Platform',
        cell: (info) => (
          <span className="text-sm text-[#6e6e73]">{info.getValue()}</span>
        ),
        size: 100,
      }),
      columnHelper.accessor('category_l2', {
        header: 'Category',
        cell: (info) => (
          <span className="text-sm text-[#6e6e73]">{info.getValue()}</span>
        ),
        size: 130,
      }),
      columnHelper.display({
        id: 'price',
        header: 'Price',
        cell: (info) => (
          <PriceTierBadge
            price={info.row.original.price_current}
            tier={info.row.original.price_tier}
          />
        ),
        size: 110,
      }),
      columnHelper.accessor('rank_30d_avg', {
        header: '30d Avg',
        cell: (info) => {
          const val = info.getValue();
          return (
            <span className="text-sm font-mono text-[#6e6e73]">
              {val !== null ? val.toFixed(1) : '-'}
            </span>
          );
        },
        size: 80,
      }),
      columnHelper.accessor('review_velocity_30d', {
        header: 'Rev. Velocity',
        cell: (info) => {
          const val = info.getValue();
          if (val === null) return <span className="text-[#86868b] text-xs">-</span>;
          return (
            <span className={`flex items-center gap-1 text-sm font-mono ${val < 0 ? 'text-[#ff3b30]' : 'text-[#6e6e73]'}`}>
              {val < 0 && <TrendingDown size={13} />}
              {val > 0 ? '+' : ''}{val.toFixed(1)}/mo
            </span>
          );
        },
        size: 110,
      }),
    ],
    []
  );

  return (
    <DataTable
      data={data}
      columns={columns}
      onRowClick={(row) => router.push(`/product/${row.product_id_fk}`)}
      initialSorting={[{ id: 'review_velocity_30d', desc: false }]}
    />
  );
}
