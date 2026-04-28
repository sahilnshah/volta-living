'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createColumnHelper } from '@tanstack/react-table';
import { DataTable } from '@/components/shared/DataTable';
import type { OOSEvent } from '@/lib/types';

const columnHelper = createColumnHelper<OOSEvent>();

interface OOSAlertTableProps {
  data: OOSEvent[];
}

export function OOSAlertTable({ data }: OOSAlertTableProps) {
  const router = useRouter();

  const columns = useMemo(
    () => [
      columnHelper.accessor('product_name', {
        header: 'Product',
        cell: (info) => (
          <div className="max-w-[250px]">
            <p className="text-sm font-medium text-[#1d1d1f] truncate">
              {info.getValue()}
            </p>
            <p className="text-xs text-[#86868b] mt-0.5">
              {info.row.original.brand_name}
            </p>
          </div>
        ),
        size: 250,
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
        size: 140,
      }),
      columnHelper.accessor('rank_current', {
        header: 'Last Rank',
        cell: (info) => (
          <span className="text-sm font-mono">
            {info.getValue() ?? '-'}
          </span>
        ),
        size: 80,
      }),
      columnHelper.accessor('price_current', {
        header: 'Price',
        cell: (info) => {
          const val = info.getValue();
          return (
            <span className="text-sm">
              {val !== null ? `\u00a3${val.toFixed(0)}` : '-'}
            </span>
          );
        },
        size: 80,
      }),
      columnHelper.accessor('detected_at', {
        header: 'Detected',
        cell: (info) => (
          <span className="text-xs text-[#6e6e73]">
            {new Date(info.getValue()).toLocaleString('en-GB', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        ),
        size: 120,
      }),
      columnHelper.accessor('duration_hours', {
        header: 'Duration',
        cell: (info) => {
          const hours = info.getValue();
          if (hours === null) return <span className="text-[#86868b] text-xs">-</span>;
          if (hours < 1) return <span className="text-xs">{Math.round(hours * 60)}m</span>;
          if (hours < 24) return <span className="text-xs">{hours.toFixed(1)}h</span>;
          return <span className="text-xs">{(hours / 24).toFixed(1)}d</span>;
        },
        size: 80,
      }),
      columnHelper.display({
        id: 'status',
        header: 'Status',
        cell: (info) => {
          const resolved = info.row.original.resolved_at !== null;
          return (
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                resolved
                  ? 'bg-green-50 text-green-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {resolved ? 'Resolved' : 'Active'}
            </span>
          );
        },
        size: 80,
      }),
    ],
    []
  );

  return (
    <DataTable
      data={data}
      columns={columns}
      onRowClick={(row) => router.push(`/product/${row.product_id_fk}`)}
    />
  );
}
