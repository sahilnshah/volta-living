'use client';

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import type { ProductHistoryPoint } from '@/lib/types';

interface PriceHistoryChartProps {
  data: ProductHistoryPoint[];
}

export function PriceHistoryChart({ data }: PriceHistoryChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-[#86868b] text-sm">
        No price history available
      </div>
    );
  }

  const chartData = data
    .filter((d) => d.price_current !== null)
    .map((d) => ({
      date: new Date(d.scrape_timestamp).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
      }),
      price: d.price_current,
      rrp: d.price_rrp,
    }));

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
            tick={{ fill: '#6e6e73', fontSize: 11 }}
            tickLine={{ stroke: '#d2d2d7' }}
            axisLine={{ stroke: '#d2d2d7' }}
            tickFormatter={(v) => `\u00a3${v}`}
            label={{
              value: 'Price',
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
            formatter={(value: number, name: string) => [
              `\u00a3${value.toFixed(2)}`,
              name === 'price' ? 'Current Price' : 'RRP',
            ]}
          />
          <Legend
            wrapperStyle={{ fontSize: '11px', color: '#6e6e73' }}
          />
          <Line
            type="monotone"
            dataKey="price"
            name="Current Price"
            stroke="#34c759"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: '#34c759' }}
          />
          <Line
            type="monotone"
            dataKey="rrp"
            name="RRP"
            stroke="#86868b"
            strokeWidth={1.5}
            strokeDasharray="5 5"
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
