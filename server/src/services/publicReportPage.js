import { toBooleanFlag, toFiniteNumber } from '@tokenpilot/shared';

import { disclaimerFor, PUBLIC_DISCLAIMER } from './publicReport.js';

/**
 * Escapes text for HTML text and attribute contexts.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  const replacements = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return String(value ?? '').replace(/[&<>"']/g, (character) => replacements[character]);
}

/**
 * @param {number|string|null|undefined} value
 * @returns {string}
 */
function usd(value) {
  const amount = toFiniteNumber(value, 0);
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Server-rendered public report page with Open Graph / Twitter metadata.
 * All dynamic text is escaped; there are no scripts and no external assets.
 *
 * @param {Record<string, any>} report sanitized public report
 * @param {{ publicApiUrl: string, publicAppUrl: string }} urls
 * @returns {string} complete HTML document
 */
export function renderPublicReportPage(report, urls) {
  const apiBase = urls.publicApiUrl.replace(/\/$/, '');
  const appBase = urls.publicAppUrl.replace(/\/$/, '');
  const publicId = encodeURIComponent(String(report.publicId ?? ''));
  const pageUrl = `${apiBase}/r/${publicId}`;
  const imageUrl = `${apiBase}/api/reports/${publicId}/og.png`;

  const title = `LLM cost report: ${usd(report.monthlySavings)}/mo estimated savings`;
  const description = `Current ${usd(report.baselineMonthlyCost)}/mo → optimized ${usd(
    report.optimizedMonthlyCost,
  )}/mo (${toFiniteNumber(report.savingsPercentage, 0).toFixed(1)}% estimated). Prices checked ${
    report.pricingCheckedAt || 'date unavailable'
  }. Estimates, not guarantees.`;

  const meterlinePercent = toFiniteNumber(report.meterlineDiscountPercent ?? 20, 0);
  const leverLabels = {
    routing: 'Intelligent routing',
    downgrade: 'Model downgrade',
    caching: 'Prompt caching',
    batch: 'Batch processing',
    meterline:
      meterlinePercent === 20
        ? 'Meterline 20% assumption'
        : meterlinePercent > 0
          ? `Meterline ${meterlinePercent}% assumption`
          : 'Meterline scenario disabled',
  };

  const leverRows = Object.entries(leverLabels)
    .map(
      ([key, label]) => `
        <tr>
          <td>${escapeHtml(label)}</td>
          <td class="num">${usd(Number(report.levers?.[key] ?? 0))}</td>
        </tr>`,
    )
    .join('');

  const lines = Array.isArray(report.lines) ? report.lines : [];
  const lineCards = lines
    .map(
      (line) => `
      <article class="card">
        <div class="row">
          <h3>${escapeHtml(line.displayName || line.modelId)}</h3>
          <span class="muted">${escapeHtml(line.provider)}</span>
        </div>
        <p class="explain">${escapeHtml(line.explanation)}</p>
        <table class="kv">
          <tr><td>Current</td><td class="num">${usd(line.baselineMonthlyCost)}</td></tr>
          <tr><td>Estimated optimized</td><td class="num">${usd(line.optimizedMonthlyCost)}</td></tr>
          <tr><td>Estimated savings</td><td class="num accent">${usd(line.monthlySavings)}</td></tr>
        </table>
        <ul class="reasons">
          ${['routing', 'caching', 'batch']
            .map((key) => {
              const entry = line.eligibility?.[key] ?? {};
              return `<li><strong>${escapeHtml(leverLabels[key])}:</strong> ${escapeHtml(
                entry.reason ||
                  (toBooleanFlag(entry.eligible, false) === true ? 'eligible' : 'not eligible'),
              )}</li>`;
            })
            .join('')}
        </ul>
        ${
          line.alternativeModel
            ? `<p class="muted small">Alternative full-switch model: ${escapeHtml(
                line.alternativeModel.displayName || line.alternativeModel.modelId,
              )} at ${usd(line.alternativeModel.monthlyCost)}/mo (informational, not included in the total).</p>`
            : ''
        }
        ${
          Array.isArray(line.assumptions) && line.assumptions.length > 0
            ? `<p class="muted small">Line assumptions: ${line.assumptions
                .map((item) => escapeHtml(item))
                .join(' · ')}</p>`
            : ''
        }
      </article>`,
    )
    .join('');

  const assumptions = Array.isArray(report.assumptions) ? report.assumptions : [];
  const assumptionItems = assumptions.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
  const disclaimer =
    typeof report.disclaimer === 'string' && report.disclaimer.trim() !== ''
      ? report.disclaimer
      : meterlinePercent === 20
        ? PUBLIC_DISCLAIMER
        : disclaimerFor(meterlinePercent);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, noarchive">
  <title>${escapeHtml(title)} — TokenPilot</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="TokenPilot">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(pageUrl)}">
  <meta property="og:image" content="${escapeHtml(imageUrl)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(imageUrl)}">
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #070b14; color: #cbd5e1; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; line-height: 1.55; }
    .wrap { max-width: 900px; margin: 0 auto; padding: 40px 20px 64px; }
    header .brand { color: #2dd4bf; font-weight: 700; letter-spacing: .02em; }
    h1 { color: #f8fafc; font-size: 30px; line-height: 1.15; margin: 18px 0 8px; }
    h2 { color: #f1f5f9; font-size: 18px; margin: 32px 0 12px; }
    h3 { color: #f1f5f9; font-size: 15px; margin: 0; }
    p { margin: 8px 0; }
    .muted { color: #94a3b8; }
    .small { font-size: 12px; }
    .eyebrow { text-transform: uppercase; letter-spacing: .16em; font-size: 11px; color: #2dd4bf; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
    .card { background: #0b1220; border: 1px solid rgba(255,255,255,.07); border-radius: 12px; padding: 16px; margin-bottom: 12px; }
    .stat { background: #0b1220; border: 1px solid rgba(255,255,255,.07); border-radius: 12px; padding: 14px; }
    .stat .label { font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: .08em; }
    .stat .value { color: #f8fafc; font-size: 22px; font-variant-numeric: tabular-nums; margin-top: 4px; }
    .accent { color: #5eead4; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,.05); font-size: 14px; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .row { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
    .explain { color: #cbd5e1; font-size: 13px; }
    .reasons { margin: 10px 0 0; padding-left: 18px; color: #94a3b8; font-size: 12px; }
    .reasons li { margin: 3px 0; }
    .cta { display: inline-block; margin-top: 12px; background: #2dd4bf; color: #070b14; text-decoration: none; font-weight: 700; padding: 10px 16px; border-radius: 8px; }
    .note { border: 1px solid rgba(251,191,36,.25); background: rgba(251,191,36,.06); color: #fde68a; border-radius: 10px; padding: 12px 14px; font-size: 13px; }
    footer { margin-top: 36px; border-top: 1px solid rgba(255,255,255,.06); padding-top: 16px; color: #64748b; font-size: 12px; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="brand">TokenPilot</div>
      <div class="eyebrow" style="margin-top:14px">Public cost report</div>
      <h1>${usd(report.baselineMonthlyCost)} → ${usd(report.optimizedMonthlyCost)} per month</h1>
      <p class="muted">Estimated ${usd(report.monthlySavings)} monthly savings (${toFiniteNumber(
        report.savingsPercentage,
        0,
      ).toFixed(1)}%), ${usd(report.annualSavings)} annualized. Prices checked ${escapeHtml(
        report.pricingCheckedAt || 'date unavailable',
      )}.</p>
    </header>

    <div class="grid" style="margin-top:20px">
      <div class="stat"><div class="label">Current monthly</div><div class="value">${usd(
        report.baselineMonthlyCost,
      )}</div></div>
      <div class="stat"><div class="label">Estimated optimized</div><div class="value accent">${usd(
        report.optimizedMonthlyCost,
      )}</div></div>
      <div class="stat"><div class="label">Estimated monthly savings</div><div class="value">${usd(
        report.monthlySavings,
      )}</div></div>
      <div class="stat"><div class="label">Annualized</div><div class="value">${usd(
        report.annualSavings,
      )}</div></div>
    </div>

    <h2>Where the estimate comes from</h2>
    <div class="card">
      <table>
        <tbody>${leverRows}</tbody>
      </table>
      <p class="muted small">Optimizations are applied sequentially so no token receives two discounts.</p>
    </div>

    <h2>Workloads</h2>
    ${lineCards || '<p class="muted">No workload detail available.</p>'}

    ${
      assumptions.length > 0
        ? `<h2>Assumptions</h2><div class="card"><ul class="reasons">${assumptionItems}</ul></div>`
        : ''
    }

    <p class="note">${escapeHtml(disclaimer)}</p>

    <p><a class="cta" href="${escapeHtml(appBase)}/workload">Analyze your own workload</a></p>

    <footer>
      Generated by TokenPilot from user-supplied workload estimates and provider pricing snapshots.
      This page does not contain the submitter’s identity, email, prompts or notes.
    </footer>
  </div>
</body>
</html>`;
}
