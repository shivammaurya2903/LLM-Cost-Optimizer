import { cn } from '../../lib/cn.js';

/**
 * Empty and zero states. Always explains what is missing and offers the next
 * concrete action instead of leaving a blank panel.
 * @param {{
 *   icon?: React.ElementType,
 *   title: string,
 *   description: React.ReactNode,
 *   action?: React.ReactNode,
 *   className?: string,
 * }} props
 */
export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-card px-6 py-14 text-center',
        className,
      )}
    >
      {Icon ? (
        <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-muted/60">
          <Icon aria-hidden="true" className="size-5 text-muted-foreground" />
        </div>
      ) : null}
      <h2 className="mt-4 text-base font-semibold text-foreground">{title}</h2>
      <div className="mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">{description}</div>
      {action ? <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{action}</div> : null}
    </div>
  );
}
