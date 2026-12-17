import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';

import { formatPercent, formatUsd } from '../../lib/format.js';

/** Lever metadata shared by the contribution chart and legend. */
export const LEVER_META = [
  { key: 'routing', label: 'Intelligent routing', color: '#2563EB' },
  { key: 'downgrade', label: 'Model downgrade', color: '#3B82F6' },
  { key: 'caching', label: 'Prompt caching', color: '#14B8A6' },
  { key: 'batch', label: 'Batch processing', color: '#2DD4BF' },
  { key: 'meterline', label: 'Meterline (assumption)', color: '#94A3B8' },
];

/**
 * Donut of modeled savings by lever, with an honest empty state when no lever
 * contributes anything.
 *
 * @param {{ levers?: Record<string, number> }} props
 */
export default function ContributionChart({ levers }) {
  const source = levers && typeof levers === 'object' ? levers : {};
  const data = LEVER_META.map((lever) => ({
    ...lever,
    value: Number.isFinite(source[lever.key]) ? Math.max(0, source[lever.key]) : 0,
  })).filter((lever) => lever.value > 0);
  const total = data.reduce((sum, lever) => sum + lever.value, 0);

  if (total <= 0) {
    return (
      <div
        role="img"
        aria-label="No lever contributed modeled savings for this workload."
        className="flex h-[240px] items-center justify-center rounded-lg border border-dashed border-border bg-muted/40 px-6 text-center"
      >
        <p className="text-sm leading-6 text-muted-foreground">
          No lever contributed modeled savings for this workload.
        </p>
        <p className="sr-only">
          The optimized estimate therefore has no lever-by-lever savings to show.
        </p>
      </div>
    );
  }

  const summary = `Modeled monthly savings by lever, ${formatUsd(total)} total: ${data
    .map((lever) => `${lever.label} ${formatUsd(lever.value)}`)
    .join('; ')}.`;

  return (
    <div role="img" aria-label={summary}>
      <div className="relative h-[240px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              innerRadius={58}
              outerRadius={84}
              paddingAngle={2}
              isAnimationActive={false}
              stroke="#FFFFFF"
              strokeWidth={2}
            >
              {data.map((lever) => (
                <Cell key={lever.key} fill={lever.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-semibold tracking-tight tabular-nums text-foreground">
            {formatUsd(total)}
          </span>
          <span className="text-xs text-muted-foreground">modeled savings</span>
        </div>
      </div>

      <ul className="mt-4 space-y-2">
        {data.map((lever) => (
          <li key={lever.key} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: lever.color }}
              />
              <span className="min-w-0 text-muted-foreground">{lever.label}</span>
            </span>
            <span className="flex shrink-0 items-center gap-3">
              <span className="tabular-nums text-foreground">{formatUsd(lever.value)}</span>
              <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">
                {formatPercent((lever.value / total) * 100, 0)}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <p className="sr-only">
        Marginal contributions to the optimized total. The Meterline line is an assignment
        assumption, not a provider-wide discount.
      </p>
    </div>
  );
}
