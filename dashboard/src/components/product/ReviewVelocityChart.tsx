'use client';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import type { ProductHistoryPoint } from '@/lib/types';

interface ReviewVelocityChartProps {
  data: ProductHistoryPoint[];
}

export function ReviewVelocityChart({ data }: ReviewVelocityChartProps) {
  if (data.length < 2) {
    return (
      <div className="flex items-center justify-center h-64 text-[#86868b] text-sm">
        Not enough data for review velocity chart
      </div>
    );
  }

  const filtered = data.filter((d) => d.review_count !== null);

  // Group by week and compute deltas
  const weeklyData: { week: string; delta: number }[] = [];
  const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  let startIdx = 0;

  for (let i = 1; i < filtered.length; i++) {
    const startTime = new Date(filtered[startIdx].scrape_timestamp).getTime();
    const currentTime = new Date(filtered[i].scrape_timestamp).getTime();

    if (currentTime - startTime >= WEEK_MS || i === filtered.length - 1) {
      const startCount = filtered[startIdx].review_count ?? 0;
      const endCount = filtered[i].review_count ?? 0;
      const delta = endCount - startCount;

      weeklyData.push({
        week: new Date(filtered[i].scrape_timestamp).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
        }),
        delta: Math.max(0, delta),
      });

      startIdx = i;
    }
  }

  if (weeklyData.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-[#86868b] text-sm">
        Not enough weekly data for review velocity
      </div>
    );
  }

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={weeklyData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#d2d2d7" />
          <XAxis
            dataKey="week"
            tick={{ fill: '#6e6e73', fontSize: 11 }}
            tickLine={{ stroke: '#d2d2d7' }}
            axisLine={{ stroke: '#d2d2d7' }}
          />
          <YAxis
            tick={{ fill: '#6e6e73', fontSize: 11 }}
            tickLine={{ stroke: '#d2d2d7' }}
            axisLine={{ stroke: '#d2d2d7' }}
            label={{
              value: 'New Reviews',
              angle: -90,
              position: 'insideLeft',
              fill: '#86868b',
              fontSize: 12,
            }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#ffffff',
              border: '1px solid #d2d2d7',
              borderRadius: '12px',
              color: '#1d1d1f',
              fontSize: '12px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
            }}
            formatter={(value: number) => [value, 'New Reviews']}
          />
          <Bar
            dataKey="delta"
            fill="#0071e3"
            radius={[4, 4, 0, 0]}
            maxBarSize={40}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
