import { useParams } from 'react-router-dom';

/**
 * Placeholder for the results dashboard, implemented on Day 4. Kept minimal so
 * navigation after report creation is honest while the dashboard is built.
 */
export default function ReportPage() {
  const { publicId } = useParams();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-signal-400">Report</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white">
        Report created
      </h1>
      <p className="mt-3 text-sm leading-7 text-slate-300">
        Public report ID: <span className="font-mono text-slate-100">{publicId}</span>
      </p>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        The results dashboard and shareable report view are being wired up in the next build step.
        Your report is already persisted server-side.
      </p>
    </div>
  );
}
