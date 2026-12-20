import { Link } from 'react-router-dom';
import { ArrowRight, Loader2, Scale, ShieldCheck, Tags } from 'lucide-react';
import { METERLINE_DISCOUNT_PERCENT } from '@tokenpilot/shared/enums';

import { Button } from '../ui/button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card.jsx';
import { cn } from '../../lib/cn.js';

const ASSUMPTIONS = [
  'Routing eligibility is a documented task-type × quality heuristic, not a per-request guarantee.',
  'Caching is applied only where the provider documents cached input pricing.',
  'Batch processing is applied only where documented, and never stacked on top of caching.',
  `The ${METERLINE_DISCOUNT_PERCENT}% Meterline committed-capacity discount is an assignment assumption.`,
];

const PRIVACY_NOTES = [
  'No API keys or provider credentials are requested.',
  'Drafts stay in this browser until you clear them from this page.',
  'Estimates are planning numbers, not guarantees of realised savings.',
];

const ICON_TONES = {
  primary: 'bg-primary-soft text-primary',
  neutral: 'bg-muted text-muted-foreground',
  success: 'bg-success-soft text-success',
};

/** @param {{ icon: import('lucide-react').LucideIcon, tone?: keyof typeof ICON_TONES, title: string, children: React.ReactNode }} props */
function SidebarCard({ icon: Icon, tone = 'neutral', title, children }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-lg',
              ICON_TONES[tone],
            )}
          >
            <Icon className="size-4" />
          </span>
          <CardTitle>{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** @param {{ items: string[] }} props */
function NoteList({ items }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex gap-2.5 text-sm leading-6 text-muted-foreground">
          <span aria-hidden="true" className="mt-2.5 size-1 shrink-0 rounded-full bg-border-strong" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Right-hand context for the manual analyzer: catalogue status, the documented
 * modelling assumptions, and a short privacy note.
 * @param {{ pricing: ReturnType<typeof import('../../hooks/usePricing.js').usePricing> }} props
 */
export default function AnalyzerSidebar({ pricing }) {
  return (
    <div className="space-y-4">
      <SidebarCard icon={Tags} tone="primary" title="Price catalogue">
        {pricing.status === 'loading' ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Loading model list…
          </p>
        ) : null}

        {pricing.status === 'error' ? (
          <div>
            <p className="text-sm leading-6 text-danger">
              {pricing.error || 'Could not load the price catalogue.'}
            </p>
            <Button variant="outline" size="sm" className="mt-3" onClick={pricing.reload}>
              Retry
            </Button>
          </div>
        ) : null}

        {pricing.status === 'ready' ? (
          <>
            <p className="text-sm leading-6 text-muted-foreground">
              <span className="font-medium tabular-nums text-foreground">{pricing.models.length}</span>{' '}
              models across the catalogue. Prices are dated snapshots; reports store the snapshot
              used.
            </p>
            <Link
              to="/app/pricing"
              className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              View price catalogue
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </>
        ) : null}
      </SidebarCard>

      <SidebarCard icon={Scale} title="What the estimate assumes">
        <NoteList items={ASSUMPTIONS} />
      </SidebarCard>

      <SidebarCard icon={ShieldCheck} tone="success" title="Privacy">
        <NoteList items={PRIVACY_NOTES} />
      </SidebarCard>
    </div>
  );
}
