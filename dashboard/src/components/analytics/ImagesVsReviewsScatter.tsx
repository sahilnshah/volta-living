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

interface ImagesVsReviewsScatterProps {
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
    if (row.image_count === null || row.review_count === null) {
      continue;
    }
    const platform = row.platform_name;
    const point: ScatterPoint = {
      x: row.image_count,
      y: row.review_count,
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
      <p>Images: {point.x}</p>
      <p>Reviews: {point.y.toLocaleString()}</p>
    </div>
  );
}

export function ImagesVsReviewsScatter({ data, isDark }: ImagesVsReviewsScatterProps) {
  const axisColor = getAxisColor(isDark);
  const gridColor = getGridColor(isDark);

  const scatterData = useMemo(() => buildScatterData(data), [data]);

  const platforms = Object.keys(PLATFORM_COLORS) as Array<keyof typeof PLATFORM_COLORS>;

  return (
    <ChartCard
      title="Image Count vs Review Count"
      subtitle="Correlation between listing quality and customer engagement"
      isDark={isDark}
    >
      <ResponsiveContainer width="100%" height={280}>
        <ScatterChart margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis
            type="number"
            dataKey="x"
            name="Images"
            tick={{ fontSize: 11, fill: axisColor }}
            axisLine={false}
            tickLine={false}
            label={{
              value: 'Image Count',
              position: 'insideBottom',
              offset: -2,
              fontSize: 10,
              fill: axisColor,
            }}
          />
          <YAxis
            type="number"
            dataKey="y"
            name="Reviews"
            tick={{ fontSize: 11, fill: axisColor }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={<CustomTooltip isDark={isDark} />}
          />
          <Legend wrapperStyle={{ fontSize: 11, color: axisColor }} />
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
