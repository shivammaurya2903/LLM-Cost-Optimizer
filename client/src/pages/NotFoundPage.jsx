import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-start px-4 py-24 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-signal-400">404</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">Page not found</h1>
      <p className="mt-3 text-sm leading-6 text-slate-400">
        The page you requested does not exist. Workload analysis is the fastest way back to something
        useful.
      </p>
      <Link
        to="/workload"
        className="mt-6 rounded-lg bg-signal-400 px-4 py-2.5 text-sm font-semibold text-ink-950 hover:bg-signal-300"
      >
        Go to workload input
      </Link>
    </div>
  );
}
