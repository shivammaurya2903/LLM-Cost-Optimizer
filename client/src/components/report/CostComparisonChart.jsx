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

import { formatUsd, formatUsdCompact, toFiniteNumber } from '../../lib/format.js';

const COLORS = ['#2563EB', '#14B8A6'];

/**
 * Tooltip styled as a white card rather than recharts' default dark box.
 * @param {{ active?: boolean, payload?: Array<Record<string, any>>, baseline: number, optimized: number }} props
 */
function ComparisonTooltip({ active, payload, baseline, optimized }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  const hasBoth = Number.isFinite(baseline) && Number.isFinite(optimized);
  const savings = hasBoth ? baseline - optimized : 0;

  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-card">
      <p className="font-medium text-foreground">{item.name}</p>
      <p className="mt-1 tabular-nums text-muted-foreground">{formatUsd(item.value)} / month</p>
      {hasBoth ? (
        <p className="mt-1 tabular-nums text-muted-foreground">
          Modeled savings: {formatUsd(savings)} / month
        </p>
      ) : null}
    </div>
  );
}

/**
 * Current vs estimated optimized monthly spend.
 *
 * @param {{ baseline: number, optimized: number }} props
 */
export default function CostComparisonChart({ baseline, optimized }) {
  const baselineValue = toFiniteNumber(baseline, 0);
  const optimizedValue = toFiniteNumber(optimized, 0);
  const data = [
    { name: 'Current', value: baselineValue },
    { name: 'Estimated optimized', value: optimizedValue },
  ];
  const summary = `Bar chart comparing current and estimated optimized monthly spend: current ${formatUsd(
    data[0].value,
  )}, estimated optimized ${formatUsd(data[1].value)}.`;

  return (
    <figure role="img" aria-label={summary} className="m-0">
      <div className="h-[240px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
            <XAxis
              dataKey="name"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: '#111827' }}
            />
            <YAxis
              tickFormatter={formatUsdCompact}
              width={56}
              domain={[0, 'auto']}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: '#64748B' }}
            />
            <Tooltip
              cursor={{ fill: '#F1F5F9' }}
              content={
                <ComparisonTooltip baseline={data[0].value} optimized={data[1].value} />
              }
            />
            <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={96} isAnimationActive={false}>
              {data.map((entry, index) => (
                <Cell key={entry.name} fill={COLORS[index]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <figcaption className="sr-only">
        Total monthly spend at the dated prices in this snapshot. The optimized bar is a
        deterministic estimate, not a quote.
      </figcaption>
    </figure>
  );
}
