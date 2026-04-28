'use client';

import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { useTheme } from '@/components/ThemeProvider';
import type { RankDelta, PriceTier } from '@/lib/types';

const TIER_ORDER: PriceTier[] = ['LOW', 'MID', 'HIGH', 'PREMIUM'];

const TIER_COLORS_LIGHT: Record<PriceTier, string> = {
  LOW: '#16a34a',
  MID: '#2563eb',
  HIGH: '#d97706',
  PREMIUM: '#dc2626',
};

const TIER_COLORS_DARK: Record<PriceTier, string> = {
  LOW: '#22c55e',
  MID: '#4b8df8',
  HIGH: '#f59e0b',
  PREMIUM: '#ef4444',
};

const LIGHT_NEUTRAL = '#64635f';
const DARK_NEUTRAL = '#a8a69f';

const LIGHT_AXIS = '#9c9a95';
const DARK_AXIS = '#706e68';

const LIGHT_CARD_BG = '#ffffff';
const DARK_CARD_BG = '#1a1a19';

const LIGHT_BORDER = '#f0eee9';
const DARK_BORDER = '#242422';

const LIGHT_TOOLTIP_BG = '#ffffff';
const DARK_TOOLTIP_BG = '#2d2d2b';

const LIGHT_TOOLTIP_BORDER = '#e8e6e1';
const DARK_TOOLTIP_BORDER = '#3d3d3b';

interface LeaderboardChartsProps {
  readonly data: readonly RankDelta[];
}

interface PriceTierDatum {
  readonly tier: string;
  readonly count: number;
  readonly fill: string;
}

interface PlatformDatum {
  readonly platform: string;
  readonly count: number;
}

interface CategoryDatum {
  readonly category: string;
  readonly reviews: number;
}

function computePriceTierData(
  items: readonly RankDelta[],
  isDark: boolean
): readonly PriceTierDatum[] {
  const counts: Record<string, number> = {};
  for (const tier of TIER_ORDER) {
    counts[tier] = 0;
  }
  for (const item of items) {
    const tier = item.price_tier;
    if (tier && tier in counts) {
      counts[tier] = counts[tier] + 1;
    }
  }
  const colors = isDark ? TIER_COLORS_DARK : TIER_COLORS_LIGHT;
  return TIER_ORDER.map((tier) => ({
    tier,
    count: counts[tier],
    fill: colors[tier],
  }));
}

function computePlatformData(items: readonly RankDelta[]): readonly PlatformDatum[] {
  const counts: Record<string, number> = {};
  for (const item of items) {
    const platform = item.platform_name || 'Unknown';
    counts[platform] = (counts[platform] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([platform, count]) => ({ platform, count }))
    .sort((a, b) => b.count - a.count);
}

function computeCategoryData(items: readonly RankDelta[]): readonly CategoryDatum[] {
  const totals: Record<string, number> = {};
  for (const item of items) {
    const category = item.category_l2 || 'Other';
    totals[category] = (totals[category] || 0) + (item.review_count || 0);
  }
  return Object.entries(totals)
    .map(([category, reviews]) => ({ category, reviews }))
    .sort((a, b) => b.reviews - a.reviews)
    .slice(0, 6);
}

const CHART_CARD_STYLE = {
  borderRadius: '20px',
  padding: '20px',
  minWidth: 0,
} as const;

function ChartTitle({ children }: { readonly children: string }) {
  return (
    <h3
      className="text-[13px] font-medium mb-3"
      style={{ color: 'var(--text-secondary)' }}
    >
      {children}
    </h3>
  );
}

export function LeaderboardCharts({ data }: LeaderboardChartsProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const axisColor = isDark ? DARK_AXIS : LIGHT_AXIS;
  const neutralBar = isDark ? DARK_NEUTRAL : LIGHT_NEUTRAL;
  const cardBg = isDark ? DARK_CARD_BG : LIGHT_CARD_BG;
  const cardBorder = isDark ? DARK_BORDER : LIGHT_BORDER;
  const tooltipBg = isDark ? DARK_TOOLTIP_BG : LIGHT_TOOLTIP_BG;
  const tooltipBorder = isDark ? DARK_TOOLTIP_BORDER : DARK_TOOLTIP_BORDER;
  const textColor = isDark ? '#f0efeb' : '#1a1a1a';

  const priceTierData = useMemo(() => computePriceTierData(data, isDark), [data, isDark]);
  const platformData = useMemo(() => computePlatformData(data), [data]);
  const categoryData = useMemo(() => computeCategoryData(data), [data]);

  const tooltipStyle = {
    contentStyle: {
      background: tooltipBg,
      border: `1px solid ${tooltipBorder}`,
      borderRadius: '10px',
      fontSize: '12px',
      color: textColor,
      boxShadow: isDark
        ? '0 4px 12px rgba(0,0,0,0.3)'
        : '0 4px 12px rgba(0,0,0,0.08)',
    },
    cursor: { fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)' },
  };

  return (
    <div
      className="grid gap-4 mb-6"
      style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}
    >
      {/* Price Distribution */}
      <div
        style={{
          ...CHART_CARD_STYLE,
          background: cardBg,
          border: `1px solid ${cardBorder}`,
          boxShadow: isDark
            ? '0 1px 3px rgba(0,0,0,0.2), 0 0 0 1px rgba(255,255,255,0.03)'
            : '0 1px 3px rgba(0,0,0,0.04), 0 0 0 1px rgba(0,0,0,0.03)',
        }}
      >
        <ChartTitle>Price Distribution</ChartTitle>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={priceTierData as PriceTierDatum[]} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
            <XAxis
              dataKey="tier"
              tick={{ fontSize: 11, fill: axisColor }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: axisColor }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip {...tooltipStyle} />
            <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48}>
              {(priceTierData as PriceTierDatum[]).map((entry) => (
                <Cell key={entry.tier} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Platform Breakdown */}
      <div
        style={{
          ...CHART_CARD_STYLE,
          background: cardBg,
          border: `1px solid ${cardBorder}`,
          boxShadow: isDark
            ? '0 1px 3px rgba(0,0,0,0.2), 0 0 0 1px rgba(255,255,255,0.03)'
            : '0 1px 3px rgba(0,0,0,0.04), 0 0 0 1px rgba(0,0,0,0.03)',
        }}
      >
        <ChartTitle>Platform Breakdown</ChartTitle>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart
            data={platformData as PlatformDatum[]}
            layout="vertical"
            margin={{ top: 4, right: 4, bottom: 0, left: 0 }}
          >
            <XAxis
              type="number"
              tick={{ fontSize: 11, fill: axisColor }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <YAxis
              type="category"
              dataKey="platform"
              tick={{ fontSize: 11, fill: axisColor }}
              axisLine={false}
              tickLine={false}
              width={90}
            />
            <Tooltip {...tooltipStyle} />
            <Bar dataKey="count" fill={neutralBar} radius={[0, 6, 6, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Top Categories by Reviews */}
      <div
        style={{
          ...CHART_CARD_STYLE,
          background: cardBg,
          border: `1px solid ${cardBorder}`,
          boxShadow: isDark
            ? '0 1px 3px rgba(0,0,0,0.2), 0 0 0 1px rgba(255,255,255,0.03)'
            : '0 1px 3px rgba(0,0,0,0.04), 0 0 0 1px rgba(0,0,0,0.03)',
        }}
      >
        <ChartTitle>Top Categories by Reviews</ChartTitle>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={categoryData as CategoryDatum[]} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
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
            <Tooltip {...tooltipStyle} />
            <Bar dataKey="reviews" fill={neutralBar} radius={[6, 6, 0, 0]} maxBarSize={48} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
