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
  PLATFORM_LABELS,
  TIER_COLORS,
  getAxisColor,
  getGridColor,
  getTooltipStyle,
} from './chart-utils';
import type { PivotRow, PriceTier } from '@/lib/types';

interface PriceTierStackedChartProps {
  readonly data: readonly PivotRow[];
  readonly isDark: boolean;
}

interface StackedDatum {
  readonly platform: string;
  readonly LOW: number;
  readonly MID: number;
  readonly HIGH: number;
  readonly PREMIUM: number;
}

const TIER_ORDER: PriceTier[] = ['LOW', 'MID', 'HIGH', 'PREMIUM'];

function buildStackedData(rows: readonly PivotRow[]): StackedDatum[] {
  const counts: Record<string, Record<PriceTier, number>> = {};

  for (const row of rows) {
    if (!row.price_tier) {
      continue;
    }
    const platform = row.platform_name;
    if (!counts[platform]) {
      counts[platform] = { LOW: 0, MID: 0, HIGH: 0, PREMIUM: 0 };
    }
    counts[platform] = {
      ...counts[platform],
      [row.price_tier]: counts[platform][row.price_tier] + 1,
    };
  }

  return Object.entries(counts).map(([platform, tiers]) => {
    const total = TIER_ORDER.reduce((sum, t) => sum + tiers[t], 0);
    if (total === 0) {
      return {
        platform: PLATFORM_LABELS[platform] ?? platform,
        LOW: 0,
        MID: 0,
        HIGH: 0,
        PREMIUM: 0,
      };
    }
    return {
      platform: PLATFORM_LABELS[platform] ?? platform,
      LOW: Math.round((tiers.LOW / total) * 100),
      MID: Math.round((tiers.MID / total) * 100),
      HIGH: Math.round((tiers.HIGH / total) * 100),
      PREMIUM: Math.round((tiers.PREMIUM / total) * 100),
    };
  });
}

export function PriceTierStackedChart({ data, isDark }: PriceTierStackedChartProps) {
  const axisColor = getAxisColor(isDark);
  const gridColor = getGridColor(isDark);
  const tooltipStyle = getTooltipStyle(isDark);

  const chartData = useMemo(() => buildStackedData(data), [data]);

  return (
    <ChartCard
      title="Price Tier Distribution by Platform"
      subtitle="Which platforms skew budget vs premium"
      isDark={isDark}
    >
      <ResponsiveContainer width="100%" height={240}>
        <BarChart
          data={chartData as StackedDatum[]}
          margin={{ top: 8, right: 12, bottom: 4, left: -8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
          <XAxis
            dataKey="platform"
            tick={{ fontSize: 11, fill: axisColor }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: axisColor }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${v}%`}
            domain={[0, 100]}
          />
          <Tooltip
            {...tooltipStyle}
            formatter={(value, name) => [`${value}%`, String(name)]}
          />
          <Legend wrapperStyle={{ fontSize: 11, color: axisColor }} />
          {TIER_ORDER.map((tier) => (
            <Bar
              key={tier}
              dataKey={tier}
              stackId="tiers"
              fill={TIER_COLORS[tier]}
              radius={tier === 'PREMIUM' ? [4, 4, 0, 0] : [0, 0, 0, 0]}
              maxBarSize={64}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
