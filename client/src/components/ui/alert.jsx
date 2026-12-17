import { cva } from 'class-variance-authority';

import { cn } from '../../lib/cn.js';

const alertVariants = cva(
  'relative flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'border-border bg-card text-foreground [&>svg]:text-muted-foreground',
        info: 'border-primary-muted bg-primary-soft text-foreground [&>svg]:text-primary',
        success: 'border-success-border bg-success-soft text-foreground [&>svg]:text-success',
        warning: 'border-warning-border bg-warning-soft text-foreground [&>svg]:text-warning',
        destructive: 'border-danger-border bg-danger-soft text-foreground [&>svg]:text-danger',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

/** @param {{ className?: string, variant?: 'default'|'info'|'success'|'warning'|'destructive' } & React.ComponentPropsWithoutRef<'div'>} props */
function Alert({ className, variant, ...props }) {
  return <div role="alert" data-slot="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}

/** @param {React.ComponentPropsWithoutRef<'div'>} props */
function AlertTitle({ className, ...props }) {
  return (
    <div data-slot="alert-title" className={cn('text-sm font-medium text-foreground', className)} {...props} />
  );
}

/** @param {React.ComponentPropsWithoutRef<'div'>} props */
function AlertDescription({ className, ...props }) {
  return (
    <div
      data-slot="alert-description"
      className={cn('text-sm leading-6 text-muted-foreground', className)}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription, alertVariants };
