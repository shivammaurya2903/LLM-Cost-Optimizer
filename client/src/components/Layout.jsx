import { Link, NavLink, Outlet } from 'react-router-dom';

/** Small geometric mark: a descending flight path, matching the TokenPilot name. */
function LogoMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      className="h-7 w-7 text-signal-400"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 26 L16 6 L28 26" />
      <path d="M10 18 H22" />
    </svg>
  );
}

const navLinkClass = ({ isActive }) =>
  `rounded-md px-3 py-2 text-sm transition-colors ${
    isActive ? 'text-white' : 'text-slate-400 hover:text-slate-100'
  }`;

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-signal-400 focus:px-4 focus:py-2 focus:text-ink-950"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-white/5 bg-ink-950/80 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2" aria-label="TokenPilot home">
            <LogoMark />
            <span className="text-base font-semibold tracking-tight text-white">TokenPilot</span>
            <span className="hidden rounded border border-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-400 sm:inline">
              beta
            </span>
          </Link>

          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
            <NavLink to="/" end className={navLinkClass}>
              Overview
            </NavLink>
            <NavLink to="/workload" className={navLinkClass}>
              Workload
            </NavLink>
            <NavLink to="/intake" className={navLinkClass}>
              Plain English
            </NavLink>
          </nav>
        </div>
      </header>

      <main id="main" className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-white/5">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-md">
              <div className="flex items-center gap-2">
                <LogoMark />
                <span className="font-semibold text-white">TokenPilot</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-400">
                An analysis tool for LLM API spend. It never connects to your provider account and
                never changes production traffic. Estimates are not guarantees.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 text-sm">
              <div>
                <h2 className="font-medium text-slate-200">Product</h2>
                <ul className="mt-3 space-y-2 text-slate-400">
                  <li>
                    <Link className="hover:text-slate-100" to="/workload">
                      Analyze a workload
                    </Link>
                  </li>
                  <li>
                    <Link className="hover:text-slate-100" to="/intake">
                      Describe it in plain English
                    </Link>
                  </li>
                </ul>
              </div>
              <div>
                <h2 className="font-medium text-slate-200">Assumptions</h2>
                <ul className="mt-3 space-y-2 text-slate-400">
                  <li>Official prices, dated snapshots</li>
                  <li>Meterline 20% is labeled as an assumption</li>
                </ul>
              </div>
            </div>
          </div>

          <p className="mt-8 border-t border-white/5 pt-6 text-xs leading-5 text-slate-500">
            TokenPilot estimates potential savings from publicly documented pricing and product
            assumptions. It does not guarantee savings. The “Meterline committed-capacity”
            discount used in results is an assignment assumption, not an actual provider-wide
            offer.
          </p>
        </div>
      </footer>
    </div>
  );
}
