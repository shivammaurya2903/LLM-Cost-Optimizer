import { cn } from '../../lib/cn.js';

/** @param {React.ComponentPropsWithoutRef<'textarea'>} props */
function Textarea({ className, ...props }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex min-h-20 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground shadow-xs transition-colors outline-none',
        'placeholder:text-subtle-foreground',
        'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
        'aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/20',
        'disabled:cursor-not-allowed disabled:bg-muted/60 disabled:opacity-70',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
