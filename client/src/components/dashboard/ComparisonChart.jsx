import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { formatUsd } from '../../lib/format.js';

const COLORS = ['#64748b', '#2dd4bf'];

/**
 * Baseline vs optimized monthly cost.
 * @param {{ baseline: number, optimized: number }} props
 */
export function ComparisonChart({ baseline, optimized }) {
  const data = [
    { name: 'Current', value: baseline },
    { name: 'Estimated optimized', value: optimized },
  ];

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fill: '#94a3b8', fontSize: 12 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: '#64748b', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(value) => `$${value}`}
          />
          <Tooltip
            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
            contentStyle={{
              background: '#0b1220',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 8,
              color: '#e2e8f0',
            }}
            formatter={(value) => [formatUsd(Number(value)), 'Monthly cost']}
          />
          <Bar dataKey="value" radius={[6, 6, 0, 0]} isAnimationActive={false}>
            <Cell fill={COLORS[0]} />
            <Cell fill={COLORS[1]} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default ComparisonChart;
