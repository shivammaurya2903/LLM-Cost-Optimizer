/**
 * Field chrome for the review form: label, provenance/needs-input badges, hint
 * and error, all wired with described-by ids. Mirrors FormField's styling while
 * allowing React nodes next to the label.
 * @param {{
 *   id: string,
 *   label: string,
 *   hint?: string,
 *   error?: string,
 *   badge?: import('react').ReactNode,
 *   children: import('react').ReactNode
 * }} props
 */
export default function ReviewField({ id, label, hint, error, badge, children }) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="block text-sm font-medium text-slate-200">
          {label}
        </label>
        {badge}
      </div>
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
