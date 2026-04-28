'use client';

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import type { ProductHistoryPoint } from '@/lib/types';

interface RankHistoryChartProps {
  data: ProductHistoryPoint[];
}

export function RankHistoryChart({ data }: RankHistoryChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-[#86868b] text-sm">
        No rank history available
      </div>
    );
  }

  const chartData = data
    .filter((d) => d.rank !== null)
    .map((d) => ({
      date: new Date(d.scrape_timestamp).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
      }),
      rank: d.rank,
    }));

  const maxRank = Math.max(...chartData.map((d) => d.rank ?? 0));

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#d2d2d7" />
          <XAxis
            dataKey="date"
            tick={{ fill: '#6e6e73', fontSize: 11 }}
            tickLine={{ stroke: '#d2d2d7' }}
            axisLine={{ stroke: '#d2d2d7' }}
          />
          <YAxis
            reversed
            domain={[1, Math.max(maxRank + 5, 10)]}
            tick={{ fill: '#6e6e73', fontSize: 11 }}
            tickLine={{ stroke: '#d2d2d7' }}
            axisLine={{ stroke: '#d2d2d7' }}
            label={{
              value: 'Rank',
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
            formatter={(value: number) => [`#${value}`, 'Rank']}
          />
          <Line
            type="monotone"
            dataKey="rank"
            stroke="#0071e3"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: '#0071e3' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
