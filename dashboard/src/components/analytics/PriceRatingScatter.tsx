'use client';

import { useMemo } from 'react';
import {
  ScatterChart,
  Scatter,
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

interface PriceRatingScatterProps {
  readonly data: readonly PivotRow[];
  readonly isDark: boolean;
}

interface ScatterPoint {
  readonly x: number;
  readonly y: number;
  readonly name: string;
  readonly platform: string;
}

function buildScatterData(rows: readonly PivotRow[]): Record<string, ScatterPoint[]> {
  const byPlatform: Record<string, ScatterPoint[]> = {};

  for (const row of rows) {
    if (row.price_current === null || row.review_rating === null) {
      continue;
    }
    const platform = row.platform_name;
    const point: ScatterPoint = {
      x: row.price_current,
      y: row.review_rating,
      name: row.name,
      platform,
    };

    const existing = byPlatform[platform] ?? [];
    byPlatform[platform] = [...existing, point];
  }

  return byPlatform;
}

function CustomTooltip({
  active,
  payload,
  isDark,
}: {
  active?: boolean;
  payload?: Array<{ payload: ScatterPoint }>;
  isDark: boolean;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const point = payload[0].payload;
  const style = getTooltipStyle(isDark);
  return (
    <div style={{ ...style.contentStyle, padding: 10 }}>
      <p style={{ fontWeight: 600, marginBottom: 2 }}>{point.name}</p>
      <p>{PLATFORM_LABELS[point.platform] ?? point.platform}</p>
      <p>Price: {'\u00a3'}{point.x.toFixed(2)}</p>
      <p>Rating: {point.y.toFixed(1)}</p>
    </div>
  );
}

export function PriceRatingScatter({ data, isDark }: PriceRatingScatterProps) {
  const axisColor = getAxisColor(isDark);
  const gridColor = getGridColor(isDark);

  const scatterData = useMemo(() => buildScatterData(data), [data]);

  const platforms = Object.keys(PLATFORM_COLORS) as Array<keyof typeof PLATFORM_COLORS>;

  return (
    <ChartCard
      title="Price vs Rating"
      subtitle="Underpriced high-rated products sit in the top-left"
      isDark={isDark}
    >
      <ResponsiveContainer width="100%" height={280}>
        <ScatterChart margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis
            type="number"
            dataKey="x"
            name="Price"
            tick={{ fontSize: 11, fill: axisColor }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `\u00a3${v}`}
          />
          <YAxis
            type="number"
            dataKey="y"
            name="Rating"
            domain={[0, 5]}
            tick={{ fontSize: 11, fill: axisColor }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={<CustomTooltip isDark={isDark} />}
          />
          <Legend
            wrapperStyle={{ fontSize: 11, color: axisColor }}
          />
          {platforms.map((platform) => {
            const points = scatterData[platform];
            if (!points || points.length === 0) {
              return null;
            }
            return (
              <Scatter
                key={platform}
                name={PLATFORM_LABELS[platform] ?? platform}
                data={points as ScatterPoint[]}
                fill={PLATFORM_COLORS[platform]}
                opacity={0.7}
              />
            );
          })}
        </ScatterChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
