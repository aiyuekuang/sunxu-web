import { Input, Select } from 'antd';
import { useId } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { FilterBar } from './FilterBar';
import { QuickDateRangePicker } from './QuickDateRangePicker';
import { RemoteSelect } from './RemoteSelect';

export type PageFilterOption = {
  label: string;
  value: string | number;
  disabled?: boolean;
};

export type PageFilterOptionSource = {
  options?: readonly PageFilterOption[];
  loading?: boolean;
  onSearch?: (keyword: string) => void;
};

type PageFilterFieldBase<Key extends string> = {
  key: Key;
  label: string;
  width?: number | string;
  disabled?: boolean;
};

type PageFilterFieldDefinition<Key extends string, Value> =
  | (Value extends string | undefined
      ? PageFilterFieldBase<Key> & {
          control: 'text';
          placeholder?: string;
          allowClear?: boolean;
        }
      : never)
  | (Value extends string | number | undefined
      ? PageFilterFieldBase<Key> & {
          control: 'select';
          options: readonly PageFilterOption[];
          placeholder?: string;
          allowClear?: boolean;
        }
      : never)
  | (Value extends string | number | undefined
      ? PageFilterFieldBase<Key> & {
          control: 'remoteSelect';
          optionSourceKey: string;
          placeholder?: string;
          allowClear?: boolean;
        }
      : never)
  | (Exclude<Value, undefined> extends ComponentProps<
      typeof QuickDateRangePicker
    >['value']
      ? PageFilterFieldBase<Key> & {
          control: 'dateRange';
          placeholder?: ComponentProps<typeof QuickDateRangePicker>['placeholder'];
          presets?: ComponentProps<typeof QuickDateRangePicker>['presets'];
          disabledDate?: ComponentProps<typeof QuickDateRangePicker>['disabledDate'];
          allowClear?: boolean;
        }
      : never);

export type PageFilterField<Values extends object> = {
  [Key in Extract<keyof Values, string>]: PageFilterFieldDefinition<
    Key,
    Values[Key]
  >;
}[Extract<keyof Values, string>];

export type PageFilterSchema<Values extends object> = {
  ariaLabel: string;
  fields: readonly PageFilterField<Values>[];
  description?: ReactNode;
};

export type PageFilterBarProps<Values extends object> = {
  schema: PageFilterSchema<Values>;
  value: Readonly<Values>;
  onChange: (nextValue: Values) => void;
  optionSources?: Readonly<Record<string, PageFilterOptionSource>>;
  className?: string;
};

/** Renders page-owned filter fields; values, option loading, and query effects stay with the host. */
export function PageFilterBar<Values extends object>({
  schema,
  value,
  onChange,
  optionSources,
  className,
}: PageFilterBarProps<Values>) {
  const generatedId = useId().replace(/:/g, '');

  const updateValue = (key: Extract<keyof Values, string>, next: unknown) => {
    onChange({ ...value, [key]: next } as Values);
  };

  return (
    <FilterBar
      ariaLabel={schema.ariaLabel}
      className={['sxw-page-filter-bar', className].filter(Boolean).join(' ')}
    >
      <div className="sxw-page-filter-bar__content">
        <div className="sxw-page-filter-bar__fields">
          {schema.fields.map((field, index) => {
            const controlId = `${generatedId}-field-${index}`;
            const labelId = `${controlId}-label`;
            const currentValue = value[field.key];
            const controlWidth =
              field.width ?? (field.control === 'dateRange' ? 520 : 240);
            const controlStyle = {
              width: controlWidth,
              maxWidth: '100%',
            };

            let control: ReactNode;
            switch (field.control) {
              case 'text':
                control = (
                  <Input
                    id={controlId}
                    aria-labelledby={labelId}
                    disabled={field.disabled}
                    allowClear={field.allowClear}
                    placeholder={field.placeholder}
                    style={controlStyle}
                    value={
                      currentValue === undefined || currentValue === null
                        ? ''
                        : String(currentValue)
                    }
                    onChange={(event) =>
                      updateValue(field.key, event.target.value)
                    }
                  />
                );
                break;
              case 'select':
                control = (
                  <Select<string | number>
                    id={controlId}
                    aria-labelledby={labelId}
                    disabled={field.disabled}
                    allowClear={field.allowClear}
                    options={[...field.options]}
                    placeholder={field.placeholder}
                    style={controlStyle}
                    value={currentValue as string | number | undefined}
                    onChange={(next) => updateValue(field.key, next)}
                  />
                );
                break;
              case 'remoteSelect': {
                const source = optionSources?.[field.optionSourceKey];
                control = (
                  <RemoteSelect<string | number>
                    id={controlId}
                    aria-labelledby={labelId}
                    disabled={field.disabled}
                    allowClear={field.allowClear}
                    loading={source?.loading}
                    options={source?.options ? [...source.options] : []}
                    placeholder={field.placeholder}
                    style={controlStyle}
                    value={currentValue as string | number | undefined}
                    onSearch={source?.onSearch}
                    onChange={(next) => updateValue(field.key, next)}
                  />
                );
                break;
              }
              case 'dateRange':
                control = (
                  <QuickDateRangePicker
                    id={controlId}
                    aria-labelledby={labelId}
                    disabled={field.disabled}
                    allowClear={field.allowClear}
                    disabledDate={field.disabledDate}
                    placeholder={field.placeholder}
                    presets={field.presets}
                    style={controlStyle}
                    value={
                      currentValue as ComponentProps<
                        typeof QuickDateRangePicker
                      >['value']
                    }
                    onChange={(next) => {
                      const [start, end] = next ?? [];
                      if (start && end) {
                        updateValue(field.key, [start, end]);
                      } else if (field.allowClear) {
                        updateValue(field.key, undefined);
                      }
                    }}
                  />
                );
                break;
            }

            return (
              <div className="sxw-page-filter-bar__field" key={field.key}>
                <label
                  className="sxw-page-filter-bar__label"
                  htmlFor={controlId}
                  id={labelId}
                >
                  {field.label}
                </label>
                <div
                  className="sxw-page-filter-bar__control"
                  style={controlStyle}
                >
                  {control}
                </div>
              </div>
            );
          })}
        </div>
        {schema.description ? (
          <div className="sxw-page-filter-bar__description">
            {schema.description}
          </div>
        ) : null}
      </div>
    </FilterBar>
  );
}
