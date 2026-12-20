import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { FileText, LayoutDashboard, Menu, Plus, Route, Settings, Tags } from 'lucide-react';

import { Logo } from '../brand/logo.jsx';
import { Button } from '../ui/button.jsx';
import { Sheet, SheetContent, SheetTitle } from '../ui/sheet.jsx';

const NAV_ITEMS = [
  { label: 'Overview', to: '/app', icon: LayoutDashboard, end: true },
  { label: 'New Analysis', to: '/app/new', icon: Plus },
  { label: 'Reports', to: '/app/reports', icon: FileText },
  { label: 'Model Router', to: '/app/router', icon: Route },
  { label: 'Pricing', to: '/app/pricing', icon: Tags },
];

const PAGE_LABELS = {
  '/app': 'Overview',
  '/app/new': 'New analysis',
  '/app/new/describe': 'Plain-English intake',
  '/app/review': 'Review extraction',
  '/app/reports': 'Reports',
  '/app/router': 'Model router',
  '/app/pricing': 'Pricing',
  '/app/settings': 'Settings',
};

const SKIP_LINK_CLASS =
  'sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-card';

const NAV_ITEM_BASE_CLASS = 'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm';
const NAV_ITEM_ACTIVE_CLASS = 'bg-sidebar-active font-medium text-primary';
const NAV_ITEM_INACTIVE_CLASS =
  'text-muted-foreground hover:bg-muted hover:text-foreground';

function navItemClass({ isActive }) {
  return `${NAV_ITEM_BASE_CLASS} ${
    isActive ? NAV_ITEM_ACTIVE_CLASS : NAV_ITEM_INACTIVE_CLASS
  }`;
}

function getPageLabel(pathname) {
  if (pathname.startsWith('/report/')) return 'Cost report';
  return PAGE_LABELS[pathname] ?? 'Workspace';
}

function WorkspaceNav({ onNavigate = () => {} }) {
  return (
    <nav aria-label="Workspace" className="flex flex-1 flex-col overflow-y-auto px-3 py-4">
      <p className="px-3 pb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-subtle-foreground">
        Workspace
      </p>
      <div className="flex flex-col gap-0.5">
        {NAV_ITEMS.map(({ label, to, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={onNavigate} className={navItemClass}>
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

function WorkspaceSidebarFooter({ onNavigate = () => {} }) {
  return (
    <div className="border-t border-border p-3">
      <NavLink to="/app/settings" onClick={onNavigate} className={navItemClass}>
        <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Settings</span>
      </NavLink>

      <div className="mt-3 rounded-lg border border-border bg-muted/40 p-3">
        <p className="text-xs font-medium text-foreground">Estimates, not guarantees</p>
        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
          Modeled from dated official prices. The Meterline committed-capacity scenario
          (default 20%) is an assignment assumption, not a provider-wide discount.
        </p>
        <Link
          to="/"
          onClick={onNavigate}
          className="mt-2 inline-block text-xs text-primary hover:underline"
        >
          Back to site
        </Link>
      </div>
    </div>
  );
}

export default function WorkspaceLayout() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const location = useLocation();
  const pageLabel = getPageLabel(location.pathname);
  const closeSheet = () => setSheetOpen(false);

  return (
    <>
      <a href="#main" className={SKIP_LINK_CLASS}>
        Skip to content
      </a>

      <div className="min-h-screen bg-background lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="print-hidden sticky top-0 hidden h-screen flex-col border-r border-border bg-card lg:flex">
          <div className="flex h-16 shrink-0 items-center border-b border-border px-5">
            <Link
              to="/"
              aria-label="TokenPilot home"
              className="inline-flex items-center rounded-md"
            >
              <Logo />
            </Link>
          </div>

          <WorkspaceNav />

          <WorkspaceSidebarFooter />
        </aside>

        <div className="flex min-w-0 flex-col">
          <div className="print-hidden sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Open workspace navigation"
                onClick={() => setSheetOpen(true)}
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
              <span className="truncate text-sm font-medium text-foreground">{pageLabel}</span>
            </div>

            <Button size="sm" asChild>
              <Link to="/app/new">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">New analysis</span>
                <span className="sr-only sm:hidden">New analysis</span>
              </Link>
            </Button>
          </div>

          <main
            id="main"
            className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8"
          >
            <Outlet />
          </main>
        </div>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          aria-describedby={undefined}
          className="flex w-72 flex-col bg-card p-0"
        >
          <SheetTitle className="sr-only">Workspace navigation</SheetTitle>

          <div className="flex h-16 shrink-0 items-center border-b border-border px-5">
            <Link
              to="/"
              aria-label="TokenPilot home"
              onClick={closeSheet}
              className="inline-flex items-center rounded-md"
            >
              <Logo />
            </Link>
          </div>

          <WorkspaceNav onNavigate={closeSheet} />

          <WorkspaceSidebarFooter onNavigate={closeSheet} />
        </SheetContent>
      </Sheet>
    </>
  );
}
