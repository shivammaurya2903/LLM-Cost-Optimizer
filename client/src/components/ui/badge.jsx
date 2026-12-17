import { cva } from 'class-variance-authority';

import { cn } from '../../lib/cn.js';

const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap [&_svg]:pointer-events-none [&_svg]:size-3',
  {
    variants: {
      variant: {
        default: 'border-border bg-muted text-muted-foreground',
        primary: 'border-primary/15 bg-primary-soft text-primary',
        success: 'border-success-border bg-success-soft text-success',
        teal: 'border-teal-border bg-teal-soft text-teal-700',
        warning: 'border-warning-border bg-warning-soft text-warning',
        danger: 'border-danger-border bg-danger-soft text-danger',
        outline: 'border-border-strong bg-transparent text-muted-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

/** @param {{ className?: string, variant?: 'default'|'primary'|'success'|'teal'|'warning'|'danger'|'outline' } & React.ComponentPropsWithoutRef<'span'>} props */
function Badge({ className, variant, ...props }) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
