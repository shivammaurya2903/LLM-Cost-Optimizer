import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

import { cn } from '../../lib/cn.js';

const Sheet = DialogPrimitive.Root;
const SheetTrigger = DialogPrimitive.Trigger;
const SheetClose = DialogPrimitive.Close;

/** @param {{ side?: 'left'|'right' } & React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>} props */
function SheetContent({ className, children, side = 'left', ...props }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="animate-tp-fade-in fixed inset-0 z-50 bg-slate-900/40" />
      <DialogPrimitive.Content
        data-slot="sheet-content"
        className={cn(
          'animate-tp-slide-in-left fixed inset-y-0 z-50 flex w-72 flex-col bg-card shadow-xl outline-none',
          side === 'left' ? 'left-0 border-r border-border' : 'right-0 border-l border-border',
          className,
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          aria-label="Close menu"
          className="absolute top-4 right-3 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X aria-hidden="true" className="size-4" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/** @param {React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>} props */
function SheetTitle({ className, ...props }) {
  return (
    <DialogPrimitive.Title
      className={cn('text-sm font-semibold text-foreground', className)}
      {...props}
    />
  );
}

/** @param {React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>} props */
function SheetDescription({ className, ...props }) {
  return (
    <DialogPrimitive.Description
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}

export { Sheet, SheetTrigger, SheetClose, SheetContent, SheetTitle, SheetDescription };
