import { forwardRef } from 'react';
import type { ReactNode } from 'react';

export type ListFilterBarSchema = {
  ariaLabel: string;
};

export type ListFilterBarProps<Schema extends ListFilterBarSchema> = {
  schema: Schema;
  filters: ReactNode;
  actions: ReactNode;
  measurement: ReactNode;
};

/** Renders the single compact filter toolbar used by ProTableSun. */
export const ListFilterBar = forwardRef<
  HTMLDivElement,
  ListFilterBarProps<ListFilterBarSchema>
>(function ListFilterBar(
  { schema, filters, actions, measurement },
  ref,
) {
  return (
    <div
      ref={ref}
      className="sxw-list-filter-bar"
      role="group"
      aria-label={schema.ariaLabel}
    >
      <div className="sxw-list-filter-bar__items">
        {filters}
      </div>
      <div className="sxw-list-filter-bar__actions">
        {actions}
      </div>
      {measurement}
    </div>
  );
});
