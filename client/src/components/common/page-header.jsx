import { cn } from '../../lib/cn.js';

/**
 * Consistent page masthead for workspace pages.
 * @param {{
 *   eyebrow?: string,
 *   title: string,
 *   description?: React.ReactNode,
 *   actions?: React.ReactNode,
 *   className?: string,
 * }} props
 */
export function PageHeader({ eyebrow, title, description, actions, className }) {
  return (
    <header
      className={cn(
        'flex flex-col justify-between gap-4 sm:flex-row sm:items-start',
        className,
      )}
    >
      <div className="min-w-0 max-w-2xl">
        {eyebrow ? (
          <p className="text-[11px] font-medium tracking-[0.14em] text-primary uppercase">{eyebrow}</p>
        ) : null}
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
