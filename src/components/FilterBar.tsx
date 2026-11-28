import type { ReactNode } from 'react';

export type FilterBarProps = {
  children: ReactNode;
  actions?: ReactNode;
  ariaLabel: string;
  className?: string;
  /** Disable the search landmark when a nested control owns the query landmark. */
  landmark?: boolean;
};

export function FilterBar({
  children,
  actions,
  ariaLabel,
  className,
  landmark = true,
}: FilterBarProps) {
  return (
    <div
      className={['sxw-filter-bar', className].filter(Boolean).join(' ')}
      role={landmark ? 'search' : 'group'}
      aria-label={landmark ? ariaLabel : undefined}
    >
      <div className="sxw-filter-bar__fields">{children}</div>
      {actions ? <div className="sxw-filter-bar__actions">{actions}</div> : null}
    </div>
  );
}
