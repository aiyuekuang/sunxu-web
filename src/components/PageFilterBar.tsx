import { DownOutlined, UpOutlined } from '@ant-design/icons';
import { Button, Input, Select } from 'antd';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { FilterBar } from './FilterBar';
import { QuickDateRangePicker } from './QuickDateRangePicker';
import { RemoteSelect } from './RemoteSelect';

/** 栅格列数断点（与 styles.css 中 sxw-page-filter 容器查询保持一致） */
const FILTER_COLUMN_BREAKPOINTS: readonly (readonly [
  minWidth: number,
  columns: number,
])[] = [
  [1280, 4],
  [992, 3],
  [576, 2],
];

function getFilterColumns(width: number): number {
  for (const [minWidth, columns] of FILTER_COLUMN_BREAKPOINTS) {
    if (width >= minWidth) return columns;
  }
  return 1;
}

export type PageFilterOption<Value extends string | number = string | number> = {
  label: string;
  value: Value;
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
  /** 控件最大宽度提示。单字段布局按此宽度排列，空间不足时收窄。 */
  width?: number | string;
  /** 占据的栅格列数；仅在容器至少 2 列时生效 */
  span?: 1 | 2;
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
  | ([NonNullable<Value>] extends [string | number]
      ? PageFilterFieldBase<Key> & {
          control: 'select';
          options: readonly PageFilterOption<Extract<Value, string | number>>[];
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

export type PageFilterSubmitActions = {
  submit: () => void;
  reset: () => void;
};

export type PageFilterBarProps<Values extends object> = {
  schema: PageFilterSchema<Values>;
  value: Readonly<Values>;
  onChange: (nextValue: Values) => void;
  optionSources?: Readonly<Record<string, PageFilterOptionSource>>;
  /**
   * 值应用时机：`change`（默认）控件变更即时回调 onChange；
   * `submit` 控件先编辑草稿，点击“查询”时才提交 onChange 并触发 onSubmit。
   */
  applyMode?: 'change' | 'submit';
  /** `applyMode: 'submit'` 时点击“查询”触发；入参与已提交的 onChange 一致 */
  onSubmit?: (values: Values) => void;
  /** `applyMode: 'submit'` 时点击“重置”触发；未提供时回退为清空全部字段并回调 onChange */
  onReset?: () => void;
  /** Replaces the default query and reset controls in submit mode. */
  renderSubmitActions?: (actions: PageFilterSubmitActions) => ReactNode;
  className?: string;
};

/** Renders page-owned filter fields; values, option loading, and query effects stay with the host. */
export function PageFilterBar<Values extends object>({
  schema,
  value,
  onChange,
  optionSources,
  applyMode = 'change',
  onSubmit,
  onReset,
  renderSubmitActions,
  className,
}: PageFilterBarProps<Values>) {
  const generatedId = useId().replace(/:/g, '');
  const contentRef = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(1);
  const [collapsed, setCollapsed] = useState(true);
  const [draft, setDraft] = useState<Readonly<Values>>(value);
  const submitMode = applyMode === 'submit';
  const singleField = schema.fields.length === 1;

  useLayoutEffect(() => {
    const node = contentRef.current;
    if (!node) return undefined;
    const syncColumns = () => {
      const width = node.getBoundingClientRect().width;
      if (width <= 0) return;
      const next = getFilterColumns(width);
      setColumns((current) => (current === next ? current : next));
    };
    syncColumns();
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(syncColumns);
    observer?.observe(node);
    return () => observer?.disconnect();
  }, []);

  useEffect(() => {
    if (submitMode) setDraft(value);
  }, [submitMode, value]);

  const updateValue = (
    key: Extract<keyof Values, string>,
    next: unknown,
  ) => {
    const base = submitMode ? draft : value;
    const nextValues = { ...base, [key]: next } as Values;
    if (submitMode) {
      setDraft(nextValues);
    } else {
      onChange(nextValues);
    }
  };

  const handleSearch = () => {
    if (!submitMode) return;
    const nextValues = { ...draft } as Values;
    setDraft(nextValues);
    onChange(nextValues);
    onSubmit?.(nextValues);
  };

  const handleReset = () => {
    if (!submitMode) return;
    setDraft(value);
    if (onReset) {
      onReset();
      return;
    }
    const cleared = {
      ...value,
      ...Object.fromEntries(schema.fields.map((field) => [field.key, undefined])),
    } as Values;
    setDraft(cleared);
    onChange(cleared);
  };

  // 栅格容量：收起时只保留一行；操作区占据行内最后一个栅格。
  // 单列（窄容器）纵向堆叠时展示全部字段，不提供收起。
  const baseCapacity =
    columns <= 1
      ? schema.fields.length
      : submitMode
        ? Math.max(columns - 1, 1)
        : columns;
  const overflow = schema.fields.length > baseCapacity;
  const actionsPresent = submitMode || overflow;
  const rowCapacity =
    actionsPresent && columns > 1 ? Math.max(columns - 1, 1) : columns;
  const visibleFields =
    overflow && collapsed
      ? schema.fields.slice(0, rowCapacity)
      : schema.fields;

  const activeValue = submitMode ? draft : value;

  const renderField = (
    field: (typeof schema.fields)[number],
    index: number,
  ) => {
    const controlId = `${generatedId}-field-${index}`;
    const labelId = `${controlId}-label`;
    const currentValue = activeValue[field.key];
    const defaultRangeWidth = singleField ? 320 : 520;
    const controlWidth =
      field.width ?? (field.control === 'dateRange' ? defaultRangeWidth : 240);
    const controlStyle = {
      width: '100%',
      maxWidth: controlWidth,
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
            onChange={(event) => updateValue(field.key, event.target.value)}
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
            id={{ start: controlId, end: `${controlId}-end` }}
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
              } else if (!next && field.allowClear !== false) {
                updateValue(field.key, undefined);
              }
            }}
          />
        );
        break;
    }

    return (
      <div
        className="sxw-page-filter-bar__field"
        key={field.key}
        data-span={field.span === 2 ? '2' : undefined}
      >
        <label
          className="sxw-page-filter-bar__label"
          htmlFor={controlId}
          id={labelId}
        >
          {field.label}
        </label>
        <div
          className="sxw-page-filter-bar__control"
          style={
            singleField ? { width: controlWidth, maxWidth: '100%' } : controlStyle
          }
        >
          {control}
        </div>
      </div>
    );
  };

  return (
    <FilterBar
      ariaLabel={schema.ariaLabel}
      className={['sxw-page-filter-bar', className].filter(Boolean).join(' ')}
    >
      <div className="sxw-page-filter-bar__content" ref={contentRef}>
        <div
          className="sxw-page-filter-bar__fields"
          data-compact={singleField || undefined}
        >
          {visibleFields.map((field, index) => renderField(field, index))}
          {actionsPresent ? (
            <div
              className="sxw-page-filter-bar__actions"
              role="group"
              aria-label="筛选操作"
            >
              {overflow ? (
                <Button
                  type="text"
                  onClick={() => setCollapsed((current) => !current)}
                  aria-expanded={!collapsed}
                  icon={collapsed ? <DownOutlined /> : <UpOutlined />}
                  iconPosition="end"
                >
                  {collapsed ? '展开' : '收起'}
                </Button>
              ) : null}
              {submitMode && (renderSubmitActions ? (
                renderSubmitActions({ submit: handleSearch, reset: handleReset })
              ) : (
                <>
                  <Button onClick={handleReset}>重置</Button>
                  <Button type="primary" onClick={handleSearch}>查询</Button>
                </>
              ))}
            </div>
          ) : null}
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
