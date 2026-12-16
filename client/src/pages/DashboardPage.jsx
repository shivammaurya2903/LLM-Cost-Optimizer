import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import ComparisonChart from '../components/dashboard/ComparisonChart.jsx';
import LeadForm from '../components/dashboard/LeadForm.jsx';
import LeverChart from '../components/dashboard/LeverChart.jsx';
import { api } from '../lib/api.js';
import { formatUsd } from '../lib/format.js';

const LEVER_LABELS = {
  routing: 'Intelligent routing',
  downgrade: 'Model downgrade',
  caching: 'Prompt caching',
  batch: 'Batch processing',
  meterline: 'Meterline 20% assumption',
};

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001').replace(/\/$/, '');

/** @param {string} publicId */
function shareUrlFor(publicId) {
  return `${API_BASE}/r/${encodeURIComponent(publicId)}`;
}

/** @param {Record<string, any>} report */
function topOptions(report) {
  const fromSnapshot = Array.isArray(report.topOptions) ? report.topOptions : [];
  const eligible = (Array.isArray(report.options) ? report.options : []).filter(
    (option) => option.eligible && option.monthlySavings > 0,
  );
  return (fromSnapshot.length > 0 ? fromSnapshot : eligible).slice(0, 3);
}

export default function DashboardPage() {
  const { publicId } = useParams();
  const [state, setState] = useState({
    status: /** @type {'loading'|'ready'|'error'|'not_found'} */ ('loading'),
    report: null,
    error: '',
  });
  const [attempt, setAttempt] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setState({ status: 'loading', report: null, error: '' });

    api
      .getReport(publicId)
      .then((data) => {
        if (!active) return;
        setState({ status: 'ready', report: data.report, error: '' });
      })
      .catch((error) => {
        if (!active) return;
        const notFound = error && error.code === 'NOT_FOUND';
        setState({
          status: notFound ? 'not_found' : 'error',
          report: null,
          error: error instanceof Error ? error.message : 'Could not load the report.',
        });
      });

    return () => {
      active = false;
    };
  }, [publicId, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  if (state.status === 'loading') {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6" aria-busy="true">
        <div className="h-4 w-32 animate-pulse rounded bg-white/10" />
        <div className="mt-4 h-9 w-2/3 animate-pulse rounded bg-white/10" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="h-24 animate-pulse rounded-xl bg-white/5" />
          ))}
        </div>
      </div>
    );
  }

  if (state.status === 'not_found') {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-20 sm:px-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-signal-400">Report</p>
        <h1 className="mt-3 text-2xl font-semibold text-white">Report not found</h1>
        <p className="mt-3 text-sm leading-7 text-slate-400">
          This report link is invalid or no longer available. Public report links are unguessable;
          check the link or create a new analysis.
        </p>
        <Link
          to="/workload"
          className="mt-6 inline-flex rounded-lg bg-signal-400 px-4 py-2.5 text-sm font-semibold text-ink-950 hover:bg-signal-300"
        >
          Analyze a workload
        </Link>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-20 sm:px-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-signal-400">Report</p>
        <h1 className="mt-3 text-2xl font-semibold text-white">Could not load this report</h1>
        <p className="mt-3 text-sm leading-7 text-rose-200" role="alert">
          {state.error}
        </p>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={retry}
            className="rounded-lg bg-signal-400 px-4 py-2.5 text-sm font-semibold text-ink-950 hover:bg-signal-300"
          >
            Try again
          </button>
          <Link
            to="/workload"
            className="rounded-lg border border-white/10 px-4 py-2.5 text-sm text-slate-200 hover:border-white/20"
          >
            Back to workload input
          </Link>
        </div>
      </div>
    );
  }

  const { report } = state;
  const level = report.thresholds?.level ?? 'standard';
  const options = topOptions(report);
  const isLimited = level === 'limited';
  const isHigh = level === 'high';
  const shareUrl = shareUrlFor(report.publicId);

  const leadConfig = isHigh
    ? {
        source: 'dashboard',
        heading: 'Talk to Meterline about committed capacity',
        description:
          'Your modeled monthly savings exceed $1,000. The 20% Meterline committed-capacity assumption is the assignment assumption used in this report — use this to explore whether a real agreement fits.',
        ctaLabel: 'Request a Meterline conversation',
      }
    : isLimited
      ? {
          source: 'price_alerts',
          heading: 'Get price-drop alerts for these models',
          description:
            'There is limited room to optimize this workload today. We can alert you when documented prices change enough to matter.',
          ctaLabel: 'Notify me about price drops',
        }
      : {
          source: 'dashboard',
          heading: 'Pressure-test these assumptions with us',
          description:
            'Share your email if you want a second pair of eyes on the routing and caching assumptions in this report.',
          ctaLabel: 'Send me the follow-up',
        };

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-signal-400">
            Cost report · prices checked {report.pricingCheckedAt || 'date unavailable'}
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Where your LLM spend is going.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">
            Deterministic estimate from your workload profile and dated official prices. The report
            is stored, so these numbers do not drift when providers change prices.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/workload"
            className="rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-100 hover:border-white/20"
          >
            Analyze another workload
          </Link>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Current monthly spend', value: formatUsd(report.baselineMonthlyCost) },
          { label: 'Estimated optimized', value: formatUsd(report.optimizedMonthlyCost) },
          {
            label: 'Estimated monthly savings',
            value: formatUsd(report.monthlySavings),
            accent: true,
          },
          { label: 'Estimated annual savings', value: formatUsd(report.annualSavings) },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-white/8 bg-ink-900/60 p-4">
            <p className="text-xs text-slate-400">{card.label}</p>
            <p
              className={`mt-2 font-mono text-2xl font-semibold ${
                card.accent ? 'text-signal-300' : 'text-white'
              }`}
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <p className="mt-3 text-sm text-slate-400">
        Estimated savings: <span className="font-medium text-slate-200">
          {report.savingsPercentage.toFixed(1)}%
        </span>{' '}
        · Meterline assumption applied at {report.meterlineDiscountPercent}% on the residual ·{' '}
        <span className="text-slate-500">estimates, not guarantees</span>
      </p>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-white/8 bg-ink-900/60 p-5">
          <h2 className="text-sm font-semibold text-white">Current vs estimated optimized</h2>
          <ComparisonChart
            baseline={report.baselineMonthlyCost}
            optimized={report.optimizedMonthlyCost}
          />
        </section>

        <section className="rounded-xl border border-white/8 bg-ink-900/60 p-5">
          <h2 className="text-sm font-semibold text-white">Contribution of each lever</h2>
          <LeverChart levers={report.levers} />
          <ul className="mt-2 divide-y divide-white/5 text-xs">
            {Object.entries(LEVER_LABELS).map(([key, label]) => (
              <li key={key} className="flex items-center justify-between py-1.5">
                <span className="text-slate-400">{label}</span>
                <span className="font-mono text-slate-200">
                  {formatUsd(Number(report.levers?.[key] ?? 0))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {isHigh ? (
        <section className="mt-6 rounded-xl border border-signal-400/25 bg-signal-400/[0.06] p-5">
          <h2 className="text-base font-semibold text-white">
            Estimated savings exceed $1,000 per month.
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
            That is large enough to justify a contract conversation. The result includes the 20%
            Meterline committed-capacity assumption, labeled as an assignment assumption — not a
            provider-wide discount.
          </p>
          <a
            href="#lead"
            className="mt-4 inline-flex rounded-lg bg-signal-400 px-4 py-2.5 text-sm font-semibold text-ink-950 hover:bg-signal-300"
          >
            Talk to Meterline
          </a>
        </section>
      ) : null}

      {isLimited ? (
        <section className="mt-6 rounded-xl border border-white/10 bg-ink-900/60 p-5">
          <h2 className="text-base font-semibold text-white">
            The honest answer: limited optimization opportunity.
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
            Modeled savings are {formatUsd(report.monthlySavings)} per month (
            {report.savingsPercentage.toFixed(1)}%). That usually means this workload is already
            close to the cheapest documented configuration, or the provider does not document the
            levers that could help. We will not inflate the estimate. Price changes are the most
            likely source of future savings.
          </p>
          <a
            href="#lead"
            className="mt-4 inline-flex rounded-lg border border-white/10 px-4 py-2.5 text-sm font-medium text-slate-100 hover:border-white/20"
          >
            Get price-drop alerts
          </a>
        </section>
      ) : null}

      {!isHigh && !isLimited ? (
        <section className="mt-6 rounded-xl border border-white/10 bg-ink-900/60 p-5">
          <h2 className="text-base font-semibold text-white">A meaningful, but not guaranteed, gap.</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
            The modeled savings depend on whether routing and caching assumptions fit your traffic.
            Pressure-test them with your team before changing production behavior.
          </p>
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-white">Top eligible optimization options</h2>
        {options.length === 0 ? (
          <p className="mt-2 text-sm leading-6 text-slate-400">
            No lever is eligible for this workload with the current catalogue — for example, a
            provider may not document batch pricing, or no smaller tier exists.
          </p>
        ) : (
          <ol className="mt-3 grid gap-3 lg:grid-cols-3">
            {options.map((option, index) => (
              <li key={`${option.lever}-${index}`} className="rounded-xl border border-white/8 bg-ink-900/60 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-slate-500">#{index + 1}</span>
                  <span className="font-mono text-sm text-signal-300">
                    {formatUsd(option.monthlySavings)}/mo
                  </span>
                </div>
                <h3 className="mt-1 text-sm font-semibold text-white">
                  {LEVER_LABELS[option.lever] || option.lever}
                </h3>
                <p className="mt-2 text-xs leading-5 text-slate-400">{option.reason}</p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-white">Per-workload explanation</h2>
        <div className="mt-3 space-y-3">
          {report.lines.map((line) => (
            <article key={`${line.provider}-${line.modelId}-${line.index}`} className="rounded-xl border border-white/8 bg-ink-900/60 p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-white">{line.displayName}</h3>
                  <p className="text-xs text-slate-500">
                    {line.provider} · {line.modelId}
                  </p>
                </div>
                <p className="font-mono text-sm text-slate-200">
                  {formatUsd(line.baselineMonthlyCost)} → {formatUsd(line.optimizedMonthlyCost)}
                </p>
              </div>

              <p className="mt-3 text-sm leading-6 text-slate-300">{line.explanation}</p>

              {line.alternativeModel ? (
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Informational alternative (not added to the total): full-switch to{' '}
                  {line.alternativeModel.displayName} would cost{' '}
                  {formatUsd(line.alternativeModel.monthlyCost)}/mo.
                </p>
              ) : null}

              <ul className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
                {['routing', 'caching', 'batch'].map((key) => {
                  const entry = line.eligibility[key] ?? { eligible: false, reason: '' };
                  return (
                    <li key={key} className="rounded-lg border border-white/5 bg-ink-950/40 p-2.5">
                      <span className="flex items-center gap-1.5 font-medium text-slate-200">
                        <span
                          aria-hidden="true"
                          className={entry.eligible ? 'text-signal-400' : 'text-slate-600'}
                        >
                          {entry.eligible ? '✓' : '—'}
                        </span>
                        {LEVER_LABELS[key]}
                      </span>
                      <span className="mt-1 block leading-5 text-slate-500">{entry.reason}</span>
                    </li>
                  );
                })}
              </ul>

              {line.assumptions?.length > 0 ? (
                <details className="mt-3 text-xs text-slate-500">
                  <summary className="cursor-pointer text-slate-400">Line assumptions</summary>
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {line.assumptions.map((assumption, index) => (
                      <li key={index}>{assumption}</li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-white/8 bg-ink-900/60 p-5">
          <h2 className="text-sm font-semibold text-white">Share the math</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            The public report shows the numbers, lever contributions and assumptions — never your
            email, company, prompts, notes or internal ids. Links are unguessable.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={shareUrl}
              aria-label="Public report URL"
              className="w-full rounded-lg border border-white/10 bg-ink-950/80 px-3 py-2 font-mono text-xs text-slate-300"
              onFocus={(event) => event.target.select()}
            />
            <button
              type="button"
              onClick={copyShareLink}
              className="shrink-0 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-slate-200 hover:border-white/20"
            >
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex text-xs text-signal-300 hover:text-signal-200"
          >
            Open the public report preview ↗
          </a>
        </div>

        <div className="rounded-xl border border-white/8 bg-ink-900/60 p-5">
          <h2 className="text-sm font-semibold text-white">Assumptions behind this report</h2>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-xs leading-5 text-slate-400">
            {report.assumptions.map((assumption, index) => (
              <li key={index}>{assumption}</li>
            ))}
          </ul>
          <p className="mt-3 border-t border-white/5 pt-3 text-xs leading-5 text-slate-500">
            {report.disclaimer}
          </p>
        </div>
      </section>

      <div id="lead" className="mt-8 scroll-mt-24">
        <LeadForm
          reportPublicId={report.publicId}
          source={leadConfig.source}
          heading={leadConfig.heading}
          description={leadConfig.description}
          ctaLabel={leadConfig.ctaLabel}
        />
      </div>
    </div>
  );
}
