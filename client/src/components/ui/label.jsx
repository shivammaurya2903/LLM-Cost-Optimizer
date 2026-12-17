import * as LabelPrimitive from '@radix-ui/react-label';

import { cn } from '../../lib/cn.js';

/** @param {React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>} props */
function Label({ className, ...props }) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        'flex select-none items-center gap-1.5 text-sm font-medium leading-none text-foreground',
        'peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
        className,
      )}
      {...props}
    />
  );
}

export { Label };
