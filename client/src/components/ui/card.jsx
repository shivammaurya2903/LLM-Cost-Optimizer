import { cn } from '../../lib/cn.js';

/** @param {React.ComponentPropsWithoutRef<'div'>} props */
function Card({ className, ...props }) {
  return (
    <div
      data-slot="card"
      className={cn(
        'rounded-xl border border-border bg-card text-card-foreground shadow-card',
        className,
      )}
      {...props}
    />
  );
}

/** @param {React.ComponentPropsWithoutRef<'div'>} props */
function CardHeader({ className, ...props }) {
  return <div data-slot="card-header" className={cn('flex flex-col gap-1 p-5', className)} {...props} />;
}

/** @param {React.ComponentPropsWithoutRef<'h3'>} props */
function CardTitle({ className, ...props }) {
  return (
    <h3
      data-slot="card-title"
      className={cn('text-sm font-semibold leading-none tracking-tight text-foreground', className)}
      {...props}
    />
  );
}

/** @param {React.ComponentPropsWithoutRef<'p'>} props */
function CardDescription({ className, ...props }) {
  return (
    <p
      data-slot="card-description"
      className={cn('text-sm leading-6 text-muted-foreground', className)}
      {...props}
    />
  );
}

/** @param {React.ComponentPropsWithoutRef<'div'>} props */
function CardContent({ className, ...props }) {
  return <div data-slot="card-content" className={cn('p-5 pt-0', className)} {...props} />;
}

/** @param {React.ComponentPropsWithoutRef<'div'>} props */
function CardFooter({ className, ...props }) {
  return (
    <div
      data-slot="card-footer"
      className={cn('flex items-center justify-between gap-3 border-t border-border px-5 py-3.5', className)}
      {...props}
    />
  );
}

export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter };
