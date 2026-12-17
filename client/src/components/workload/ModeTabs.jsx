import { NavLink } from 'react-router-dom';

import { cn } from '../../lib/cn.js';

const ITEM_CLASS =
  'inline-flex items-center justify-center rounded-md px-3 py-1.5 text-sm font-medium transition-colors';

/** @param {{ isActive: boolean }} state */
function tabClass({ isActive }) {
  return cn(
    ITEM_CLASS,
    isActive
      ? 'border border-border bg-card text-foreground shadow-xs'
      : 'border border-transparent text-muted-foreground hover:text-foreground',
  );
}

/**
 * Segmented switch between the manual workload form and the plain-English
 * intake. NavLink sets aria-current="page" on the active option for free.
 */
export default function ModeTabs() {
  return (
    <div
      role="group"
      aria-label="Workload input mode"
      className="inline-flex items-center gap-1 rounded-lg bg-muted p-1"
    >
      <NavLink to="/app/new" end className={tabClass}>
        Manual entry
      </NavLink>
      <NavLink to="/app/new/describe" className={tabClass}>
        Plain English
      </NavLink>
    </div>
  );
}
