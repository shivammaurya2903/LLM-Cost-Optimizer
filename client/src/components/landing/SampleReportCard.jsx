import { Badge } from '../ui/badge.jsx';

const metrics = [
  {
    label: 'Current monthly spend',
    value: '$4,820',
    valueClassName: 'text-foreground',
  },
  {
    label: 'Estimated optimized',
    value: '$3,410',
    valueClassName: 'text-success',
  },
];

const levers = [
  { label: 'Routing', value: '$640', width: '45%', barClassName: 'bg-teal' },
  { label: 'Batch', value: '$410', width: '29%', barClassName: 'bg-success' },
  { label: 'Caching', value: '$360', width: '26%', barClassName: 'bg-primary' },
];

/** Purely illustrative numbers, clearly labeled as a sample. */
export function SampleReportCard() {
  return (
    <aside
      aria-label="Illustrative sample report"
      className="rounded-xl border border-border bg-card p-5 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground uppercase">
          Illustrative example
        </p>
        <Badge variant="warning">Sample data — not your results</Badge>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-4">
        {metrics.map((metric) => (
          <div key={metric.label}>
            <dt className="text-xs text-muted-foreground">{metric.label}</dt>
            <dd
              className={`mt-1 text-2xl font-semibold tracking-tight tabular-nums ${metric.valueClassName}`}
            >
              {metric.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 rounded-lg border border-border bg-background px-3.5 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="text-xs text-muted-foreground">Estimated monthly savings</span>
          <span className="text-xl font-semibold tracking-tight text-foreground tabular-nums">
            $1,410
          </span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground tabular-nums">
          ≈ $16,920 annualized · 29.3%
        </p>
      </div>

      <ul className="mt-5 space-y-3">
        {levers.map((lever) => (
          <li key={lever.label}>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-muted-foreground">{lever.label}</span>
              <span className="font-medium text-foreground tabular-nums">{lever.value}</span>
            </div>
            <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full ${lever.barClassName}`}
                style={{ width: lever.width }}
              />
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-5 border-t border-border pt-3 text-xs leading-5 text-muted-foreground">
        Includes the default 20% Meterline committed-capacity assumption on the residual.
        Estimates are not guarantees.
      </p>
    </aside>
  );
}
