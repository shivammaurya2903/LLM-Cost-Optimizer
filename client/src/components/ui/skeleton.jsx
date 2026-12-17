import { cn } from '../../lib/cn.js';

/** @param {React.ComponentPropsWithoutRef<'div'>} props */
function Skeleton({ className, ...props }) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('animate-pulse rounded-md bg-slate-200/80', className)}
      {...props}
    />
  );
}

export { Skeleton };
