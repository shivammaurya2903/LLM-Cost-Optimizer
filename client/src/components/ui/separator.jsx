import { cn } from '../../lib/cn.js';

/** @param {{ className?: string, orientation?: 'horizontal'|'vertical' } & React.ComponentPropsWithoutRef<'div'>} props */
function Separator({ className, orientation = 'horizontal', ...props }) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      data-slot="separator"
      className={cn(
        'shrink-0 bg-border',
        orientation === 'horizontal' ? 'h-px w-full' : 'h-full w-px',
        className,
      )}
      {...props}
    />
  );
}

export { Separator };
