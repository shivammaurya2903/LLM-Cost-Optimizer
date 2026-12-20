import { Link } from 'react-router-dom';

import { LogoMark } from '../brand/logo.jsx';

const PRODUCT_LINKS = [
  { label: 'Analyze a workload', to: '/app/new' },
  { label: 'Plain-English intake', to: '/app/new/describe' },
  { label: 'Pricing', to: '/app/pricing' },
  { label: 'Workspace', to: '/app' },
];

const ASSUMPTIONS = [
  'Routing, caching, and batch eligibility are documented heuristics.',
  'The default 20% Meterline committed-capacity discount is an assignment assumption, not a provider-wide offer.',
  'Prices are dated official snapshots, not live billing data.',
];

const PRIVACY_POINTS = [
  'No provider credentials are requested or stored.',
  'No production traffic or configuration is changed.',
  'Public reports hide contact details.',
  'Reports are stored server-side behind unguessable links.',
];

const COLUMN_HEADING_CLASS =
  'text-[11px] font-medium uppercase tracking-[0.12em] text-subtle-foreground';
const COLUMN_LIST_CLASS = 'mt-3 space-y-2 text-sm leading-6 text-muted-foreground';

export default function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2">
              <LogoMark />
              <span className="text-sm font-semibold tracking-tight text-foreground">
                TokenPilot
              </span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-6 text-muted-foreground">
              An analysis tool for LLM API spend. It never connects to your provider account and
              never changes production traffic. Estimates are not guarantees.
            </p>
            <p className="mt-3 text-xs leading-5 text-subtle-foreground">
              Built for teams that need a defensible savings case before touching production.
            </p>
          </div>

          <div>
            <h2 className={COLUMN_HEADING_CLASS}>Product</h2>
            <ul className={COLUMN_LIST_CLASS}>
              {PRODUCT_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="hover:text-foreground hover:underline">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className={COLUMN_HEADING_CLASS}>Modeled assumptions</h2>
            <ul className={COLUMN_LIST_CLASS}>
              {ASSUMPTIONS.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className={COLUMN_HEADING_CLASS}>Privacy</h2>
            <ul className={COLUMN_LIST_CLASS}>
              {PRIVACY_POINTS.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-subtle-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; 2026 TokenPilot</p>
          <p>Estimates, not guarantees.</p>
        </div>
      </div>
    </footer>
  );
}
