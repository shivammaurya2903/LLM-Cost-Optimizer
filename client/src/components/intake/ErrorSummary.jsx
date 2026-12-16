/**
 * The only role="alert" surface in the intake/review flow: a summary of an
 * extraction or report-creation failure. Nothing is hidden or auto-retried.
 * @param {{
 *   title?: string,
 *   message?: string,
 *   code?: string|null,
 *   className?: string
 * }} props
 */
export default function ErrorSummary({
  title = 'Something went wrong',
  message = '',
  code = null,
  className = '',
}) {
  return (
    <div
      role="alert"
      className={`rounded-lg border border-rose-400/25 bg-rose-400/[0.06] px-4 py-3 text-sm leading-6 text-rose-100 ${className}`}
    >
      <p className="font-medium text-rose-100">{title}</p>
      {message ? <p className="mt-1 text-rose-100/90">{message}</p> : null}
      {code ? (
        <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-rose-200/70">
          Error code: {code}
        </p>
      ) : null}
    </div>
  );
}
