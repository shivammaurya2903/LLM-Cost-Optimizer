import { useState } from 'react';

import {
  MONTHLY_SPEND_BANDS,
  MONTHLY_SPEND_BAND_LABELS,
} from '@tokenpilot/shared';

import { describedBy, FormField, inputClass, selectClass } from '../FormField.jsx';
import { api } from '../../lib/api.js';

/**
 * Lead capture form. Collects only consented contact details plus an optional
 * spend band; the report id is linked server-side. No credentials are requested.
 *
 * @param {{
 *   reportPublicId: string,
 *   source: 'dashboard'|'price_alerts'|'public_report'|'landing',
 *   heading: string,
 *   description: string,
 *   ctaLabel: string
 * }} props
 */
export default function LeadForm({ reportPublicId, source, heading, description, ctaLabel }) {
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [band, setBand] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  /** @param {import('react').FormEvent} event */
  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Enter a work email address.');
      return;
    }

    setSubmitting(true);
    try {
      await api.createLead({
        email: email.trim(),
        company: company.trim() || undefined,
        role: role.trim() || undefined,
        monthlySpendBand: band || undefined,
        reportPublicId,
        source,
      });
      setStatus('success');
    } catch (requestError) {
      setStatus('error');
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'The request could not be submitted. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (status === 'success') {
    return (
      <div className="rounded-xl border border-signal-400/25 bg-signal-400/[0.06] p-5" role="status">
        <h3 className="text-base font-semibold text-white">Thanks — we received your details.</h3>
        <p className="mt-2 text-sm leading-6 text-slate-300">
          We’ll only use this to follow up about this report. No provider credentials were
          requested, and your email is never shown on the public report.
        </p>
      </div>
    );
  }

  const emailError = status === 'error' ? error : '';

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-xl border border-white/8 bg-ink-900/60 p-5"
    >
      <h3 className="text-base font-semibold text-white">{heading}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <FormField id="lead-email" label="Work email" error={emailError} className="sm:col-span-2">
          <input
            id="lead-email"
            type="email"
            autoComplete="email"
            required
            className={inputClass}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
            aria-invalid={emailError ? 'true' : undefined}
            aria-describedby={describedBy('lead-email', { error: emailError })}
          />
        </FormField>

        <FormField id="lead-company" label="Company (optional)" hint="Used only for follow-up.">
          <input
            id="lead-company"
            type="text"
            autoComplete="organization"
            className={inputClass}
            value={company}
            onChange={(event) => setCompany(event.target.value)}
          />
        </FormField>

        <FormField id="lead-role" label="Role (optional)">
          <input
            id="lead-role"
            type="text"
            autoComplete="organization-title"
            className={inputClass}
            value={role}
            onChange={(event) => setRole(event.target.value)}
            placeholder="e.g. Platform lead"
          />
        </FormField>

        <FormField
          id="lead-spend"
          label="Monthly LLM spend (optional)"
          hint="Helps us make the follow-up relevant."
          className="sm:col-span-2"
        >
          <select
            id="lead-spend"
            className={selectClass}
            value={band}
            onChange={(event) => setBand(event.target.value)}
          >
            <option value="">Prefer not to say</option>
            {MONTHLY_SPEND_BANDS.map((spendBand) => (
              <option key={spendBand} value={spendBand}>
                {MONTHLY_SPEND_BAND_LABELS[spendBand]}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-sm text-xs leading-5 text-slate-500">
          We store your contact details separately from the public report. No spam, no credential
          requests.
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-signal-400 px-4 py-2.5 text-sm font-semibold text-ink-950 hover:bg-signal-300 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? 'Sending…' : ctaLabel}
        </button>
      </div>
    </form>
  );
}
