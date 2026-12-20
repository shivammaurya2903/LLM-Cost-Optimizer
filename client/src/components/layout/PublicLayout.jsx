import { Link } from 'react-router-dom';

import { Logo, LogoMark } from '../brand/logo.jsx';
import { Button } from '../ui/button.jsx';

const SKIP_LINK_CLASS =
  'sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-card';

export default function PublicLayout({ children }) {
  return (
    <>
      <a href="#main" className={SKIP_LINK_CLASS}>
        Skip to content
      </a>

      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to="/"
            aria-label="TokenPilot home"
            className="inline-flex shrink-0 items-center rounded-md"
          >
            <Logo />
          </Link>

          <nav aria-label="Quick actions" className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link to="/app">Open workspace</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/app/new" aria-label="Analyze your own workload">
                <span className="sm:hidden">Analyze</span>
                <span className="hidden sm:inline">Analyze your own workload</span>
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-center gap-2">
              <LogoMark />
              <span className="text-sm font-semibold tracking-tight text-foreground">
                TokenPilot
              </span>
            </div>
            <div className="space-y-1 text-xs leading-5 text-muted-foreground sm:max-w-xl sm:text-right">
              <p>
                TokenPilot estimates potential savings from documented prices and modeling
                assumptions. Estimates are not guarantees.
              </p>
              <p className="text-subtle-foreground">
                The default 20% Meterline discount is an assignment assumption and can be disabled
                or adjusted per analysis.
              </p>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
