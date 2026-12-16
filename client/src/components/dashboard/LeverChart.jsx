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

const LEVERS = [
  { key: 'routing', label: 'Routing', color: '#2dd4bf' },
  { key: 'downgrade', label: 'Downgrade', color: '#38bdf8' },
  { key: 'caching', label: 'Caching', color: '#a78bfa' },
  { key: 'batch', label: 'Batch', color: '#fbbf24' },
  { key: 'meterline', label: 'Meterline 20%', color: '#94a3b8' },
];

/**
 * Monthly contribution of each optimization lever.
 * @param {{ levers: Record<string, number> }} props
 */
export function LeverChart({ levers }) {
  const data = LEVERS.map((lever) => ({
    name: lever.label,
    value: Number(levers?.[lever.key] ?? 0),
    color: lever.color,
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 12, left: 8, bottom: 0 }}
        >
          <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
          <XAxis
            type="number"
            tick={{ fill: '#64748b', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(value) => `$${value}`}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={104}
            tick={{ fill: '#94a3b8', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
            contentStyle={{
              background: '#0b1220',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 8,
              color: '#e2e8f0',
            }}
            formatter={(value) => [formatUsd(Number(value)), 'Monthly contribution']}
          />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} isAnimationActive={false}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default LeverChart;
