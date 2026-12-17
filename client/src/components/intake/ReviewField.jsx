import { Label } from '../ui/label.jsx';

/**
 * Field chrome for the review form: label, provenance/needs-input badges, hint
 * and error. Hint and error stay mounted so the control's aria-describedby
 * targets always exist.
 * @param {{
 *   id: string,
 *   label: string,
 *   hint?: string,
 *   error?: string,
 *   badge?: import('react').ReactNode,
 *   required?: boolean,
 *   children: import('react').ReactNode
 * }} props
 */
export default function ReviewField({
  id,
  label,
  hint,
  error,
  badge,
  required = true,
  children,
}) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-1.5">
        <Label htmlFor={id} className="text-sm font-medium text-foreground">
          {label}
        </Label>
        {required ? <span className="sr-only">(required)</span> : null}
        {badge}
      </div>
      <div className="mt-1.5">{children}</div>
      {hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs leading-5 text-subtle-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs leading-5 text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
