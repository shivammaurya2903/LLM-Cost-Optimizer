import { Card } from '../ui/card.jsx';

const TONE_CARD = {
  default: '',
  success: 'border-success-border bg-success-soft/40',
  teal: 'border-teal-border bg-teal-soft/40',
};

const TONE_ICON = {
  default: 'bg-muted text-muted-foreground',
  success: 'bg-success-soft text-success',
  teal: 'bg-teal-soft text-teal',
};

/**
 * One headline number from the report snapshot.
 *
 * @param {{
 *   label: string,
 *   value: string,
 *   hint?: string,
 *   icon?: import('react').ElementType,
 *   tone?: 'default'|'success'|'teal'
 * }} props
 */
export default function MetricCard({ label, value, hint, icon: Icon, tone = 'default' }) {
  return (
    <Card className={`p-5 ${TONE_CARD[tone] ?? ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p
            className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
              tone === 'success' ? 'text-success' : 'text-foreground'
            }`}
          >
            {value}
          </p>
          {hint ? <p className="mt-1 text-xs text-subtle-foreground">{hint}</p> : null}
        </div>

        {Icon ? (
          <span
            className={`flex size-9 shrink-0 items-center justify-center rounded-md border border-border ${
              TONE_ICON[tone] ?? TONE_ICON.default
            }`}
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>
        ) : null}
      </div>
    </Card>
  );
}
