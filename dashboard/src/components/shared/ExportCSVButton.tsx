'use client';

import { Download } from 'lucide-react';
import { useCallback } from 'react';

interface ExportCSVButtonProps<T extends object = Record<string, unknown>> {
  data: T[];
  filename: string;
  columns?: { key: string; label: string }[];
}

export function ExportCSVButton<T extends object>({ data, filename, columns }: ExportCSVButtonProps<T>) {
  const handleExport = useCallback(() => {
    if (data.length === 0) return;

    const rows = data as unknown as Record<string, unknown>[];
    const cols = columns ?? Object.keys(rows[0]).map((key) => ({ key, label: key }));

    const header = cols.map((c) => c.label).join(',');
    const csvRows = rows.map((row) =>
      cols
        .map((c) => {
          const val = row[c.key];
          if (val === null || val === undefined) return '';
          const str = String(val);
          if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        })
        .join(',')
    );

    const csv = [header, ...csvRows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }, [data, filename, columns]);

  return (
    <button
      onClick={handleExport}
      disabled={data.length === 0}
      className="pill pill-sm"
      style={{
        background: 'var(--text-ink)',
        color: 'white',
        opacity: data.length === 0 ? 0.4 : 1,
        gap: '6px',
      }}
    >
      <Download size={14} />
      Export CSV
    </button>
  );
}
