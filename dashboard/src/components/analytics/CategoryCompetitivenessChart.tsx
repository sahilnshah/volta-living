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
  Cell,
} from 'recharts';
import { ChartCard } from './ChartCard';
import {
  getAxisColor,
  getGridColor,
  getTooltipStyle,
} from './chart-utils';
import type { PivotRow } from '@/lib/types';

interface CategoryCompetitivenessChartProps {
  readonly data: readonly PivotRow[];
  readonly isDark: boolean;
}

interface CategoryDatum {
  readonly category: string;
  readonly count: number;
  readonly avgRating: number;
  readonly fill: string;
}

function interpolateColor(ratio: number, isDark: boolean): string {
  // Low rating = lighter / faded, high rating = darker / vivid
  if (isDark) {
    // dark mode: light-to-bright blue
    const r = Math.round(40 + (37 - 40) * ratio);
    const g = Math.round(80 + (99 - 80) * ratio);
    const b = Math.round(120 + (235 - 120) * ratio);
    return `rgb(${r}, ${g}, ${b})`;
  }
  // light mode: pale blue to deep blue
  const r = Math.round(190 + (30 - 190) * ratio);
  const g = Math.round(210 + (64 - 210) * ratio);
  const b = Math.round(240 + (175 - 240) * ratio);
  return `rgb(${r}, ${g}, ${b})`;
}

function buildCategoryData(
  rows: readonly PivotRow[],
  isDark: boolean
): CategoryDatum[] {
  const grouped: Record<string, { count: number; ratingSum: number; ratingCount: number }> = {};

  for (const row of rows) {
    const cat = row.category_l2;
    if (!grouped[cat]) {
      grouped[cat] = { count: 0, ratingSum: 0, ratingCount: 0 };
    }
    grouped[cat] = {
      count: grouped[cat].count + 1,
      ratingSum: grouped[cat].ratingSum + (row.review_rating ?? 0),
      ratingCount: grouped[cat].ratingCount + (row.review_rating !== null ? 1 : 0),
    };
  }

  const entries = Object.entries(grouped).map(([category, stats]) => ({
    category,
    count: stats.count,
    avgRating: stats.ratingCount > 0 ? stats.ratingSum / stats.ratingCount : 0,
  }));

  // Compute min/max rating for color scaling
  const ratings = entries.map((e) => e.avgRating).filter((r) => r > 0);
  const minRating = ratings.length > 0 ? Math.min(...ratings) : 0;
  const maxRating = ratings.length > 0 ? Math.max(...ratings) : 5;
  const ratingRange = maxRating - minRating || 1;

  return entries
    .map((entry) => {
      const ratio = entry.avgRating > 0
        ? (entry.avgRating - minRating) / ratingRange
        : 0;
      return {
        ...entry,
        fill: interpolateColor(ratio, isDark),
      };
    })
    .sort((a, b) => b.count - a.count);
}

export function CategoryCompetitivenessChart({ data, isDark }: CategoryCompetitivenessChartProps) {
  const axisColor = getAxisColor(isDark);
  const gridColor = getGridColor(isDark);
  const tooltipStyle = getTooltipStyle(isDark);

  const chartData = useMemo(() => buildCategoryData(data, isDark), [data, isDark]);

  return (
    <ChartCard
      title="Category Competitiveness"
      subtitle="Bar height = product count, color intensity = average rating (darker = higher rated)"
      isDark={isDark}
    >
      <ResponsiveContainer width="100%" height={240}>
        <BarChart
          data={chartData as CategoryDatum[]}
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
            allowDecimals={false}
          />
          <Tooltip
            cursor={tooltipStyle.cursor}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) {
                return null;
              }
              const item = payload[0].payload as CategoryDatum;
              return (
                <div style={{ ...tooltipStyle.contentStyle, padding: 10 }}>
                  <p style={{ fontWeight: 600, marginBottom: 2 }}>{item.category}</p>
                  <p>{item.count} products</p>
                  <p>Avg rating: {item.avgRating.toFixed(1)}</p>
                </div>
              );
            }}
          />
          <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48}>
            {(chartData as CategoryDatum[]).map((entry) => (
              <Cell key={entry.category} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
