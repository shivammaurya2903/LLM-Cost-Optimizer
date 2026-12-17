import { cn } from '../../lib/cn.js';

/** @param {React.ComponentPropsWithoutRef<'table'>} props */
function Table({ className, ...props }) {
  return (
    <div data-slot="table-container" className="relative w-full overflow-x-auto">
      <table
        data-slot="table"
        className={cn('w-full caption-bottom border-collapse text-sm', className)}
        {...props}
      />
    </div>
  );
}

/** @param {React.ComponentPropsWithoutRef<'thead'>} props */
function TableHeader({ className, ...props }) {
  return <thead data-slot="table-header" className={cn('[&_tr]:border-b', className)} {...props} />;
}

/** @param {React.ComponentPropsWithoutRef<'tbody'>} props */
function TableBody({ className, ...props }) {
  return (
    <tbody
      data-slot="table-body"
      className={cn('[&_tr:last-child]:border-0', className)}
      {...props}
    />
  );
}

/** @param {React.ComponentPropsWithoutRef<'tr'>} props */
function TableRow({ className, ...props }) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        'border-b border-border transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted',
        className,
      )}
      {...props}
    />
  );
}

/** @param {React.ComponentPropsWithoutRef<'th'>} props */
function TableHead({ className, ...props }) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        'h-9 px-3 text-left align-middle text-[11px] font-medium tracking-wide text-muted-foreground uppercase whitespace-nowrap',
        className,
      )}
      {...props}
    />
  );
}

/** @param {React.ComponentPropsWithoutRef<'td'>} props */
function TableCell({ className, ...props }) {
  return (
    <td
      data-slot="table-cell"
      className={cn('px-3 py-3 align-middle text-foreground', className)}
      {...props}
    />
  );
}

/** @param {React.ComponentPropsWithoutRef<'caption'>} props */
function TableCaption({ className, ...props }) {
  return (
    <caption data-slot="table-caption" className={cn('mt-4 text-sm text-muted-foreground', className)} {...props} />
  );
}

export { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableCaption };
