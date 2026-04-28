'use client';

import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import { ChartCard } from './ChartCard';
import {
  PLATFORM_COLORS,
  PLATFORM_LABELS,
  getAxisColor,
  getGridColor,
  getTooltipStyle,
} from './chart-utils';
import type { PivotRow } from '@/lib/types';

interface AvgPriceByCategoryChartProps {
  readonly data: readonly PivotRow[];
  readonly isDark: boolean;
}

interface CategoryPlatformAvg {
  readonly category: string;
  readonly wayfair_uk: number | null;
  readonly amazon_uk: number | null;
  readonly fableroom: number | null;
}

function buildCategoryPriceData(rows: readonly PivotRow[]): CategoryPlatformAvg[] {
  const grouped: Record<string, Record<string, { sum: number; count: number }>> = {};

  for (const row of rows) {
    if (row.price_current === null) {
      continue;
    }
    const cat = row.category_l2;
    const platform = row.platform_name;

    if (!grouped[cat]) {
      grouped[cat] = {};
    }
    if (!grouped[cat][platform]) {
      grouped[cat][platform] = { sum: 0, count: 0 };
    }
    grouped[cat][platform] = {
      sum: grouped[cat][platform].sum + row.price_current,
      count: grouped[cat][platform].count + 1,
    };
  }

  return Object.entries(grouped)
    .map(([category, platforms]) => ({
      category,
      wayfair_uk: platforms.wayfair_uk
        ? platforms.wayfair_uk.sum / platforms.wayfair_uk.count
        : null,
      amazon_uk: platforms.amazon_uk
        ? platforms.amazon_uk.sum / platforms.amazon_uk.count
        : null,
      fableroom: platforms.fableroom
        ? platforms.fableroom.sum / platforms.fableroom.count
        : null,
    }))
    .sort((a, b) => a.category.localeCompare(b.category));
}

export function AvgPriceByCategoryChart({ data, isDark }: AvgPriceByCategoryChartProps) {
  const axisColor = getAxisColor(isDark);
  const gridColor = getGridColor(isDark);
  const tooltipStyle = getTooltipStyle(isDark);

  const chartData = useMemo(() => buildCategoryPriceData(data), [data]);

  const platforms = Object.keys(PLATFORM_COLORS) as Array<keyof typeof PLATFORM_COLORS>;

  return (
    <ChartCard
      title="Avg Price by Category & Platform"
      subtitle="Price positioning differences across platforms per category"
      isDark={isDark}
    >
      <ResponsiveContainer width="100%" height={240}>
        <BarChart
          data={chartData as CategoryPlatformAvg[]}
          margin={{ top: 8, right: 12, bottom: 4, left: -8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
          <XAxis
            dataKey="category"
            tick={{ fontSize: 10, fill: axisColor }}
            axisLine={false}
            tickLine={false}
            interval={0}
            angle={-20}
            textAnchor="end"
            height={50}
          />
          <YAxis
            tick={{ fontSize: 11, fill: axisColor }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `\u00a3${v}`}
          />
          <Tooltip
            {...tooltipStyle}
            formatter={(value) => [`\u00a3${Number(value).toFixed(2)}`, '']}
          />
          <Legend wrapperStyle={{ fontSize: 11, color: axisColor }} />
          {platforms.map((platform) => (
            <Bar
              key={platform}
              dataKey={platform}
              name={PLATFORM_LABELS[platform] ?? platform}
              fill={PLATFORM_COLORS[platform]}
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
