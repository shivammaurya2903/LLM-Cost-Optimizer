/**
 * Shared field chrome: label, hint, error, and described-by wiring helpers.
 * @param {{
 *   id: string,
 *   label: string,
 *   hint?: string,
 *   error?: string,
 *   className?: string,
 *   children: import('react').ReactNode
 * }} props
 */
export default function FormField({ id, label, hint, error, className = '', children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-slate-200">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {hint && !error ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs leading-5 text-slate-500">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs leading-5 text-rose-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * @param {string} id
 * @param {{ hint?: string, error?: string }} [options]
 * @returns {string|undefined}
 */
export function describedBy(id, options = {}) {
  const ids = [];
  if (options.hint && !options.error) ids.push(`${id}-hint`);
  if (options.error) ids.push(`${id}-error`);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

export const inputClass =
  'w-full rounded-lg border border-white/10 bg-ink-950/80 px-3 py-2 text-sm text-slate-100 shadow-sm transition-colors placeholder:text-slate-600 focus:border-signal-400 focus:outline-none focus:ring-2 focus:ring-signal-400/25 aria-[invalid=true]:border-rose-400/60';

export const selectClass = `${inputClass} pr-8`;
