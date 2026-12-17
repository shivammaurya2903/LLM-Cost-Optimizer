import { cn } from '../../lib/cn.js';

/**
 * TokenPilot mark: a climb path over a horizon line. Blue for altitude, teal for
 * the optimized baseline. Purely decorative; the wordmark carries the name.
 * @param {{ className?: string }} props
 */
export function LogoMark({ className }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      className={cn('size-7', className)}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 23 L16 7 L27 23" stroke="currentColor" strokeWidth="2.6" />
      <path d="M19 23 L27 23" stroke="#14B8A6" strokeWidth="2.6" className="text-teal" />
      <circle cx="5" cy="23" r="1.9" fill="#14B8A6" />
    </svg>
  );
}

/**
 * Full lockup used in navigation headers.
 * @param {{ className?: string, markClassName?: string, wordClassName?: string, beta?: boolean }} props
 */
export function Logo({ className, markClassName, wordClassName, beta = false }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark className={cn('text-primary', markClassName)} />
      <span className={cn('text-[15px] font-semibold tracking-tight text-foreground', wordClassName)}>
        TokenPilot
      </span>
      {beta ? (
        <span className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] tracking-wide text-muted-foreground uppercase">
          beta
        </span>
      ) : null}
    </span>
  );
}
