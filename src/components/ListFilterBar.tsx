import { forwardRef, useId } from 'react';
import type { ReactNode } from 'react';
import { Select } from 'antd';

export type ListFilterField = {
  key: string;
};

export type ListFilterBarSchema = {
  ariaLabel: string;
  fields: readonly unknown[];
};

export type ListFilterScopeField = {
  key: string;
  label: string;
  value: string;
  options: readonly {
    label: string;
    value: string;
    disabled?: boolean;
  }[];
  onChange: (value: string) => void;
};

export type ListFilterBarProps<
  Field extends ListFilterField,
  Schema extends ListFilterBarSchema = ListFilterBarSchema,
> = {
  schema: Schema;
  scopeFields: readonly ListFilterScopeField[];
  fields: readonly Field[];
  renderField: (field: Field) => ReactNode;
  keyword?: ReactNode;
  actions?: ReactNode;
  landmark?: boolean;
};

/** Renders the form-style query scene from a ProTableSun query schema. */
export function ListFilterBar<
  Field extends ListFilterField,
  Schema extends ListFilterBarSchema,
>({
  schema,
  scopeFields,
  fields,
  renderField,
  keyword,
  actions,
  landmark = true,
}: ListFilterBarProps<Field, Schema>) {
  const generatedId = useId().replaceAll(':', '');

  return (
    <div
      className="sxw-list-filter-bar"
      role={landmark ? 'search' : 'group'}
      aria-label={landmark ? schema.ariaLabel : undefined}
    >
      {scopeFields.length > 0 ? (
        <div className="sxw-list-filter-bar__scope-fields">
          {scopeFields.map((scope, index) => {
            const controlId = `${generatedId}-scope-${index}`;
            const labelId = `${controlId}-label`;

            return (
              <div className="sxw-list-filter-bar__scope-field" key={scope.key}>
                <label htmlFor={controlId} id={labelId}>
                  {scope.label}
                </label>
                <Select<string>
                  id={controlId}
                  aria-labelledby={labelId}
                  options={[...scope.options]}
                  value={scope.value}
                  style={{ width: '100%' }}
                  onChange={scope.onChange}
                />
              </div>
            );
          })}
        </div>
      ) : null}
      {keyword || fields.length > 0 ? (
        <div className="sxw-list-filter-bar__fields">
          {keyword}
          {fields.map(renderField)}
        </div>
      ) : null}
      {actions ? <div className="sxw-list-filter-bar__actions">{actions}</div> : null}
    </div>
  );
}

export type ListQuickFilterBarProps<Schema extends ListFilterBarSchema> = {
  schema: Schema;
  keyword?: ReactNode;
  filters: ReactNode;
  actions: ReactNode;
  measurement: ReactNode;
};

/** Renders the compact query scene while leaving responsive fitting to ProTableSun. */
export const ListQuickFilterBar = forwardRef<
  HTMLDivElement,
  ListQuickFilterBarProps<ListFilterBarSchema>
>(function ListQuickFilterBar(
  { schema, keyword, filters, actions, measurement },
  ref,
) {
  return (
    <div
      ref={ref}
      className="sxw-list-schema-workbench__light-query-bar"
      role="group"
      aria-label={schema.ariaLabel}
    >
      {keyword}
      <div className="sxw-list-schema-workbench__light-filter-track">
        {filters}
      </div>
      <div className="sxw-list-schema-workbench__light-query-actions">
        {actions}
      </div>
      {measurement}
    </div>
  );
});
