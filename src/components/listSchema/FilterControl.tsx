import dayjs, { type Dayjs } from 'dayjs';
import {
  Button,
  ConfigProvider,
  DatePicker,
  Input,
  InputNumber,
  Select,
  Space,
  Spin,
  TreeSelect,
  Typography,
} from 'antd';
import type { DefaultOptionType } from 'antd/es/select';
import type { TreeSelectProps } from 'antd/es/tree-select';
import * as React from 'react';
import { QuickDateRangePicker } from '../QuickDateRangePicker';
import { getListCustomFilterRenderer } from './listCustomFilters';
import type {
  DateRangeValue,
  FieldFilterValue,
  FilterControlKind,
  ListFieldSchema,
  ListFilterValuePath,
  ListOption,
  ListOptionSource,
  ListRendererRegistry,
} from '../listSchema.types';
import { API_DATE_TIME_FORMAT, getFilterPath, getPathValue, parseDynamicFieldKey, serializeApiDateTime, withoutFilterValue } from './utils';

type FilterRendererMap<
  Row,
  FilterValues extends object,
  Key extends string,
  Capabilities extends object,
> = NonNullable<ListRendererRegistry<Row, FilterValues, unknown, Key, Capabilities>['filters']>;

export type ListFilterControlProps<
  Row,
  FilterValues extends object,
  Key extends string,
  Value = FieldFilterValue<FilterValues, Key>,
  Path extends ListFilterValuePath | undefined = undefined,
  Capabilities extends object = object,
> = {
  field: ListFieldSchema<Row, FilterValues, Key, Value, Path, string, Capabilities>;
  value: Value;
  onChange: (value: Value) => void;
  values: Readonly<FilterValues>;
  fixedContext?: Readonly<Record<string, unknown>>;
  dependencyPaths?: Readonly<Record<string, readonly (string | number)[]>>;
  optionSource?: ListOptionSource<FilterValues>;
  /** Applied labels resolved by the workbench, including selections outside the current page. */
  selectedOptions?: readonly ListOption[];
  renderers?: FilterRendererMap<Row, FilterValues, Key, Capabilities>;
  capabilities?: Readonly<Capabilities>;
  id: string;
  ariaLabel?: string;
  errorId?: string;
  disabled?: boolean;
  size?: 'small' | 'middle' | 'large';
};

type OptionRequest = { cursor?: string; append: boolean };

type RemoteOptionState = {
  items: readonly ListOption[];
  loading: boolean;
  error?: unknown;
  nextCursor?: string;
};

type OptionSourceResult = {
  items: readonly ListOption[];
  nextCursor?: string;
};

type SharedOptionRequest = {
  controller: AbortController;
  subscribers: Map<AbortSignal, {
    resolve: (result: OptionSourceResult) => void;
    reject: (error: unknown) => void;
    onAbort: () => void;
  }>;
  settled: boolean;
};

const dateControlStyle: React.CSSProperties = { inlineSize: '100%', minInlineSize: 0 };

const sharedOptionRequests = new Map<string, SharedOptionRequest>();
const optionSourceIds = new WeakMap<Function, number>();
const optionContextObjectIds = new WeakMap<object, number>();
let nextOptionSourceId = 1;
let nextOptionContextId = 1;

function getOptionSourceId(source: ListOptionSource<any>): number {
  let id = optionSourceIds.get(source);
  if (id === undefined) {
    id = nextOptionSourceId++;
    optionSourceIds.set(source, id);
  }
  return id;
}

function createOptionAbortError() {
  const error = new Error('候选项请求已取消');
  error.name = 'AbortError';
  return error;
}

function getOptionContextIdentity(value: object | Function) {
  const identity = value as object;
  let id = optionContextObjectIds.get(identity);
  if (id === undefined) {
    id = nextOptionContextId++;
    optionContextObjectIds.set(identity, id);
  }
  return id;
}

function serializeOptionValues(values: unknown): string {
  try {
    return JSON.stringify(values, (_key, value: unknown) => {
      if (typeof value === 'function') return `[function:${getOptionContextIdentity(value)}]`;
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const prototype = Object.getPrototypeOf(value);
        if (prototype !== Object.prototype && prototype !== null) {
          return `[object:${getOptionContextIdentity(value)}]`;
        }
        return Object.fromEntries(Object.entries(value).sort(([left], [right]) => left.localeCompare(right)));
      }
      return value;
    }) ?? 'undefined';
  } catch {
    // If the context is cyclic or cannot be serialized safely, skip cross-instance deduplication.
    return `[unserializable:${getOptionContextIdentity(values as object)}]`;
  }
}

function settleSharedOptionRequest(
  key: string,
  request: SharedOptionRequest,
  result: { status: 'success'; value: OptionSourceResult } | { status: 'error'; error: unknown },
) {
  request.settled = true;
  if (sharedOptionRequests.get(key) === request) sharedOptionRequests.delete(key);
  for (const [signal, subscriber] of request.subscribers) {
    signal.removeEventListener('abort', subscriber.onAbort);
    if (signal.aborted) continue;
    if (result.status === 'success') subscriber.resolve(result.value);
    else subscriber.reject(result.error);
  }
  request.subscribers.clear();
}

function requestSharedOptionPage<FilterValues extends object>(
  key: string,
  source: ListOptionSource<FilterValues>,
  context: Parameters<ListOptionSource<FilterValues>>[0],
): Promise<OptionSourceResult> {
  const { signal, ...requestContext } = context;
  if (signal.aborted) {
    return Promise.reject(createOptionAbortError());
  }

  let request = sharedOptionRequests.get(key);
  if (!request) {
    const controller = new AbortController();
    request = { controller, subscribers: new Map(), settled: false };
    sharedOptionRequests.set(key, request);
    const createdRequest = request;
    const promise = Promise.resolve().then(() => {
      if (controller.signal.aborted) throw createOptionAbortError();
      return source({ ...requestContext, signal: controller.signal });
    });
    void promise.then(
      (value) => settleSharedOptionRequest(key, createdRequest, { status: 'success', value }),
      (error: unknown) => settleSharedOptionRequest(key, createdRequest, { status: 'error', error }),
    );
  }

  const activeRequest = request;
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      activeRequest.subscribers.delete(signal);
      signal.removeEventListener('abort', onAbort);
      reject(createOptionAbortError());
      if (!activeRequest.settled && activeRequest.subscribers.size === 0) {
        activeRequest.controller.abort();
        if (sharedOptionRequests.get(key) === activeRequest) sharedOptionRequests.delete(key);
      }
    };
    activeRequest.subscribers.set(signal, { resolve, reject, onAbort });
    signal.addEventListener('abort', onAbort, { once: true });
    if (signal.aborted) {
      onAbort();
    }
  });
}

type EncodedSelectOption = DefaultOptionType & { value: string };
type EncodedTreeNode = NonNullable<TreeSelectProps['treeData']>[number];

const EMPTY_OPTIONS: readonly ListOption[] = [];

const BOOLEAN_OPTIONS: readonly ListOption[] = [
  { label: '是', value: true },
  { label: '否', value: false },
];

function isEmptyFilterValue(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === '' ||
    (Array.isArray(value) && value.length === 0)
  );
}

function normalizeFilterValue(value: unknown): unknown {
  return isEmptyFilterValue(value) ? undefined : value;
}

function isFilterScalar(value: unknown): value is string | number | boolean {
  return (
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  );
}

function encodeOptionValue(value: unknown): string | undefined {
  if (typeof value === 'string') return `s:${value}`;
  if (typeof value === 'boolean') return `b:${value ? '1' : '0'}`;
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `n:${String(value)}`;
  }
  return undefined;
}

function decodeOptionValue(value: unknown): unknown {
  if (typeof value !== 'string') return undefined;
  if (value.startsWith('s:')) return value.slice(2);
  if (value === 'b:1') return true;
  if (value === 'b:0') return false;
  if (value.startsWith('n:')) {
    const numberValue = Number(value.slice(2));
    return Number.isFinite(numberValue) ? numberValue : undefined;
  }
  return undefined;
}

function toSelectOptions(
  options: readonly ListOption[],
): EncodedSelectOption[] {
  return options.flatMap((option) => {
    const value = encodeOptionValue(option.value);
    if (value === undefined) return [];
    return [{ label: option.label, value, disabled: option.disabled }];
  });
}

function toTreeData(options: readonly ListOption[]): EncodedTreeNode[] {
  return options.flatMap((option) => {
    const value = encodeOptionValue(option.value);
    if (value === undefined) return [];
    return [
      {
        key: value,
        value,
        title: option.label,
        disabled: option.disabled,
        children: option.children ? toTreeData(option.children) : undefined,
      },
    ];
  });
}

function encodeControlValue(value: unknown): string | undefined {
  return isFilterScalar(value) ? encodeOptionValue(value) : undefined;
}

function encodeMultipleControlValue(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const encoded = encodeControlValue(item);
    return encoded === undefined ? [] : [encoded];
  });
}

function parseDayjs(value: unknown): Dayjs | undefined {
  if (dayjs.isDayjs(value)) return value.isValid() ? value : undefined;
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed : undefined;
}

function toDateRangeControlValue(value: unknown): [Dayjs, Dayjs] | undefined {
  if (!Array.isArray(value) || value.length !== 2) return undefined;
  const start = parseDayjs(value[0]);
  const end = parseDayjs(value[1]);
  return start && end ? [start, end] : undefined;
}

function toDefaultControlValue(
  control: FilterControlKind,
  value: unknown,
): unknown {
  switch (control) {
    case 'text':
      return value ?? '';
    case 'number':
      return value ?? undefined;
    case 'multiSelect':
      return Array.isArray(value) ? value : [];
    case 'date':
    case 'dateTime':
      return parseDayjs(value) ?? null;
    case 'dateRange':
      return toDateRangeControlValue(value) ?? null;
    case 'select':
    case 'treeSelect':
    case 'boolean':
    case 'custom':
      return value;
  }
}

function toDefaultFilterValue(
  control: FilterControlKind,
  value: unknown,
): unknown {
  switch (control) {
    case 'date': {
      const date = parseDayjs(value);
      return date?.format('YYYY-MM-DD');
    }
    case 'dateTime': {
      const date = parseDayjs(value);
      return date ? serializeApiDateTime(date) : undefined;
    }
    case 'dateRange': {
      if (!Array.isArray(value) || value.length !== 2) return undefined;
      const [start, end] = value;
      if (!dayjs.isDayjs(start) || !dayjs.isDayjs(end)) return undefined;
      if (!start.isValid() || !end.isValid()) return undefined;
      return [
        start.format('YYYY-MM-DD'),
        end.format('YYYY-MM-DD'),
      ] as const satisfies DateRangeValue;
    }
    case 'number':
    case 'multiSelect':
    case 'select':
    case 'treeSelect':
    case 'boolean':
    case 'text':
    case 'custom':
      return value;
  }
}

function getDependencySignature<FilterValues extends object>(
  values: Readonly<FilterValues>,
  dependencies: readonly (keyof FilterValues | string)[] | undefined,
  dependencyPaths?: Readonly<Record<string, readonly (string | number)[]>>,
): string {
  if (!dependencies?.length) return '[]';
  const readValue = (key: keyof FilterValues | string) => {
    const dynamic =
      typeof key === 'string' ? parseDynamicFieldKey(key) : undefined;
    const path = dependencyPaths?.[String(key)] ?? (dynamic
      ? [
        'customFilters',
        dynamic.setKey,
        dynamic.fieldKey,
      ]
      : [String(key)]);
    return getPathValue(values, path);
  };
  try {
    return JSON.stringify(dependencies.map((key) => [key, readValue(key)]));
  } catch {
    return dependencies
      .map((key) => `${String(key)}:${String(readValue(key))}`)
      .join('|');
  }
}

function mergeOptionPages(
  current: readonly ListOption[],
  next: readonly ListOption[],
): readonly ListOption[] {
  const merged = [...current];
  const indexes = new Map<string, number>();
  for (const [index, option] of merged.entries()) {
    const value = encodeOptionValue(option.value);
    if (value !== undefined) indexes.set(value, index);
  }
  for (const option of next) {
    const value = encodeOptionValue(option.value);
    if (value === undefined) continue;
    const existingIndex = indexes.get(value);
    if (existingIndex === undefined) {
      indexes.set(value, merged.length);
      merged.push(option);
    } else {
      const previous = merged[existingIndex];
      merged[existingIndex] = {
        ...previous,
        ...option,
        children: option.children
          ? mergeOptionPages(previous.children ?? [], option.children)
          : previous.children,
      };
    }
  }
  return merged;
}

function containsOption(options: readonly ListOption[], value: unknown): boolean {
  return options.some((option) => Object.is(option.value, value) || containsOption(option.children ?? [], value));
}

function isRemoteOptionControl(control: FilterControlKind): boolean {
  return (
    control === 'select' ||
    control === 'multiSelect' ||
    control === 'treeSelect' ||
    control === 'boolean'
  );
}

/** Keeps the visibility predicate identical to the schema contract. */
function isListFilterControlVisible<
  Row,
  FilterValues extends object,
  Key extends string,
  Capabilities extends object,
>(
  field: ListFieldSchema<Row, FilterValues, Key, any, any, string, Capabilities>,
  values: Readonly<FilterValues>,
): boolean {
  return field.filter?.visibleWhen?.(values) !== false;
}

/** Renders one schema filter control; Form.Item layout, value ownership, and validation stay with the caller. */
export function ListFilterControl<
  Row,
  FilterValues extends object,
  Key extends string,
  Value = FieldFilterValue<FilterValues, Key>,
  Path extends ListFilterValuePath | undefined = undefined,
  Capabilities extends object = object,
>(props: ListFilterControlProps<Row, FilterValues, Key, Value, Path, Capabilities>) {
  const { field, values, fixedContext, dependencyPaths, optionSource } = props;
  const filter = field.filter;
  const sourceKey = filter?.optionSourceKey;
  const remoteOptionsEnabled = Boolean(
    sourceKey && filter?.options === undefined && isRemoteOptionControl(filter.control ?? 'text'),
  );
  const fixedContextKey = serializeOptionValues(fixedContext);
  const dependenciesKey = getDependencySignature(values, filter?.dependencies, dependencyPaths);
  // Replace the picker when its candidate scope changes, including its popup and selected-label cache.
  const optionScopeKey = remoteOptionsEnabled
    ? JSON.stringify([sourceKey, field.key, filter?.control, Boolean(optionSource), dependenciesKey, fixedContextKey])
    : undefined;

  return (
    <ScopedListFilterControl
      key={optionScopeKey}
      {...props}
      remoteOptionsEnabled={remoteOptionsEnabled}
      dependenciesKey={dependenciesKey}
      fixedContextKey={fixedContextKey}
    />
  );
}

function ScopedListFilterControl<
  Row,
  FilterValues extends object,
  Key extends string,
  Value,
  Path extends ListFilterValuePath | undefined,
  Capabilities extends object,
>({
  field,
  value,
  onChange,
  values,
  fixedContext,
  optionSource,
  selectedOptions,
  renderers,
  capabilities,
  id,
  ariaLabel,
  errorId,
  disabled: externallyDisabled = false,
  size,
  remoteOptionsEnabled,
  dependenciesKey,
  fixedContextKey,
}: ListFilterControlProps<Row, FilterValues, Key, Value, Path, Capabilities> & {
  remoteOptionsEnabled: boolean;
  dependenciesKey: string;
  fixedContextKey: string;
}) {
  const filter = field.filter;
  const control = filter?.control ?? 'text';
  const visible = isListFilterControlVisible(field, values);
  const disabled =
    externallyDisabled || (filter?.disabledWhen?.(values) ?? false);
  const sourceKey = filter?.optionSourceKey;
  const hasStaticOptions = filter?.options !== undefined;
  const hasOptionSource = optionSource !== undefined;
  const valuesRef = React.useRef(values);
  const fixedContextRef = React.useRef(fixedContext);
  const optionSourceRef = React.useRef(optionSource);
  const activeRequestRef = React.useRef<{
    id: number;
    controller: AbortController;
  } | null>(null);
  const requestIdRef = React.useRef(0);
  const failedRequestRef = React.useRef<OptionRequest | null>(null);
  const optionCacheRef = React.useRef(new Map<string, ListOption>());
  const optionCacheContextRef = React.useRef<string | undefined>(undefined);
  const [searchText, setSearchText] = React.useState('');
  const [remoteSearch, setRemoteSearch] = React.useState('');
  const [remoteState, setRemoteState] = React.useState<RemoteOptionState>({
    items: EMPTY_OPTIONS,
    loading: remoteOptionsEnabled && hasOptionSource,
  });

  valuesRef.current = values;
  fixedContextRef.current = fixedContext;
  optionSourceRef.current = optionSource;
  const optionCacheContextKey = JSON.stringify([
    sourceKey,
    field.key,
    optionSource ? getOptionSourceId(optionSource) : undefined,
    dependenciesKey,
    fixedContextKey,
    serializeOptionValues(withoutFilterValue(values as Readonly<Record<string, unknown>>, getFilterPath(field))),
  ]);
  if (optionCacheContextRef.current !== optionCacheContextKey) {
    optionCacheRef.current.clear();
    optionCacheContextRef.current = optionCacheContextKey;
  }

  const rememberOptions = React.useCallback((items: readonly ListOption[]) => {
    for (const item of items) {
      const encoded = encodeOptionValue(item.value);
      if (encoded !== undefined) {
        const previous = optionCacheRef.current.get(encoded);
        const merged = previous ? mergeOptionPages([previous], [item])[0] : item;
        optionCacheRef.current.set(encoded, merged);
      }
      if (item.children?.length) rememberOptions(item.children);
    }
  }, []);

  React.useEffect(() => {
    if (!remoteOptionsEnabled || !isRemoteOptionControl(control)) {
      setRemoteSearch('');
      return undefined;
    }
    const timer = window.setTimeout(() => setRemoteSearch(searchText), 300);
    return () => window.clearTimeout(timer);
  }, [control, remoteOptionsEnabled, searchText]);

  const loadPage = React.useCallback(
    async ({ cursor, append }: OptionRequest) => {
      const source = optionSourceRef.current;
      if (!source || !sourceKey) return;

      activeRequestRef.current?.controller.abort();
      const controller = new AbortController();
      const requestId = ++requestIdRef.current;
      activeRequestRef.current = { id: requestId, controller };
      failedRequestRef.current = null;
      setRemoteState((current) => ({
        items: append ? current.items : EMPTY_OPTIONS,
        nextCursor: append ? current.nextCursor : undefined,
        loading: true,
      }));

      try {
        const requestKey = JSON.stringify([
          getOptionSourceId(source),
          sourceKey,
          field.key,
          remoteSearch || undefined,
          cursor,
          dependenciesKey,
          serializeOptionValues(valuesRef.current),
          fixedContextKey,
        ]);
        const result = await requestSharedOptionPage(requestKey, source, {
          fieldKey: field.key,
          search: remoteSearch || undefined,
          cursor,
          values: valuesRef.current,
          fixedContext: fixedContextRef.current,
          signal: controller.signal,
        });
        if (
          controller.signal.aborted ||
          activeRequestRef.current?.id !== requestId
        ) {
          return;
        }
        rememberOptions(result.items);
        setRemoteState((current) => ({
          items: append
            ? mergeOptionPages(current.items, result.items)
            : mergeOptionPages(EMPTY_OPTIONS, result.items),
          loading: false,
          nextCursor: result.nextCursor,
        }));
      } catch (error) {
        if (
          controller.signal.aborted ||
          activeRequestRef.current?.id !== requestId
        ) {
          return;
        }
        failedRequestRef.current = { cursor, append };
        setRemoteState((current) => ({ ...current, loading: false, error }));
      } finally {
        if (activeRequestRef.current?.id === requestId) {
          activeRequestRef.current = null;
        }
      }
    },
    [
      dependenciesKey,
      field.key,
      fixedContextKey,
      rememberOptions,
      optionSource,
      remoteSearch,
      sourceKey,
    ],
  );

  React.useEffect(() => {
    if (!visible || !remoteOptionsEnabled || !isRemoteOptionControl(control)) {
      failedRequestRef.current = null;
      setRemoteState({ items: EMPTY_OPTIONS, loading: false });
      return undefined;
    }
    if (!hasOptionSource) {
      failedRequestRef.current = null;
      setRemoteState({
        items: EMPTY_OPTIONS,
        loading: false,
        error: new Error('候选项数据源未提供'),
      });
      return undefined;
    }

    void loadPage({ append: false });
    return () => {
      requestIdRef.current += 1;
      activeRequestRef.current?.controller.abort();
      activeRequestRef.current = null;
    };
  }, [
    control,
    dependenciesKey,
    hasOptionSource,
    loadPage,
    remoteOptionsEnabled,
    visible,
  ]);

  if (!visible) return null;

  const changeValue = (controlValue: unknown) => {
    const codec = filter?.valueCodec;
    const nextValue = codec?.fromControlValue
      ? codec.fromControlValue(controlValue, values)
      : toDefaultFilterValue(control, controlValue);
    onChange(
      normalizeFilterValue(nextValue) as Value,
    );
  };

  const toControlValue = filter?.valueCodec?.toControlValue;
  const controlValue = toControlValue
    ? toControlValue(value, values)
    : toDefaultControlValue(control, value);
  const selectedValues = control === 'multiSelect'
    ? Array.isArray(controlValue) ? controlValue : []
    : [controlValue];
  const cachedSelectedOptions = selectedValues.flatMap((selectedValue) => {
    const encoded = encodeOptionValue(selectedValue);
    const cached = (encoded ? optionCacheRef.current.get(encoded) : undefined) ??
      selectedOptions?.find((option) => Object.is(option.value, selectedValue));
    return cached && !containsOption(remoteState.items, selectedValue) ? [cached] : [];
  });
  const availableOptions = hasStaticOptions
    ? filter?.options ?? EMPTY_OPTIONS
    : remoteOptionsEnabled
      ? [...remoteState.items, ...cachedSelectedOptions]
      : control === 'boolean'
        ? BOOLEAN_OPTIONS
        : EMPTY_OPTIONS;
  // A restored value can precede its candidate page or no longer be available.
  // Give the control a label for that value so Ant Design never renders the ID.
  const unresolvedOptions: ListOption[] = (control === 'select' || control === 'multiSelect' || control === 'treeSelect')
    ? selectedValues.flatMap((selectedValue) => {
        if (!isFilterScalar(selectedValue) || containsOption(availableOptions, selectedValue)) return [];
        return [{
          value: selectedValue,
          label: remoteState.loading ? '正在加载名称' : remoteState.error ? '名称加载失败' : '名称不可用',
          disabled: true,
        }];
      })
    : [];
  const options = [...availableOptions, ...unresolvedOptions];
  const selectOptions = toSelectOptions(options);
  const treeData = toTreeData(options);
  const controlProps = filter?.controlProps;
  const allowClear = filter?.clearable !== false && (controlProps?.allowClear ?? true);
  const showRemoteSearch = remoteOptionsEnabled;
  const showSearch = controlProps?.showSearch ?? showRemoteSearch;
  const filterOption =
    controlProps?.filterOption ?? (remoteOptionsEnabled ? false : true);
  const encodedControlValue = encodeControlValue(controlValue);
  const encodedMultipleValue = encodeMultipleControlValue(controlValue);
  const describedBy = errorId;
  const invalid = errorId ? true : undefined;

  const requestRetry = () => {
    if (!optionSourceRef.current || !sourceKey || remoteState.loading) return;
    void loadPage(failedRequestRef.current ?? { append: false });
  };
  const loadNextPage = () => {
    if (!remoteState.nextCursor || remoteState.loading) return;
    void loadPage({ cursor: remoteState.nextCursor, append: true });
  };

  const loadNotice = remoteState.error ? (
    <div role="status" aria-live="polite">
      <Space size="small">
        <Typography.Text type="danger">候选项加载失败</Typography.Text>
        {hasOptionSource && sourceKey ? (
          <Button
            type="link"
            htmlType="button"
            size="small"
            onMouseDown={(event) => event.preventDefault()}
            onClick={requestRetry}
          >
            重试
          </Button>
        ) : null}
      </Space>
    </div>
  ) : remoteState.nextCursor ? (
    <div>
      <Button
        type="link"
        htmlType="button"
        size="small"
        loading={remoteState.loading}
        onMouseDown={(event) => event.preventDefault()}
        onClick={loadNextPage}
      >
        加载更多
      </Button>
    </div>
  ) : null;

  const renderPopup = (menu: React.ReactElement) => (
    <>
      {menu}
      {loadNotice ? <div>{loadNotice}</div> : null}
    </>
  );

  const emptyContent = remoteState.loading ? (
    <Space size={6} role="status" aria-live="polite">
      <Spin size="small" />
      <Typography.Text type="secondary">正在加载候选项</Typography.Text>
    </Space>
  ) : (
    '暂无选项'
  );

  if (control === 'custom') {
    const rendererKey = filter?.rendererKey;
    const registeredRenderer = filter ? getListCustomFilterRenderer(filter) : undefined;
    const renderer = registeredRenderer ?? (rendererKey ? renderers?.[rendererKey] : undefined);
    if (!renderer) {
      return (
        <Typography.Text type="danger" role="alert">
          筛选控件暂不可用
        </Typography.Text>
      );
    }
    const renderedControl = renderer({
      fieldKey: field.key,
      value: controlValue,
      onChange: changeValue,
      disabled,
      id,
      errorId,
      capabilities,
    });
    return size
      ? <ConfigProvider componentSize={size}>{renderedControl}</ConfigProvider>
      : renderedControl;
  }

  switch (control) {
    case 'text':
      return (
        <Input
          id={id}
          size={size}
          aria-label={ariaLabel}
          value={controlValue as string}
          disabled={disabled}
          placeholder={filter?.placeholder ?? ariaLabel}
          allowClear={allowClear}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          onChange={(event) => changeValue(event.target.value)}
        />
      );
    case 'number':
      return (
        <InputNumber
          id={id}
          size={size}
          aria-label={ariaLabel}
          value={controlValue as number | string | undefined}
          style={{ width: '100%' }}
          disabled={disabled}
          placeholder={filter?.placeholder ?? ariaLabel}
          allowClear={allowClear}
          min={controlProps?.min}
          precision={controlProps?.precision}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          onChange={changeValue}
        />
      );
    case 'select':
    case 'boolean':
      return (
        <Select<string, EncodedSelectOption>
          id={id}
          size={size}
          aria-label={ariaLabel}
          value={encodedControlValue}
          options={selectOptions}
          disabled={disabled}
          placeholder={
            filter?.placeholder ??
            (control === 'boolean' ? '全部' : ariaLabel)
          }
          allowClear={allowClear}
          showSearch={showSearch}
          optionFilterProp={controlProps?.optionFilterProp ?? 'label'}
          filterOption={filterOption}
          loading={remoteState.loading}
          notFoundContent={emptyContent}
          popupRender={renderPopup}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          onSearch={remoteOptionsEnabled ? setSearchText : undefined}
          onChange={(nextValue) => {
            if (remoteOptionsEnabled) setSearchText('');
            changeValue(decodeOptionValue(nextValue));
          }}
        />
      );
    case 'multiSelect':
      return (
        <Select<string[], EncodedSelectOption>
          id={id}
          size={size}
          aria-label={ariaLabel}
          mode="multiple"
          value={encodedMultipleValue}
          options={selectOptions}
          disabled={disabled}
          placeholder={filter?.placeholder ?? ariaLabel}
          allowClear={allowClear}
          showSearch={showSearch}
          optionFilterProp={controlProps?.optionFilterProp ?? 'label'}
          filterOption={filterOption}
          loading={remoteState.loading}
          notFoundContent={emptyContent}
          popupRender={renderPopup}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          onSearch={remoteOptionsEnabled ? setSearchText : undefined}
          onChange={(nextValue: readonly string[]) => {
            if (remoteOptionsEnabled) setSearchText('');
            changeValue(nextValue.map(decodeOptionValue));
          }}
        />
      );
    case 'treeSelect':
      return (
        <TreeSelect<string, EncodedTreeNode>
          id={id}
          size={size}
          aria-label={ariaLabel}
          value={encodedControlValue}
          treeData={treeData}
          disabled={disabled}
          placeholder={filter?.placeholder ?? ariaLabel}
          allowClear={allowClear}
          showSearch={showSearch}
          treeNodeFilterProp={controlProps?.optionFilterProp ?? 'title'}
          filterTreeNode={filterOption}
          notFoundContent={emptyContent}
          popupRender={renderPopup}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          onSearch={remoteOptionsEnabled ? setSearchText : undefined}
          onChange={(nextValue) => {
            if (remoteOptionsEnabled) setSearchText('');
            changeValue(decodeOptionValue(nextValue));
          }}
        />
      );
    case 'date':
      return (
        <DatePicker
          id={id}
          size={size}
          aria-label={ariaLabel}
          value={controlValue as Dayjs | null}
          style={dateControlStyle}
          disabled={disabled}
          placeholder={filter?.placeholder ?? ariaLabel}
          allowClear={allowClear}
          format="YYYY-MM-DD"
          aria-describedby={describedBy}
          aria-invalid={invalid}
          onChange={changeValue}
        />
      );
    case 'dateRange': {
      const toPickerRange = (range: readonly [string, string]): [Dayjs, Dayjs] =>
        [dayjs(range[0]), dayjs(range[1])];
      const presets = controlProps?.presets?.map(({ label, value }) => ({
        label,
        value: typeof value === 'function' ? () => toPickerRange(value()) : toPickerRange(value),
      }));
      const rangePlaceholder = filter?.placeholder;
      const placeholder: [string, string] = rangePlaceholder
        ? [rangePlaceholder, rangePlaceholder]
        : ['开始日期', '结束日期'];
      return (
        <QuickDateRangePicker
          includeDefaultPresets={false}
          size={size}
          aria-label={ariaLabel}
          id={{ start: `${id}-start`, end: `${id}-end` }}
          value={controlValue as [Dayjs | null, Dayjs | null] | null}
          style={dateControlStyle}
          disabled={disabled}
          placeholder={placeholder}
          allowClear={allowClear}
          format="YYYY-MM-DD"
          presets={presets}
          // Flipping the popup alone can still leave the presets outside a narrow viewport.
          popupAlign={{ overflow: { adjustX: 1, adjustY: 1, shiftX: true, shiftY: true } }}
          styles={{
            popup: {
              container: {
                maxInlineSize: 'calc(100dvw - 16px)',
                maxBlockSize: 'calc(100dvh - 16px)',
                overflow: 'auto',
              },
            },
          }}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          onChange={changeValue}
        />
      );
    }
    case 'dateTime':
      return (
        <DatePicker
          id={id}
          size={size}
          aria-label={ariaLabel}
          value={controlValue as Dayjs | null}
          style={dateControlStyle}
          disabled={disabled}
          placeholder={filter?.placeholder ?? ariaLabel}
          allowClear={allowClear}
          format={API_DATE_TIME_FORMAT}
          showTime
          aria-describedby={describedBy}
          aria-invalid={invalid}
          onChange={changeValue}
        />
      );
  }
}
