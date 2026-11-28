import {
  CloseOutlined,
  ColumnHeightOutlined,
  DownloadOutlined,
  FilterOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  MoreOutlined,
  ReloadOutlined,
  SearchOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Drawer,
  Dropdown,
  Empty,
  Form,
  Input,
  Modal,
  Pagination,
  Segmented,
  Space,
  Table,
  Tag,
  Tooltip,
  Tree,
  Typography,
} from 'antd';
import type {
  FormInstance,
  TableColumnsType,
  TableProps,
} from 'antd';
import { useAntdResizableHeader } from 'use-antd-resizable-header';
import 'use-antd-resizable-header/dist/style.css';
import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Key, ReactNode, RefObject } from 'react';
import { FilterBar } from '../FilterBar';
import { ListKeywordSearch } from '../ListKeywordSearch';
import { ListScreenContainer } from '../PageContainers';
import { RowActions } from '../RowActions';
import type { RowActionItem as DisplayRowActionItem } from '../RowActions';
import { SavedViewBar } from '../SavedViewBar';
import type { SavedViewItem } from '../SavedViewBar';
import { StatusTabs } from '../StatusTabs';
import { ListFilterControl } from './FilterControl';
import { ColumnSettingsDrawer } from './ColumnSettingsDrawer';
import type {
  BatchActionContext,
  BatchActionPreparation,
  BatchActionSchema,
  CrudListWorkbenchProps,
  DynamicFieldKey,
  EmptyStateSchema,
  ExportActionContext,
  FacetNode,
  ListActionContext,
  ListActionItemResult,
  ListActionResult,
  ListColumnSnapshot,
  ListFieldSchema,
  ListInitialQuery,
  ListOptionSource,
  ListPaginationParams,
  ListPreferenceState,
  ListRequestParams,
  ListRequestResult,
  ListSchema,
  ListSchemaDiagnostic,
  ListSort,
  SavedViewMutationResult,
  SavedViewRecord,
  SavedViewSnapshot,
  SelectionState,
} from '../listSchema.types';
import {
  buildFieldValue,
  compareValues,
  formatCellValue,
  getFilterPath,
  getPathValue,
  normalizeFilterValues,
  setPathValue,
  stableSerialize,
  valuesAreApplied,
} from './utils';

type QuerySource = NonNullable<CrudListWorkbenchProps<any, any>['onQueryChange']> extends (
  query: any,
  source: infer Source,
) => void ? Source : never;
type RequestReason = 'initial' | 'filter' | 'keyword' | 'scope' | 'view' | 'sort' | 'pagination' | 'refresh';
type RuntimeState<Row, Summary> = {
  data: readonly Row[];
  total: number;
  loading: boolean;
  error?: unknown;
  summary?: Summary;
  nextCursor?: string;
  previousCursor?: string;
};
type ActionNotice = { type: 'success' | 'info' | 'warning' | 'error'; message: string };
type PendingBatchAction<Row, Values extends object> = {
  action: BatchActionSchema;
  preparation?: BatchActionPreparation;
  selection: SelectionState<Row>;
  context: BatchActionContext<Row, Values>;
};
type ColumnPreference = NonNullable<ListPreferenceState['columns']>[number];
type RuntimeField<Row, Values extends object> = ListFieldSchema<Row, Values, any>;
type FilterableRuntimeField<Row, Values extends object> = RuntimeField<Row, Values> & {
  filter: NonNullable<RuntimeField<Row, Values>['filter']>;
};

const DEFAULT_PAGE_SIZE = 20;
const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const TABLE_MIN_BODY_HEIGHT = 80;
const DEFAULT_PAGINATION_SPACE = 64;
const FILL_BOTTOM_GAP = 2;
const ROW_INDEX_KEY = '__sxw_row_index__';
const ROW_ACTIONS_KEY = '__sxw_row_actions__';
const EMPTY_RESIZABLE_COLUMNS: TableColumnsType<any> = [];
const FILL_TABLE_CLASSES = {
  root: 'sxw-crud-list-workbench__fill-table-root',
  section: 'sxw-crud-list-workbench__fill-table-section',
  headerRow: 'sxw-crud-list-workbench__fill-table-header-row',
  body: 'sxw-crud-list-workbench__fill-table-body',
} as const;
const antFixed = (position?: 'start' | 'end') =>
  position === 'start' ? 'left' : position === 'end' ? 'right' : undefined;

function getFillTableBodyHeight(container: HTMLElement, paginationEnabled: boolean) {
  const tableRoot = container.querySelector<HTMLElement>(`.${FILL_TABLE_CLASSES.root}`);
  if (!tableRoot || container.clientHeight <= 0) return undefined;
  const containerRect = container.getBoundingClientRect();
  const tableRect = tableRoot.getBoundingClientRect();
  const tableTop = Math.max(0, tableRect.top - containerRect.top);
  const tableHead = container.querySelector<HTMLElement>(`.${FILL_TABLE_CLASSES.headerRow}`);
  const tableFooter = container.querySelector<HTMLElement>('.sxw-list-schema-workbench__summary');
  const pagination = container.querySelector<HTMLElement>('.sxw-list-schema-workbench__pagination--bottom');
  const paginationSpace = pagination
    ? Math.ceil(pagination.getBoundingClientRect().height) + 16
    : paginationEnabled
      ? DEFAULT_PAGINATION_SPACE
      : 0;
  const availableHeight = container.clientHeight - tableTop -
    (tableHead ? Math.ceil(tableHead.getBoundingClientRect().height) : 0) -
    (tableFooter ? Math.ceil(tableFooter.getBoundingClientRect().height) : 0) -
    paginationSpace - FILL_BOTTOM_GAP;
  return Math.max(TABLE_MIN_BODY_HEIGHT, Math.floor(availableHeight));
}

function useFillTableHeight(
  enabled: boolean,
  paginationEnabled: boolean,
  hostScrollY: number | string | undefined,
  containerRef: RefObject<HTMLDivElement | null>,
) {
  const [height, setHeight] = useState<number>();
  const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
  useIsomorphicLayoutEffect(() => {
    if (!enabled || hostScrollY !== undefined) {
      setHeight(undefined);
      return undefined;
    }
    const container = containerRef.current;
    if (!container) return undefined;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const nextHeight = getFillTableBodyHeight(container, paginationEnabled);
      if (nextHeight !== undefined) setHeight((previous) => previous === nextHeight ? previous : nextHeight);
    };
    const schedule = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const resizeObserver = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(schedule);
    const mutationObserver = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(schedule);
    resizeObserver?.observe(container);
    for (const selector of [
      `.${FILL_TABLE_CLASSES.root}`,
      `.${FILL_TABLE_CLASSES.headerRow}`,
      '.sxw-list-schema-workbench__summary',
      '.sxw-list-schema-workbench__pagination--bottom',
    ]) {
      const element = container.querySelector<HTMLElement>(selector);
      if (element) resizeObserver?.observe(element);
    }
    mutationObserver?.observe(container, { childList: true, subtree: true });
    window.addEventListener('resize', schedule);
    measure();
    schedule();
    return () => {
      if (frame) cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [containerRef, enabled, hostScrollY, paginationEnabled]);
  return height;
}

function isRequestMode<Row, Values extends object, Summary>(
  props: CrudListWorkbenchProps<Row, Values, Summary>,
): props is Extract<CrudListWorkbenchProps<Row, Values, Summary>, { request: unknown }> {
  return typeof (props as { request?: unknown }).request === 'function';
}

function getDefaultView<Values extends object>(
  schema: ListSchema<any, Values, any, any>,
  records: readonly SavedViewRecord<Values>[] | undefined,
  activeId?: string,
) {
  if (!schema.views?.enabled || !records?.length) return undefined;
  const compatibleRecords = records.filter((record) => isViewSnapshotCompatible(schema, record.snapshot));
  const active = compatibleRecords.find((record) => record.id === activeId);
  if (active) return active;
  const allowed = schema.views.mode === 'personal-only'
    ? compatibleRecords.filter((record) => record.scope === 'personal')
    : compatibleRecords;
  return allowed.find((record) => record.isDefault);
}

function resetPagination(pagination: ListPaginationParams): ListPaginationParams {
  if (pagination.mode === 'offset') return { ...pagination, current: 1 };
  if (pagination.mode === 'cursor') return { mode: 'cursor', pageSize: pagination.pageSize };
  return pagination;
}

function changePageSize(pagination: ListPaginationParams, pageSize: number): ListPaginationParams {
  if (pagination.mode === 'offset') return { ...pagination, current: 1, pageSize };
  if (pagination.mode === 'cursor') return { mode: 'cursor', pageSize };
  return pagination;
}

function isViewSnapshotCompatible<Values extends object>(
  schema: ListSchema<any, Values, any, any>,
  snapshot: SavedViewSnapshot<Values>,
) {
  if (snapshot.schemaVersion !== schema.schemaVersion) return false;
  return (schema.dynamicFieldSets ?? []).every((set) => snapshot.dynamicFieldVersions?.[set.key] === set.schemaVersion);
}

function allowedScopeValues<Values extends object>(
  schema: ListSchema<any, Values, any, any>,
  values?: Readonly<Record<string, unknown>>,
) {
  const result: Record<string, unknown> = {};
  const scopeSchemas = [schema.scopes?.primaryTabs, schema.scopes?.statusFilters, schema.scopes?.facet].filter(Boolean);
  for (const scope of scopeSchemas) {
    const current = values?.[scope!.key];
    const defaultValue = 'defaultValue' in scope! ? scope!.defaultValue : undefined;
    const fallback = defaultValue ?? ('items' in scope! ? scope!.items[0]?.value : undefined);
    const next = current !== undefined ? current : fallback;
    if (next !== undefined) result[scope!.key] = next;
  }
  return result;
}

function pickFilterValues<Values extends object>(
  schema: ListSchema<any, Values, any, any>,
  source?: Readonly<Partial<Values>>,
): Readonly<Values> {
  const output: Record<string, unknown> = {};
  const fields = [...schema.fields, ...(schema.dynamicFieldSets ?? []).flatMap((set) => set.fields)];
  const byKey = new Map(fields.map((field) => [field.key, field]));
  for (const key of schema.query?.fields ?? []) {
    const field = byKey.get(key);
    if (!field?.filter) continue;
    const value = getPathValue(source, getFilterPath(field));
    if (value !== undefined) setPathValue(output, getFilterPath(field), value);
  }
  return output as Readonly<Values>;
}

function resolveInitialQuery<Row, Values extends object, Summary>(
  props: CrudListWorkbenchProps<Row, Values, Summary>,
): ListRequestParams<Values> {
  const schema = props.schema;
  if (!isRequestMode(props) && props.queryController) return props.queryController.value;
  const activeView = getDefaultView(schema, props.viewController?.items, props.viewController?.activeId);
  const snapshot = activeView?.snapshot;
  const viewIncludes = (key: SavedViewSnapshot<Values> extends never ? never : string) =>
    schema.views?.snapshot.includes(key as never) ?? false;
  const values = pickFilterValues(schema, {
    ...(schema.query?.initialValues ?? {}),
    ...(viewIncludes('filters') ? snapshot?.filters : {}),
    ...(props.initialQuery?.values ?? {}),
  } as Values);
  const keyword = props.initialQuery?.keyword ??
    (viewIncludes('keyword') ? snapshot?.keyword : undefined) ??
    schema.query?.keyword?.initialValue;
  const scopes = allowedScopeValues(schema, {
    ...(viewIncludes('scope') ? snapshot?.scopes : {}),
    ...(props.initialQuery?.scopes ?? {}),
  });
  const sort = props.initialQuery?.sort ??
    (viewIncludes('sort') ? snapshot?.sort : undefined) ??
    schema.table.defaultSort ?? [];
  const pageSize = (viewIncludes('pageSize') ? snapshot?.pageSize : undefined) ??
    props.preferences?.value.pageSize ?? schema.pagination?.defaultPageSize ?? DEFAULT_PAGE_SIZE;
  const pagination: ListPaginationParams = schema.pagination?.mode === 'none'
    ? { mode: 'none' }
    : schema.pagination?.mode === 'cursor'
      ? { mode: 'cursor', pageSize }
      : { mode: 'offset', current: 1, pageSize };
  const fixedContext = isRequestMode(props) ? props.fixedContext ?? {} : {};
  return {
    applied: { values, keyword, fixedContext, scopes, sort },
    pagination,
  };
}

function resolveColumnPreferences<Row, Values extends object, Summary>(
  schema: ListSchema<Row, Values, Summary, any>,
  preferenceColumns?: readonly ColumnPreference[],
  snapshotColumns?: readonly ColumnPreference[],
): ColumnPreference[] {
  const fields = [...schema.fields, ...(schema.dynamicFieldSets ?? []).flatMap((set) => set.fields)].filter((field) => field.table);
  const source = snapshotColumns ?? preferenceColumns ?? [];
  const byKey = new Map(source.map((item) => [item.fieldKey, item]));
  return fields.map((field, index) => {
    const saved = byKey.get(field.key);
    return {
      fieldKey: field.key,
      visible: saved?.visible ?? field.table?.visible ?? true,
      order: saved?.order ?? index,
      width: saved?.width ?? field.table?.width,
      fixed: saved?.fixed ?? field.table?.fixed,
    };
  }).sort((left, right) => (left.order ?? 0) - (right.order ?? 0))
    .map((item, index) => ({ ...item, order: index }));
}

function isSavedViewMutationSuccess<Values extends object>(
  result: SavedViewMutationResult<Values>,
): result is Extract<SavedViewMutationResult<Values>, { status: 'success' }> {
  return result.status === 'success';
}

function mutationError<Values extends object>(result: Exclude<SavedViewMutationResult<Values>, { status: 'success' }>) {
  if (result.status === 'conflict') return result.message ?? '该视图已被其他操作更新，请刷新后重试。';
  return result.message ?? '视图操作未完成，请检查后重试。';
}

function displayActionResult(result: void | ListActionResult | undefined): ActionNotice | undefined {
  if (!result) return undefined;
  if (result.status === 'rejected') return { type: 'error', message: result.message ?? '操作未完成。' };
  if (result.status === 'partial') {
    const failed = result.items.filter((item) => item.outcome === 'failed').length;
    const skipped = result.items.filter((item) => item.outcome === 'skipped').length;
    return { type: 'warning', message: result.message ?? `操作部分完成：${failed} 项失败，${skipped} 项跳过。` };
  }
  if (result.status === 'processing') return { type: 'info', message: result.message ?? `任务已提交：${result.taskId}` };
  return result.message ? { type: 'success', message: result.message } : undefined;
}

function findQueryReason(source: QuerySource): RequestReason {
  if (source === 'keyword') return 'keyword';
  if (source === 'scope') return 'scope';
  if (source === 'view') return 'view';
  if (source === 'sort') return 'sort';
  if (source === 'pagination') return 'pagination';
  if (source === 'refresh') return 'refresh';
  return 'filter';
}

function valueLabel(value: unknown, field: ListFieldSchema<any, any, any>): string {
  const list = field.filter?.options ?? (Array.isArray(field.table?.valueMap) ? field.table.valueMap : []);
  if (field.filter?.control === 'dateRange' && Array.isArray(value) && value.length === 2) {
    return `${String(value[0])} ~ ${String(value[1])}`;
  }
  if (Array.isArray(value)) return value.map((item) => valueLabel(item, field)).join('、');
  if (field.filter?.control === 'boolean' && typeof value === 'boolean' && !list.length) return value ? '是' : '否';
  const option = list.find((item) => Object.is(item.value, value));
  if (option) return option.label;
  if (Array.isArray(value) && value.length === 2) return `${String(value[0])} ~ ${String(value[1])}`;
  return String(value);
}

function flattenFacet<Value>(items: readonly import('../listSchema.types').FacetNode<Value>[]): Array<{ key: string; value: Value }> {
  return items.flatMap((item) => [{ key: item.key, value: item.value }, ...flattenFacet(item.children ?? [])]);
}

function toFacetTreeData<Value>(items: readonly FacetNode<Value>[]): Array<Record<string, unknown>> {
  return items.map((item) => ({
    key: item.key,
    title: <span>{item.label}{item.count !== undefined ? <Typography.Text type="secondary"> ({item.count})</Typography.Text> : null}</span>,
    disabled: item.disabled,
    value: item.value,
    children: item.children?.length ? toFacetTreeData(item.children) : undefined,
  }));
}

function filterFacetTreeData<Value>(
  items: readonly FacetNode<Value>[],
  searchText: string,
): Array<Record<string, unknown>> {
  const normalizedSearch = searchText.trim().toLocaleLowerCase();
  if (!normalizedSearch) return toFacetTreeData(items);
  return items.flatMap((item) => {
    const matches = item.label.toLocaleLowerCase().includes(normalizedSearch);
    const children = matches
      ? toFacetTreeData(item.children ?? [])
      : filterFacetTreeData(item.children ?? [], normalizedSearch);
    if (!matches && !children.length) return [];
    return [{
      key: item.key,
      title: <span>{item.label}{item.count !== undefined ? <Typography.Text type="secondary"> ({item.count})</Typography.Text> : null}</span>,
      disabled: item.disabled,
      value: item.value,
      children: children.length ? children : undefined,
    }];
  });
}

/**
 * @sunxu-layer composite
 * @sunxu-page list
 * @sunxu-use filters
 * @sunxu-use status-tabs
 * @sunxu-use data-table
 * @sunxu-reason Owns a complete schema-driven list workflow while the host owns services, permissions, saved-view persistence, and business actions.
 *
 * A standard CRUD list has one configuration source. FilterForm and Ant Design Table are internal renderers; the host injects request and action capabilities.
 */
export function CrudListWorkbench<Row extends object, FilterValues extends object, Summary = unknown>(
  props: CrudListWorkbenchProps<Row, FilterValues, Summary>,
) {
  const { schema } = props;
  const [form] = Form.useForm<FilterValues>();
  const requestMode = isRequestMode(props);
  const queryController = !requestMode && 'queryController' in props ? props.queryController : undefined;
  const [query, setQuery] = useState<ListRequestParams<FilterValues>>(() => resolveInitialQuery(props));
  const queryRef = useRef(query);
  queryRef.current = query;
  const [runtime, setRuntime] = useState<RuntimeState<Row, Summary>>({ data: [], total: 0, loading: false });
  const propsRef = useRef(props);
  propsRef.current = props;
  const controllerRef = useRef<AbortController | undefined>(undefined);
  const filterChangeTimerRef = useRef<number | undefined>(undefined);
  const submitFilterValuesRef = useRef<(values?: Partial<FilterValues>) => Promise<void>>(async () => {});
  const requestSequenceRef = useRef(0);
  const mountedRef = useRef(true);
  const initializationRef = useRef(false);
  const [keywordDraft, setKeywordDraft] = useState(query.applied.keyword ?? '');
  const [filterOpen, setFilterOpen] = useState(false);
  const [facetOpen, setFacetOpen] = useState(false);
  const [facetCompact, setFacetCompact] = useState(false);
  const [facetSearch, setFacetSearch] = useState('');
  const [filterSearch, setFilterSearch] = useState('');
  const [viewportWidth, setViewportWidth] = useState(() => typeof window === 'undefined' ? 1280 : window.innerWidth);
  const [notice, setNotice] = useState<ActionNotice>();
  const [viewError, setViewError] = useState<string>();
  const [activeViewId, setActiveViewId] = useState(() =>
    getDefaultView(schema, props.viewController?.items, props.viewController?.activeId)?.id,
  );
  const [viewItems, setViewItems] = useState<readonly SavedViewRecord<FilterValues>[]>(props.viewController?.items ?? []);
  const [preferences, setPreferences] = useState<ListPreferenceState>(props.preferences?.value ?? {});
  const initialView = getDefaultView(schema, props.viewController?.items, activeViewId);
  const [columnStates, setColumnStates] = useState<ColumnPreference[]>(() =>
    resolveColumnPreferences(schema, props.preferences?.value.columns, initialView?.snapshot.columns),
  );
  const [viewColumnOverride, setViewColumnOverride] = useState<readonly ColumnPreference[] | undefined>();
  const [densityOverride, setDensityOverride] = useState<ListPreferenceState['density']>();
  const [cursorPage, setCursorPage] = useState(1);
  const [cursorHistory, setCursorHistory] = useState<Array<string | undefined>>([]);
  const [columnSettingsOpen, setColumnSettingsOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [pendingBatch, setPendingBatch] = useState<PendingBatchAction<Row, FilterValues>>();
  const [batchPreparationLoading, setBatchPreparationLoading] = useState(false);
  const [lastBatchResult, setLastBatchResult] = useState<{
    action: BatchActionSchema;
    items: readonly ListActionItemResult[];
    preparation?: BatchActionPreparation;
  }>();
  const rootRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const filterBarRef = useRef<HTMLDivElement>(null);
  const queryFieldId = useId().replaceAll(':', '');

  useEffect(() => {
    const element = rootRef.current;
    if (!element) return undefined;
    const updateWidth = () => {
      const width = element.clientWidth || window.innerWidth;
      setViewportWidth(width);
      setFacetCompact(Boolean(schema.scopes?.facet?.placement === 'sidebar' && width < 1024));
    };
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(updateWidth);
    observer?.observe(element);
    window.addEventListener('resize', updateWidth);
    updateWidth();
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, [schema.scopes?.facet?.placement]);

  const activeViewRecord = viewItems.find((view) => view.id === activeViewId);
  const viewSnapshotsColumns = Boolean(schema.views?.snapshot.includes('columns'));
  const viewSnapshotsDensity = Boolean(schema.views?.snapshot.includes('density'));
  const viewSnapshotsPageSize = Boolean(schema.views?.snapshot.includes('pageSize'));
  const viewColumns = viewSnapshotsColumns ? viewColumnOverride ?? activeViewRecord?.snapshot.columns : undefined;
  const effectiveColumnStates = useMemo(() => viewColumns
    ? resolveColumnPreferences(schema, undefined, viewColumns)
    : columnStates, [columnStates, schema, viewColumns]);
  const effectiveDensity = (viewSnapshotsDensity ? densityOverride ?? activeViewRecord?.snapshot.density : undefined) ??
    preferences.density ?? schema.table.density ?? 'middle';

  const allFields = useMemo(
    () => [...schema.fields, ...(schema.dynamicFieldSets ?? []).flatMap((set) => set.fields)] as readonly RuntimeField<Row, FilterValues>[],
    [schema.dynamicFieldSets, schema.fields],
  );
  const fieldsByKey = useMemo(() => new Map(allFields.map((field) => [field.key, field])), [allFields]);
  const queryFields = useMemo(
    () => (schema.query?.fields ?? []).map((key) => fieldsByKey.get(key)).filter((field): field is FilterableRuntimeField<Row, FilterValues> => Boolean(field?.filter)),
    [fieldsByKey, schema.query?.fields],
  );
  const hasQueryController = requestMode || Boolean(queryController);
  const queryInteractionsEnabled = hasQueryController;
  const paginationEnabled = query.pagination.mode !== 'none';
  const pageSizeOptions = schema.pagination?.pageSizeOptions ?? DEFAULT_PAGE_SIZE_OPTIONS;

  const diagnostics = useMemo(() => {
    const issues: ListSchemaDiagnostic[] = [];
    const add = (severity: ListSchemaDiagnostic['severity'], code: string, path: string, message: string) =>
      issues.push({ severity, code, path, message });
    const seen = new Set<string>();
    const explicitSortPriorities = new Map<number, string>();
    for (const [index, field] of allFields.entries()) {
      if (seen.has(field.key)) add('error', 'duplicate-field-key', `fields[${index}].key`, `字段 key “${field.key}”重复。`);
      seen.add(field.key);
      if (field.table && (field.dataIndex === undefined) === !field.getValue) {
        add('error', 'field-value-source', `fields[${index}]`, '表格字段必须且只能配置 dataIndex 或 getValue。');
      }
      if (field.table?.sortPriority !== undefined && (!Number.isInteger(field.table.sortPriority) || field.table.sortPriority < 1)) {
        add('error', 'invalid-sort-priority', `fields.${field.key}.table.sortPriority`, '多列排序优先级必须是大于 0 的整数。');
      }
      if (field.table?.sortable === 'remote' && field.table.sortPriority !== undefined) {
        const previous = explicitSortPriorities.get(field.table.sortPriority);
        if (previous) add('error', 'duplicate-sort-priority', `fields.${field.key}.table.sortPriority`, `远程排序优先级 ${field.table.sortPriority} 已被字段 “${previous}”使用。`);
        else explicitSortPriorities.set(field.table.sortPriority, field.key);
      }
      if (field.filter?.control === 'custom' && !field.filter.rendererKey) {
        add('error', 'missing-filter-renderer', `fields[${index}].filter.rendererKey`, 'custom 筛选必须配置 rendererKey。');
      }
      if (field.filter?.optionSourceKey && field.filter.options) {
        add('error', 'ambiguous-option-source', `fields[${index}].filter`, 'options 与 optionSourceKey 不能同时配置。');
      }
      if (schema.query?.fields.includes(field.key) && field.filter?.groupKey && !schema.query.groups?.some((group) => group.key === field.filter?.groupKey)) {
        add('error', 'missing-filter-group', `fields[${index}].filter.groupKey`, `筛选分组 “${field.filter.groupKey}”未定义。`);
      }
      if (field.table && field.display === 'custom' && !field.table.rendererKey) {
        add('error', 'missing-cell-renderer', `fields[${index}].table.rendererKey`, 'custom 单元格必须配置 rendererKey。');
      }
    }
    const queryKeys = new Set<string>();
    for (const [index, key] of (schema.query?.fields ?? []).entries()) {
      if (queryKeys.has(key)) add('error', 'duplicate-query-field', `query.fields[${index}]`, `筛选字段 “${key}”重复。`);
      queryKeys.add(key);
      if (!fieldsByKey.get(key)) add('error', 'missing-query-field', `query.fields[${index}]`, `找不到字段 “${key}”。`);
      else if (!fieldsByKey.get(key)?.filter) add('error', 'query-field-without-filter', `query.fields[${index}]`, `字段 “${key}”未配置 filter。`);
    }
    const groupKeys = new Set<string>();
    for (const [index, group] of (schema.query?.groups ?? []).entries()) {
      if (groupKeys.has(group.key)) add('error', 'duplicate-filter-group', `query.groups[${index}].key`, `分组 key “${group.key}”重复。`);
      groupKeys.add(group.key);
    }
    for (const field of allFields) {
      for (const dependency of field.filter?.dependencies ?? []) {
        if (!fieldsByKey.has(dependency)) add('error', 'missing-filter-dependency', `fields.${field.key}.filter.dependencies`, `依赖字段 “${dependency}”不存在。`);
      }
    }
    for (const [index, group] of (schema.table.columnGroups ?? []).entries()) {
      if ((schema.table.columnGroups ?? []).some((other, otherIndex) => other.key === group.key && otherIndex < index)) {
        add('error', 'duplicate-column-group', `table.columnGroups[${index}].key`, `分组 key “${group.key}”重复。`);
      }
      for (const key of group.fieldKeys) {
        if (!allFields.some((field) => field.key === key && field.table)) add('error', 'missing-column-group-field', `table.columnGroups[${index}].fieldKeys`, `分组 “${group.key}”引用了不存在的表格字段 “${key}”。`);
      }
    }
    const groupedFieldKeys = (schema.table.columnGroups ?? []).flatMap((group) => group.fieldKeys);
    if (new Set(groupedFieldKeys).size !== groupedFieldKeys.length) add('error', 'field-in-multiple-column-groups', 'table.columnGroups', '一个表格字段只能属于一个列分组。');
    const scopeKeys = [schema.scopes?.primaryTabs?.key, schema.scopes?.statusFilters?.key, schema.scopes?.facet?.key].filter(Boolean);
    if (new Set(scopeKeys).size !== scopeKeys.length) add('error', 'duplicate-scope-key', 'scopes', 'primaryTabs、statusFilters 和 facet 必须使用不同 key。');
    if (schema.toolbar?.export && typeof (props as { onExport?: unknown }).onExport !== 'function') add('error', 'missing-export-handler', 'toolbar.export', '配置 export 时必须提供 onExport。');
    if (schema.rowActions && typeof (props as { onRowAction?: unknown }).onRowAction !== 'function') add('error', 'missing-row-action-handler', 'rowActions', '配置 rowActions 时必须提供 onRowAction。');
    if (schema.toolbar && (schema.toolbar.primary || schema.toolbar.secondary?.length || schema.toolbar.overflow?.length) && typeof (props as { onToolbarAction?: unknown }).onToolbarAction !== 'function') add('error', 'missing-toolbar-action-handler', 'toolbar', '配置工具栏业务动作时必须提供 onToolbarAction。');
    if (schema.toolbar?.primary && props.actionAvailability?.[schema.toolbar.primary.actionKey]?.visible !== true) add('warning', 'hidden-primary-action', 'toolbar.primary', '主操作没有明确提供 visible: true，将不会显示。');
    if (schema.selection?.type === 'radio' && schema.selection.batchActions?.length) add('error', 'radio-batch-selection', 'selection.batchActions', '单选模式不能配置批量操作。');
    if (schema.selection && !props.selectionController) add('warning', 'missing-selection-controller', 'selection', '配置 selection 但没有 selectionController，选择控件将不启用。');
    for (const [index, action] of (schema.selection?.batchActions ?? []).entries()) {
      if (typeof (props as { onBatchAction?: unknown }).onBatchAction !== 'function') {
        add('error', 'missing-batch-action-handler', `selection.batchActions[${index}]`, `动作 “${action.actionKey}”要求提供 onBatchAction。`);
      }
      if (action.preparation === 'required' && typeof (props as { onPrepareBatchAction?: unknown }).onPrepareBatchAction !== 'function') {
        add('error', 'missing-batch-preparation', `selection.batchActions[${index}]`, `动作 “${action.actionKey}”要求预检，但没有 onPrepareBatchAction。`);
      }
    }
    for (const [kind, state] of Object.entries(schema.states?.empty ?? {})) {
      if (state?.actionKey && typeof (props as { onAction?: unknown }).onAction !== 'function') add('error', 'missing-empty-action-handler', `states.empty.${kind}.actionKey`, '空状态配置 actionKey 时必须提供 onAction。');
    }
    if (schema.states?.requestError?.retryActionKey && typeof (props as { onAction?: unknown }).onAction !== 'function') add('error', 'missing-retry-action-handler', 'states.requestError.retryActionKey', '配置 retryActionKey 时必须提供 onAction。');
    if (schema.views?.enabled && !props.viewController) add('warning', 'missing-view-controller', 'views', '启用了保存视图但没有 viewController，视图栏将不会显示。');
    for (const [index, view] of (props.viewController?.items ?? []).entries()) {
      if (!isViewSnapshotCompatible(schema, view.snapshot)) add('warning', 'incompatible-view-snapshot', `viewController.items[${index}].snapshot`, `视图“${view.name}”使用了不同的 schemaVersion 或动态字段版本，不能应用。`);
    }
    const needsControlledQuery = Boolean(
      schema.query?.fields.length || schema.query?.keyword || schema.table.defaultSort?.length ||
      paginationEnabled || schema.scopes || allFields.some((field) => field.table?.sortable === 'remote'),
    );
    if (!requestMode && needsControlledQuery && !queryController) add('error', 'missing-query-controller', 'queryController', 'dataSource 模式配置了筛选、排序、范围或分页时必须提供 queryController。');
    if (schema.pagination?.mode === 'cursor' && !requestMode) add('error', 'cursor-requires-request', 'pagination.mode', 'cursor 分页需要 request 模式。');
    if (schema.pagination?.mode === 'none' && schema.views?.snapshot.includes('pageSize')) add('warning', 'unused-view-page-size', 'views.snapshot', '无分页列表不能应用或保存 pageSize 视图状态，请移除该快照项。');
    if (schema.layout === 'embedded' && schema.height === 'fill') add('warning', 'embedded-fill-height', 'height', '内嵌列表只有在父级明确提供固定高度时才能使用 fill。');
    if (schema.query && schema.query.fields.length === 0 && !schema.query.keyword) add('warning', 'unused-query', 'query', 'query 没有可渲染字段。');
    for (const field of allFields) {
      if (field.filter?.optionSourceKey && !props.optionSources?.[field.filter.optionSourceKey]) {
        add('error', 'missing-option-source', `fields.${field.key}.filter.optionSourceKey`, `筛选字段 “${field.key}”没有注册候选数据源 “${field.filter.optionSourceKey}”。`);
      }
      if (field.table?.rendererKey && !props.renderers?.cells?.[field.table.rendererKey]) {
        add('error', 'missing-cell-renderer-registration', `fields.${field.key}.table.rendererKey`, `单元格 renderer “${field.table.rendererKey}”没有注册。`);
      }
      if (field.filter?.control === 'custom' && field.filter.rendererKey && !props.renderers?.filters?.[field.filter.rendererKey]) {
        add('error', 'missing-filter-renderer-registration', `fields.${field.key}.filter.rendererKey`, `筛选 renderer “${field.filter.rendererKey}”没有注册。`);
      }
    }
    if (requestMode && allFields.some((field) => field.table?.sortable === 'local')) {
      add('error', 'local-sort-in-request-mode', 'fields[].table.sortable', 'request 模式只支持服务端排序；请将这些字段设为 remote，或改用受控数据模式。');
    }
    return issues;
  }, [allFields, paginationEnabled, props, queryController, requestMode, schema]);

  useEffect(() => {
    propsRef.current.onSchemaDiagnostic?.(diagnostics);
  }, [diagnostics]);

  const requestList = useCallback(async (
    nextQuery: ListRequestParams<FilterValues>,
    reason: RequestReason,
  ) => {
    const currentProps = propsRef.current;
    if (!isRequestMode(currentProps)) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const requestId = ++requestSequenceRef.current;
    setRuntime((current) => ({ ...current, loading: true, error: undefined }));
    try {
      const schemaFields = [...currentProps.schema.fields, ...(currentProps.schema.dynamicFieldSets ?? []).flatMap((set) => set.fields)];
      const remoteSortFields = schemaFields.filter((field) => field.table?.sortable === 'remote');
      const requestQuery: ListRequestParams<FilterValues> = {
        ...nextQuery,
        applied: {
          ...nextQuery.applied,
          sort: nextQuery.applied.sort.map((item, index) => {
            const field = schemaFields.find((candidate) => candidate.key === item.fieldKey);
            const fallbackPriority = field
              ? remoteSortFields.length - remoteSortFields.indexOf(field)
              : nextQuery.applied.sort.length - index;
            return {
              ...item,
              ...(item.sortKey || !field?.table?.sortKey ? {} : { sortKey: field.table.sortKey }),
              ...(item.priority !== undefined ? {} : {
                priority: field?.table?.sortPriority ?? Math.max(1, fallbackPriority),
              }),
            };
          }),
        },
      };
      const result = await currentProps.request(requestQuery, { signal: controller.signal, reason });
      if (controller.signal.aborted || requestId !== requestSequenceRef.current || !mountedRef.current) return;
      if (result.success === false) throw new Error('列表请求返回失败状态。');
      setRuntime({
        data: result.data ?? [],
        total: result.total ?? result.data?.length ?? 0,
        loading: false,
        summary: result.summary,
        nextCursor: result.nextCursor,
        previousCursor: result.previousCursor,
      });
    } catch (error) {
      if (controller.signal.aborted || requestId !== requestSequenceRef.current || !mountedRef.current) return;
      setRuntime((current) => ({ ...current, loading: false, error }));
      propsRef.current.onRequestError?.(error, nextQuery);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      controllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!requestMode || props.viewController?.loading || initializationRef.current) return undefined;
    const timer = window.setTimeout(() => {
      if (initializationRef.current) return;
      initializationRef.current = true;
      const initial = resolveInitialQuery(propsRef.current);
      queryRef.current = initial;
      setQuery(initial);
      setKeywordDraft(initial.applied.keyword ?? '');
      form.setFieldsValue(initial.applied.values as FilterValues);
      const view = getDefaultView(schema, props.viewController?.items, props.viewController?.activeId);
      if (view) setActiveViewId(view.id);
      setColumnStates(resolveColumnPreferences(schema, props.preferences?.value.columns, view?.snapshot.columns));
      void requestList(initial, 'initial');
      propsRef.current.onQueryChange?.(initial, 'initial');
    }, 0);
    return () => window.clearTimeout(timer);
  }, [form, props.viewController?.loading, requestList, requestMode, schema]);

  useEffect(() => {
    if (queryController?.value && !requestMode) {
      queryRef.current = queryController.value;
      setQuery(queryController.value);
      form.setFieldsValue(queryController.value.applied.values as FilterValues);
      setKeywordDraft(queryController.value.applied.keyword ?? '');
    }
  }, [form, queryController?.value, requestMode]);

  useEffect(() => {
    const activeView = getDefaultView(schema, props.viewController?.items, props.viewController?.activeId);
    if (activeView) setActiveViewId(activeView.id);
  }, [props.viewController?.activeId, props.viewController?.items, schema]);
  useEffect(() => {
    setViewItems(props.viewController?.items ?? []);
  }, [props.viewController?.items]);
  useEffect(() => {
    if (props.viewController?.loading) return;
    if (activeViewId || !schema.views?.enabled) return;
    const view = getDefaultView(schema, viewItems, props.viewController?.activeId);
    if (view) setActiveViewId(view.id);
  }, [activeViewId, props.viewController?.activeId, props.viewController?.loading, schema, viewItems]);

  const commitQuery = useCallback(async (
    next: ListRequestParams<FilterValues>,
    source: QuerySource,
  ) => {
    queryRef.current = next;
    setQuery(next);
    setNotice(undefined);
    if (source === 'filter' || source === 'reset' || source === 'view') {
      form.setFieldsValue(next.applied.values as FilterValues);
    }
    if (source === 'keyword' || source === 'filter' || source === 'reset' || source === 'view') {
      setKeywordDraft(next.applied.keyword ?? '');
    }
    const currentProps = propsRef.current;
    if (!isRequestMode(currentProps) && currentProps.queryController) currentProps.queryController.onChange(next);
    currentProps.onQueryChange?.(next, source);
    if (isRequestMode(currentProps)) return requestList(next, findQueryReason(source));
  }, [form, requestList]);

  useEffect(() => {
    const nextPreferences = props.preferences?.value;
    if (nextPreferences) {
      setPreferences((current) => stableSerialize(current) === stableSerialize(nextPreferences) ? current : nextPreferences);
      const nextColumns = resolveColumnPreferences(schema, nextPreferences.columns);
      setColumnStates((current) => stableSerialize(current) === stableSerialize(nextColumns) ? current : nextColumns);
    } else {
      setPreferences((current) => Object.keys(current).length ? {} : current);
    }
    const current = queryRef.current;
    if (
      nextPreferences?.pageSize !== undefined &&
      current.pagination.mode !== 'none' &&
      (!requestMode || initializationRef.current) &&
      !(viewSnapshotsPageSize && activeViewRecord) &&
      nextPreferences.pageSize !== current.pagination.pageSize
    ) {
      void commitQuery({ ...current, pagination: changePageSize(current.pagination, nextPreferences.pageSize) }, 'pagination');
    }
  }, [activeViewRecord, commitQuery, props.preferences?.value, requestMode, schema, viewSnapshotsPageSize]);

  const onFilterValuesChange = useCallback((changedValues: Partial<FilterValues>, _allValues: FilterValues) => {
    const changedKeys = Object.keys(changedValues);
    if (changedKeys.length) {
      for (const field of allFields) {
        const dependencies = field.filter?.dependencies ?? [];
        const dependencyChanged = dependencies.some((dependency) => {
          const dependentField = fieldsByKey.get(dependency);
          const dependencyPath = dependentField ? getFilterPath(dependentField) : [String(dependency)];
          return changedKeys.includes(String(dependency)) || changedKeys.includes(String(dependencyPath[0]));
        });
        if (!dependencyChanged) continue;
        if (field.filter?.clearOnDependencyChange === false) continue;
        form.setFieldValue(getFilterPath(field) as any, undefined);
      }
    }
    if (schema.query?.applyMode === 'change' && queryInteractionsEnabled) {
      if (filterChangeTimerRef.current !== undefined) window.clearTimeout(filterChangeTimerRef.current);
      filterChangeTimerRef.current = window.setTimeout(() => {
        void submitFilterValuesRef.current(form.getFieldsValue(true) as FilterValues);
      }, 300);
    }
  }, [allFields, fieldsByKey, form, queryInteractionsEnabled, schema.query?.applyMode]);

  const submitFilterValues = useCallback(async (values?: Partial<FilterValues>) => {
    const current = queryRef.current;
    let raw = values;
    if (!raw) {
      try {
        raw = await form.validateFields();
      } catch (error) {
        const errorFields = (error as { errorFields?: Array<{ name: (string | number)[] }> }).errorFields ?? [];
        const firstName = errorFields[0]?.name ?? [];
        const fieldKey = String(firstName[0] ?? '');
        const errorField = allFields.find((field) => field.key === fieldKey || stableSerialize(getFilterPath(field)) === stableSerialize(firstName));
        const surface = errorField?.filter?.surface ?? 'advanced';
        const mode = schema.query?.mode;
        const isQuickField = mode === 'inline' || (mode === 'hybrid' && (surface === 'quick' || surface === 'both'));
        const isAdvancedField = mode === 'advanced' || (mode === 'hybrid' && (surface === 'advanced' || surface === 'both'));
        if (isAdvancedField) setFilterOpen(true);
        if (isQuickField && errorField) {
          const quickFields = queryFields.filter((field) => mode === 'inline' || (mode === 'hybrid' && ['quick', 'both'].includes(field.filter?.surface ?? 'advanced')));
          const quickLimit = viewportWidth < 768 ? 1 : viewportWidth < 1280 ? 2 : 3;
          if (quickFields.indexOf(errorField as FilterableRuntimeField<Row, FilterValues>) >= quickLimit) setQuickExpanded(true);
        }
        if (errorField) {
          const placement = isQuickField ? 'quick' : 'advanced';
          window.setTimeout(() => document.getElementById(`${queryFieldId}-${placement}-${errorField.key.replace(/[^a-zA-Z0-9_-]/g, '-')}`)?.focus(), 0);
        }
        return;
      }
    }
    raw ??= form.getFieldsValue(true) as Partial<FilterValues>;
    const normalized = normalizeFilterValues(raw) as FilterValues;
    const next: ListRequestParams<FilterValues> = {
      applied: { ...current.applied, values: pickFilterValues(schema, normalized) },
      pagination: resetPagination(current.pagination),
    };
    setCursorPage(1);
    setCursorHistory([]);
    await commitQuery(next, 'filter');
    setFilterOpen(false);
  }, [allFields, commitQuery, form, queryFieldId, queryFields, schema, viewportWidth]);
  submitFilterValuesRef.current = submitFilterValues;
  useEffect(() => () => {
    if (filterChangeTimerRef.current !== undefined) window.clearTimeout(filterChangeTimerRef.current);
  }, []);

  const submitKeyword = useCallback((value: string) => {
    const current = queryRef.current;
    const keyword = value.trim() || undefined;
    setKeywordDraft(value);
    const next: ListRequestParams<FilterValues> = {
      applied: { ...current.applied, keyword },
      pagination: resetPagination(current.pagination),
    };
    setCursorPage(1);
    setCursorHistory([]);
    void commitQuery(next, 'keyword');
  }, [commitQuery]);

  const resetQuery = useCallback(async (scope: 'allQuery' | 'formOnly' = schema.query?.resetScope ?? 'allQuery') => {
    const current = queryRef.current;
    const resetValues = schema.query?.resetTo === 'initialValues'
      ? pickFilterValues(schema, schema.query.initialValues)
      : {} as Readonly<FilterValues>;
    const applied = {
      ...current.applied,
      values: resetValues,
      ...(scope === 'allQuery'
        ? {
            keyword: undefined,
            scopes: allowedScopeValues(schema),
            sort: schema.table.defaultSort ?? [],
          }
        : {}),
    };
    const next: ListRequestParams<FilterValues> = {
      applied,
      pagination: resetPagination(current.pagination),
    };
    setCursorPage(1);
    setCursorHistory([]);
    await commitQuery(next, 'reset');
  }, [commitQuery, schema]);

  const handleRefresh = useCallback(async () => {
    const current = queryRef.current;
    propsRef.current.onQueryChange?.(current, 'refresh');
    if (isRequestMode(propsRef.current)) await requestList(current, 'refresh');
    else if (!requestMode && 'onRetry' in propsRef.current) propsRef.current.onRetry?.();
  }, [requestList, requestMode]);

  const handlePreferenceChange = useCallback(async (patch: Partial<ListPreferenceState>) => {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    try {
      await propsRef.current.preferences?.onChange(patch);
    } catch {
      setNotice({ type: 'error', message: '列表偏好未保存，当前页面将继续使用本次设置。' });
    }
  }, [preferences]);

  const onScopeChange = useCallback((key: string, value: unknown) => {
    const current = queryRef.current;
    const next: ListRequestParams<FilterValues> = {
      applied: { ...current.applied, scopes: { ...current.applied.scopes, [key]: value } },
      pagination: resetPagination(current.pagination),
    };
    setCursorPage(1);
    setCursorHistory([]);
    const changedScope = current.applied.scopes[key] !== value;
    if (changedScope && schema.selection?.retention === 'clear-with-notice' && propsRef.current.selectionController?.selectedRowKeys.length) {
      propsRef.current.selectionController?.onChange({ selectedRowKeys: [], selectedRows: [], selectedRowsCoverage: 'all-selected' }, 'clear');
      setNotice({ type: 'info', message: '列表范围已变化，之前的已选记录已清除。' });
    }
    void commitQuery(next, 'scope');
  }, [commitQuery, schema.selection?.retention]);

  const currentColumnsSnapshot = useMemo<ListColumnSnapshot[]>(() => {
    const stateByKey = new Map(effectiveColumnStates.map((item) => [item.fieldKey, item]));
    return allFields.filter((field) => field.table).map((field, index) => {
      const state = stateByKey.get(field.key);
      return {
        fieldKey: field.key,
        title: field.title,
        dataIndex: Array.isArray(field.dataIndex) ? field.dataIndex : field.dataIndex === undefined ? undefined : String(field.dataIndex),
        visible: state?.visible ?? field.table?.visible ?? true,
        order: state?.order ?? index,
        width: state?.width ?? field.table?.width,
        fixed: state?.fixed ?? field.table?.fixed,
        exportable: field.table?.exportable !== false,
      };
    }).sort((left, right) => left.order - right.order);
  }, [allFields, effectiveColumnStates]);

  const getSelectionState = useCallback((): SelectionState<Row> => {
    const selection = propsRef.current.selectionController;
    return {
      selectedRowKeys: selection?.selectedRowKeys ?? [],
      selectedRows: selection?.selectedRows,
      selectedRowsCoverage: selection?.selectedRowsCoverage ?? 'keys-only',
    };
  }, []);

  const getActionContext = useCallback((): ListActionContext<Row, FilterValues> => ({
    applied: queryRef.current.applied,
    pagination: queryRef.current.pagination,
    selection: propsRef.current.selectionController ? getSelectionState() : undefined,
    columns: currentColumnsSnapshot,
  }), [currentColumnsSnapshot, getSelectionState]);

  const handleActionResult = useCallback((result: void | ListActionResult) => {
    const nextNotice = displayActionResult(result);
    setNotice(nextNotice);
    return result;
  }, []);

  const runGenericAction = useCallback(async (actionKey: string) => {
    const handler = propsRef.current.onAction;
    const availability = propsRef.current.actionAvailability?.[actionKey];
    if (!handler || actionBusy || availability?.visible !== true || availability.disabled) return;
    setActionBusy(true);
    setNotice(undefined);
    try {
      handleActionResult(await handler(actionKey, getActionContext()));
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : '操作未完成，请重试。' });
    } finally {
      setActionBusy(false);
    }
  }, [actionBusy, getActionContext, handleActionResult]);

  const runToolbarAction = useCallback(async (actionKey: string) => {
    const handler = propsRef.current.onToolbarAction;
    const availability = propsRef.current.actionAvailability?.[actionKey];
    if (!handler || actionBusy || availability?.visible !== true || availability.disabled) return;
    setActionBusy(true);
    setNotice(undefined);
    try {
      handleActionResult(await handler(actionKey, getActionContext()));
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : '操作未完成，请重试。' });
    } finally {
      setActionBusy(false);
    }
  }, [actionBusy, getActionContext, handleActionResult]);

  const runRowAction = useCallback(async (actionKey: string, row: Row) => {
    const handler = propsRef.current.onRowAction;
    const availability = propsRef.current.actionAvailability?.[actionKey];
    if (!handler || actionBusy || availability?.visible === false || availability?.disabled) return;
    setActionBusy(true);
    setNotice(undefined);
    try {
      handleActionResult(await handler(actionKey, row, getActionContext()));
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : '操作未完成，请重试。' });
    } finally {
      setActionBusy(false);
    }
  }, [actionBusy, getActionContext, handleActionResult]);

  const exportColumns = useCallback((scope: 'visible' | 'all-exportable') =>
    currentColumnsSnapshot.filter((column) => column.exportable && (scope === 'all-exportable' || column.visible)),
  [currentColumnsSnapshot]);

  const runExport = useCallback(async () => {
    const exportSchema = schema.toolbar?.export;
    const handler = propsRef.current.onExport;
    if (!exportSchema || !handler || actionBusy) return;
    const selection = getSelectionState();
    if (exportSchema.scope === 'selected-rows' && selection.selectedRowKeys.length === 0) return;
    const context: ExportActionContext<Row, FilterValues> = exportSchema.scope === 'selected-rows'
      ? { scope: 'selected-rows', applied: queryRef.current.applied, columns: exportColumns(exportSchema.columns ?? 'visible'), selection }
      : { scope: 'current-query', applied: queryRef.current.applied, columns: exportColumns(exportSchema.columns ?? 'visible') };
    setActionBusy(true);
    setNotice(undefined);
    try {
      handleActionResult(await handler(context));
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : '导出未完成，请重试。' });
    } finally {
      setActionBusy(false);
    }
  }, [actionBusy, exportColumns, getSelectionState, handleActionResult, schema.toolbar?.export]);

  const executeBatchAction = useCallback(async (
    action: BatchActionSchema,
    selection: SelectionState<Row>,
    preparation?: BatchActionPreparation,
    attempt: 'initial' | 'retry-failures' = 'initial',
  ) => {
    const handler = propsRef.current.onBatchAction;
    if (!handler || actionBusy) return;
    const context: BatchActionContext<Row, FilterValues> = {
      ...getActionContext(),
      selection,
      attempt,
      ...(preparation ? { preparation } : {}),
    };
    setActionBusy(true);
    setPendingBatch(undefined);
    setNotice(undefined);
    try {
      const result = await handler(action.actionKey, context);
      const nextNotice = displayActionResult(result);
      setNotice(nextNotice);
      if (result?.status === 'partial') setLastBatchResult({ action, items: result.items, preparation });
      else {
        setLastBatchResult(undefined);
        if (result?.status === 'completed') propsRef.current.selectionController?.onChange({ selectedRowKeys: [], selectedRows: [], selectedRowsCoverage: 'all-selected' }, 'clear');
      }
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : '批量操作未完成，请重试。' });
    } finally {
      setActionBusy(false);
    }
  }, [actionBusy, getActionContext]);

  const beginBatchAction = useCallback(async (action: BatchActionSchema) => {
    if (actionBusy || batchPreparationLoading) return;
    const selection = getSelectionState();
    if (!selection.selectedRowKeys.length) return;
    const context: BatchActionContext<Row, FilterValues> = { ...getActionContext(), selection, attempt: 'initial' };
    if (action.preparation !== 'required') {
      await executeBatchAction(action, selection);
      return;
    }
    const prepare = propsRef.current.onPrepareBatchAction;
    if (!prepare) return;
    setBatchPreparationLoading(true);
    setNotice(undefined);
    try {
      const preparation = await prepare(action.actionKey, context);
      setPendingBatch({ action, preparation, selection, context });
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : '操作预检失败，请重试。' });
    } finally {
      setBatchPreparationLoading(false);
    }
  }, [actionBusy, batchPreparationLoading, executeBatchAction, getActionContext, getSelectionState]);

  const retryFailedBatchAction = useCallback(() => {
    if (!lastBatchResult) return;
    const keys = lastBatchResult.items.filter((item) => item.outcome === 'failed' && item.retryable).map((item) => item.rowKey);
    if (!keys.length) return;
    const current = getSelectionState();
    const rowsByKey = new Map((current.selectedRows ?? []).map((row) => [getRowKey(schema, row), row]));
    const retrySelection: SelectionState<Row> = {
      selectedRowKeys: keys,
      selectedRows: keys.flatMap((key) => rowsByKey.has(key) ? [rowsByKey.get(key)!] : []),
      selectedRowsCoverage: current.selectedRowsCoverage === 'all-selected' ? 'all-selected' : 'keys-only',
    };
    void executeBatchAction(lastBatchResult.action, retrySelection, lastBatchResult.preparation, 'retry-failures');
  }, [executeBatchAction, getSelectionState, lastBatchResult, schema]);

  const makeViewSnapshot = useCallback((): SavedViewSnapshot<FilterValues> => {
    const include = (key: 'scope' | 'filters' | 'keyword' | 'sort' | 'columns' | 'density' | 'pageSize') => schema.views?.snapshot.includes(key) ?? false;
    const snapshot: SavedViewSnapshot<FilterValues> = { schemaVersion: schema.schemaVersion };
    if (schema.dynamicFieldSets?.length) snapshot.dynamicFieldVersions = Object.fromEntries(schema.dynamicFieldSets.map((set) => [set.key, set.schemaVersion]));
    if (include('scope')) {
      const allowed = [schema.scopes?.primaryTabs, schema.scopes?.statusFilters, schema.scopes?.facet]
        .filter((scope) => scope?.persistence === 'view')
        .map((scope) => scope!.key);
      snapshot.scopes = Object.fromEntries(allowed.flatMap((key) => queryRef.current.applied.scopes[key] === undefined ? [] : [[key, queryRef.current.applied.scopes[key]]]));
    }
    if (include('filters')) snapshot.filters = pickFilterValues(schema, queryRef.current.applied.values);
    if (include('keyword') && queryRef.current.applied.keyword) snapshot.keyword = queryRef.current.applied.keyword;
    if (include('sort')) snapshot.sort = queryRef.current.applied.sort;
    if (include('columns')) snapshot.columns = effectiveColumnStates;
    if (include('density')) snapshot.density = effectiveDensity;
    if (include('pageSize') && queryRef.current.pagination.mode !== 'none') snapshot.pageSize = queryRef.current.pagination.pageSize;
    return snapshot;
  }, [effectiveColumnStates, effectiveDensity, schema]);

  const currentViewSnapshot = makeViewSnapshot();
  const activeViewDirty = Boolean(activeViewRecord && stableSerialize(currentViewSnapshot) !== stableSerialize(activeViewRecord.snapshot));

  const handleViewChange = useCallback(async (viewId: string) => {
    const view = viewItems.find((item) => item.id === viewId);
    if (!view || !propsRef.current.viewController) return false;
    if (!isViewSnapshotCompatible(schema, view.snapshot)) {
      setViewError('此视图使用了不同版本的列表配置，请刷新视图或重新保存。');
      return false;
    }
    try {
      await propsRef.current.viewController.onApply(viewId);
      const snapshot = view.snapshot;
      const include = (key: string) => schema.views?.snapshot.includes(key as never) ?? false;
      const current = queryRef.current;
      const next: ListRequestParams<FilterValues> = {
        applied: {
          ...current.applied,
          values: include('filters') ? pickFilterValues(schema, snapshot.filters) : current.applied.values,
          keyword: include('keyword') ? snapshot.keyword : current.applied.keyword,
          scopes: include('scope') ? allowedScopeValues(schema, { ...current.applied.scopes, ...snapshot.scopes }) : current.applied.scopes,
          sort: include('sort') ? snapshot.sort ?? [] : current.applied.sort,
        },
        pagination: current.pagination.mode === 'none'
          ? current.pagination
          : changePageSize(
              resetPagination(current.pagination),
              include('pageSize') ? snapshot.pageSize ?? current.pagination.pageSize : current.pagination.pageSize,
            ),
      };
      setActiveViewId(viewId);
      setViewColumnOverride(undefined);
      setDensityOverride(undefined);
      setCursorPage(1);
      setCursorHistory([]);
      if (include('columns')) {
        setColumnStates(resolveColumnPreferences(schema, undefined, snapshot.columns));
        setViewColumnOverride(snapshot.columns);
      } else {
        setColumnStates(resolveColumnPreferences(schema, preferences.columns));
      }
      if (include('density')) setDensityOverride(snapshot.density);
      if (include('pageSize') && snapshot.pageSize && current.pagination.mode !== 'none') await handlePreferenceChange({ pageSize: snapshot.pageSize });
      await commitQuery(next, 'view');
      return true;
    } catch (error) {
      setViewError(error instanceof Error ? error.message : '视图应用失败，当前状态已保留。');
      return false;
    }
  }, [commitQuery, handlePreferenceChange, preferences.columns, schema, viewItems]);

  const handleViewMutation = useCallback(async (
    operation: 'save' | 'save-as' | 'rename' | 'delete' | 'set-default',
    params?: { name?: string; viewId?: string },
  ) => {
    const controller = propsRef.current.viewController;
    if (!controller) return false;
    setViewError(undefined);
    try {
      let result: SavedViewMutationResult<FilterValues>;
      const record = viewItems.find((view) => view.id === (params?.viewId ?? activeViewId));
      if (operation === 'save' || operation === 'save-as') {
        if (operation === 'save' && record?.scope === 'personal') {
          result = await controller.onSave({ id: record.id, expectedVersion: record.version, name: record.name, snapshot: makeViewSnapshot() });
        } else {
          if (!params?.name) return false;
          result = await controller.onSave({ name: params.name, snapshot: makeViewSnapshot() });
        }
      } else if (operation === 'rename') {
        if (!record || !controller.onRename || !params?.name) return false;
        result = await controller.onRename({ id: record.id, expectedVersion: record.version, name: params.name });
      } else if (operation === 'delete') {
        if (!record || !controller.onDelete) return false;
        result = await controller.onDelete({ id: record.id, expectedVersion: record.version });
      } else {
        if (!record || !controller.onSetDefault) return false;
        result = await controller.onSetDefault({ id: record.id, expectedVersion: record.version });
      }
      if (!isSavedViewMutationSuccess(result)) {
        setViewError(mutationError(result));
        return false;
      }
      if (operation !== 'delete' && !result.record) {
        setViewError('视图保存成功，但服务未返回最新视图记录；请刷新视图后继续。');
        return false;
      }
      if (result.record) {
        setViewItems((current) => {
          const without = current.filter((item) => item.id !== result.record!.id);
          const next = [...without, result.record!];
          return next.sort((left, right) => current.findIndex((item) => item.id === left.id) - current.findIndex((item) => item.id === right.id));
        });
        if (operation === 'save-as') setActiveViewId(result.record.id);
      }
      if (operation === 'delete') setViewItems((current) => current.filter((item) => item.id !== record?.id));
      if (result.record && ['save', 'save-as', 'rename', 'set-default'].includes(operation)) {
        setViewItems((current) => current.map((item) => operation === 'set-default' ? { ...item, isDefault: item.id === result.record!.id } : item.id === result.record!.id ? result.record! : item));
      }
      return true;
    } catch (error) {
      setViewError(error instanceof Error ? error.message : '视图操作失败，请重试。');
      return false;
    }
  }, [activeViewId, makeViewSnapshot, viewItems]);

  const fieldsForColumnSettings = useMemo(() => allFields.filter((field) => field.table?.settingsVisible !== false).map((field) => {
    const current = effectiveColumnStates.find((item) => item.fieldKey === field.key);
    const locked = schema.table.columnState?.lockedKeys?.includes(field.key) ?? false;
    return {
      key: field.key,
      title: field.title,
      visible: locked || (current?.visible ?? field.table?.visible ?? true),
      locked,
      order: current?.order ?? 0,
      width: current?.width,
      minWidth: field.table?.minWidth,
      maxWidth: field.table?.maxWidth,
    };
  }), [allFields, effectiveColumnStates, schema.table.columnState?.lockedKeys]);

  const handleColumnsChange = useCallback((next: readonly (ColumnPreference | { key: string; visible: boolean; order: number; width?: number })[]) => {
    const normalized = resolveColumnPreferences(schema, undefined, next.map((item) => 'fieldKey' in item
      ? item
      : { fieldKey: item.key, visible: item.visible, order: item.order, width: item.width }));
    setColumnStates(normalized);
    if (viewSnapshotsColumns) setViewColumnOverride(normalized);
    else void handlePreferenceChange({ columns: normalized });
  }, [handlePreferenceChange, schema, viewSnapshotsColumns]);

  const handleDensityChange = useCallback((density: NonNullable<ListPreferenceState['density']>) => {
    if (viewSnapshotsDensity) setDensityOverride(density);
    else void handlePreferenceChange({ density });
  }, [handlePreferenceChange, viewSnapshotsDensity]);

  const handlePageSizeChange = useCallback((pageSize: number) => {
    if (viewSnapshotsPageSize) {
      // Keep the saved snapshot unchanged so activeViewDirty reflects the edit.
    } else void handlePreferenceChange({ pageSize });
    const current = queryRef.current;
    const next: ListRequestParams<FilterValues> = {
      ...current,
      pagination: changePageSize(current.pagination, pageSize),
    };
    setCursorPage(1);
    setCursorHistory([]);
    void commitQuery(next, 'pagination');
  }, [commitQuery, handlePreferenceChange, viewSnapshotsPageSize]);

  const fieldColumnMap = useMemo(() => new Map(effectiveColumnStates.map((item) => [item.fieldKey, item])), [effectiveColumnStates]);
  const orderedTableFields = useMemo(() => allFields.filter((field) => field.table).slice().sort((left, right) =>
    (fieldColumnMap.get(left.key)?.order ?? 0) - (fieldColumnMap.get(right.key)?.order ?? 0)), [allFields, fieldColumnMap]);
  const remoteSortPriorities = useMemo(() => {
    const fields = allFields.filter((field) => field.table?.sortable === 'remote');
    return new Map(fields.map((field, index) => [field.key, field.table?.sortPriority ?? fields.length - index]));
  }, [allFields]);

  const onResizeEnd = useCallback((column: Record<string, unknown> & { key?: Key; width?: number }) => {
    const fieldKey = String(column.key ?? '');
    if (!fieldKey || fieldKey === ROW_INDEX_KEY || fieldKey === ROW_ACTIONS_KEY || typeof column.width !== 'number') return;
    handleColumnsChange(effectiveColumnStates.map((item) => item.fieldKey === fieldKey ? { ...item, width: column.width } : item));
  }, [effectiveColumnStates, handleColumnsChange]);

  const tableColumns = useMemo<TableColumnsType<Row>>(() => {
    const columns: any[] = [];
    if (schema.table.rowIndex) {
      columns.push({
        key: ROW_INDEX_KEY,
        title: '序号',
        width: 58,
        fixed: 'left',
        align: 'center',
        render: (_value: unknown, _row: Row, index: number) => {
          const page = queryRef.current.pagination;
          const offset = page.mode === 'offset'
            ? (page.current - 1) * page.pageSize
            : page.mode === 'cursor'
              ? (cursorPage - 1) * page.pageSize
              : 0;
          return offset + index + 1;
        },
      });
    }
    const fieldColumns = new Map<string, any>();
    for (const field of orderedTableFields) {
      const tableConfig = field.table!;
      const state = fieldColumnMap.get(field.key);
      if (!(state?.visible ?? tableConfig.visible ?? true)) continue;
      const sort = queryRef.current.applied.sort.find((item) => item.fieldKey === field.key);
      const options = tableConfig.valueMap;
      const column: any = {
        key: field.key,
        title: field.title,
        dataIndex: field.dataIndex as any,
        width: state?.width ?? tableConfig.width,
        fixed: antFixed(state?.fixed ?? tableConfig.fixed),
        align: tableConfig.align,
        ellipsis: tableConfig.ellipsis,
        className: tableConfig.wrap ? 'sxw-list-schema-table__cell--wrap' : undefined,
        sorter: tableConfig.sortable === 'remote'
          ? { multiple: sort?.priority ?? remoteSortPriorities.get(field.key) ?? 1 }
          : tableConfig.sortable === 'local' && !requestMode
            ? (left: Row, right: Row) => compareValues(
                field.getSortValue?.(left) ?? buildFieldValue(field, left, 0),
                field.getSortValue?.(right) ?? buildFieldValue(field, right, 0),
              )
            : false,
        sortOrder: sort?.direction,
        sortDirections: schema.table.sortDirections ?? ['ascend', 'descend'],
        resizable: Boolean(schema.table.resizableColumns && tableConfig.width && tableConfig.resizable !== false),
        minConstraints: tableConfig.minWidth,
        maxConstraints: tableConfig.maxWidth,
        render: (_value: unknown, row: Row, index: number) => {
          const value = buildFieldValue(field, row, index);
          if (tableConfig.rendererKey) {
            const renderer = propsRef.current.renderers?.cells?.[tableConfig.rendererKey];
            if (renderer) return renderer({ value, row, index });
          }
          return formatCellValue(value, row, field.display, field.displayFormat, options, tableConfig.copyable);
        },
      };
      fieldColumns.set(field.key, column);
    }
    const groups = schema.table.columnGroups ?? [];
    const emittedGroups = new Set<string>();
    for (const field of orderedTableFields) {
      if (!field.table || !(fieldColumnMap.get(field.key)?.visible ?? field.table.visible ?? true)) continue;
      const group = groups.find((candidate) => candidate.fieldKeys.includes(field.key));
      if (!group) {
        columns.push(fieldColumns.get(field.key));
        continue;
      }
      if (emittedGroups.has(group.key)) continue;
      emittedGroups.add(group.key);
      const children = group.fieldKeys.map((key) => fieldColumns.get(key)).filter(Boolean);
      if (children.length) columns.push({ key: group.key, title: group.title, children });
    }
    if (schema.rowActions) {
      columns.push({
        key: ROW_ACTIONS_KEY,
        title: schema.rowActions.headerLabel ?? '操作',
        width: schema.rowActions.columnWidth === 'auto' ? undefined : schema.rowActions.columnWidth,
        fixed: 'right',
        align: 'right',
        render: (_value: unknown, row: Row) => {
          const actionItems = schema.rowActions?.getActions(row) ?? [];
          const mapped: DisplayRowActionItem[] = actionItems.flatMap((action) => {
            const availability = propsRef.current.actionAvailability?.[action.actionKey];
            if (availability?.visible === false) return [];
            return [{
            key: action.key,
            label: action.label,
            icon: action.iconKey ? propsRef.current.renderers?.icons?.[action.iconKey] : undefined,
            danger: action.tone === 'danger',
              disabled: action.disabled || availability?.disabled || actionBusy,
            disabledReason: action.disabledReason ?? availability?.disabledReason,
            priority: action.priority,
            placement: action.placement ?? 'auto',
              group: action.group,
            onClick: () => void runRowAction(action.actionKey, row),
            }];
          });
          return <RowActions actions={mapped} maxInline={schema.rowActions?.maxInline ?? 2} overflowLabel={schema.rowActions?.overflowLabel} />;
        },
      });
    }
    return columns;
  }, [actionBusy, cursorPage, fieldColumnMap, orderedTableFields, query.applied.sort, remoteSortPriorities, requestMode, runRowAction, schema]);

  const resizable = useAntdResizableHeader({
    columns: schema.table.resizableColumns ? tableColumns as any : EMPTY_RESIZABLE_COLUMNS,
    defaultWidth: 120,
    minConstraints: 48,
    onResizeEnd: onResizeEnd as any,
  });
  const finalColumns = schema.table.resizableColumns ? resizable.resizableColumns as TableColumnsType<Row> : tableColumns;
  const scrollX = schema.table.scroll?.x ?? (schema.table.resizableColumns ? resizable.tableWidth : undefined);
  const fillTableHeight = useFillTableHeight(
    schema.height === 'fill',
    paginationEnabled && schema.pagination?.position !== 'top',
    schema.table.scroll?.y,
    resultRef,
  );

  const handleTableChange: TableProps<Row>['onChange'] = (pagination, _filters, sorter) => {
    const sorters = Array.isArray(sorter) ? sorter : [sorter];
    const sort: ListSort[] = sorters.flatMap((item) => {
      const fieldKey = typeof item.columnKey === 'string' ? item.columnKey : undefined;
      const field = fieldKey ? fieldsByKey.get(fieldKey) : undefined;
      const direction = item.order;
      if (!fieldKey || !field || !field.table || field.table.sortable === false || !direction) return [];
      return [{ fieldKey, ...(field.table.sortKey ? { sortKey: field.table.sortKey } : {}), direction, priority: typeof item.column?.sorter === 'object' ? item.column.sorter.multiple : undefined }];
    });
    if (stableSerialize(sort) !== stableSerialize(queryRef.current.applied.sort)) {
      const current = queryRef.current;
      const next: ListRequestParams<FilterValues> = {
        applied: { ...current.applied, sort },
        pagination: resetPagination(current.pagination),
      };
      setCursorPage(1);
      setCursorHistory([]);
      void commitQuery(next, 'sort');
      return;
    }
    const current = queryRef.current;
    if (pagination.current !== undefined && current.pagination.mode === 'offset' && pagination.current !== current.pagination.current) {
      void commitQuery({ ...current, pagination: { ...current.pagination, current: pagination.current } }, 'pagination');
    }
  };

  const activeFilters = useMemo(() => queryFields.flatMap((field) => {
    const value = getPathValue(query.applied.values, getFilterPath(field));
    if (value === undefined || value === null || value === '') return [];
    return [{ field, value }];
  }), [query.applied.values, queryFields]);
  const advancedFields = queryFields.filter((field) => {
    const surface = field.filter?.surface ?? 'advanced';
    return schema.query?.mode === 'advanced' || (schema.query?.mode === 'hybrid' && (surface === 'advanced' || surface === 'both'));
  });
  const quickFields = queryFields.filter((field) => {
    const surface = field.filter?.surface ?? 'advanced';
    return schema.query?.mode === 'inline' || (schema.query?.mode === 'hybrid' && (surface === 'quick' || surface === 'both'));
  });
  const quickLimit = viewportWidth < 768 ? 1 : viewportWidth < 1280 ? 2 : 3;
  const prioritizedQuickFields = quickFields.slice().sort((left, right) => {
    const rank = { high: 0, medium: 1, low: 2 };
    return rank[left.filter?.frequency ?? 'medium'] - rank[right.filter?.frequency ?? 'medium'] || quickFields.indexOf(left) - quickFields.indexOf(right);
  });
  const visibleQuickFields = prioritizedQuickFields.slice(0, quickLimit);
  const collapsedQuickFields = prioritizedQuickFields.slice(quickLimit);
  const [quickExpanded, setQuickExpanded] = useState(false);
  const searchConfig = schema.query?.searchable;
  const searchThreshold = typeof searchConfig === 'object' ? searchConfig.threshold ?? 21 : 21;
  const useFilterSearch = searchConfig === true || (
    searchConfig !== false && (
      typeof searchConfig === 'object'
        ? searchConfig.enabled ?? queryFields.length >= searchThreshold
        : queryFields.length >= searchThreshold
    )
  );
  const drawerFields = useFilterSearch ? queryFields : advancedFields;
  const shouldShowDrawer = schema.query?.mode === 'advanced' || advancedFields.length > 0 || Boolean(useFilterSearch && drawerFields.length);
  const filteredDrawerFields = drawerFields.filter((field) => {
    if (!filterSearch.trim()) return true;
    return `${field.filter?.label ?? field.title} ${field.key} ${field.filter?.groupKey ?? ''}`.toLocaleLowerCase().includes(filterSearch.trim().toLocaleLowerCase());
  });
  const filterGroups = schema.query?.groups ?? [];
  const groupId = (key: string) => `${queryFieldId}-group-${key.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  const filterBreakpoint = viewportWidth < 576 ? 'xs' : viewportWidth < 768 ? 'sm' : viewportWidth < 992 ? 'md' : viewportWidth < 1200 ? 'lg' : viewportWidth < 1600 ? 'xl' : 'xxl';
  const filterGridColumns = schema.query?.columns?.breakpoints?.[filterBreakpoint] ??
    (viewportWidth < 768 ? 1 : schema.query?.columns?.default ?? 2);

  const getFilterElement = (field: FilterableRuntimeField<Row, FilterValues>, placement: 'quick' | 'advanced') => {
    const path = getFilterPath(field);
    const label = field.filter?.label ?? field.title;
    const id = `${queryFieldId}-${placement}-${field.key.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
    return (
      <Form.Item key={`${placement}:${field.key}`} noStyle shouldUpdate>
        {(formInstance: FormInstance<FilterValues>) => {
          const values = formInstance.getFieldsValue(true) as Readonly<FilterValues>;
          const errors = formInstance.getFieldError(path as any);
          const errorId = errors.length ? `${id}-error` : undefined;
          const visible = field.filter?.visibleWhen?.(values) ?? true;
          if (!visible) return null;
          const disabled = !queryInteractionsEnabled;
          return (
            <Form.Item
              name={path as any}
              htmlFor={id}
              label={label}
              colon={field.filter?.formItem?.colon}
              extra={field.filter?.formItem?.extra}
              tooltip={field.filter?.formItem?.tooltip}
              validateTrigger={typeof field.filter.formItem?.validateTrigger === 'string' ? field.filter.formItem.validateTrigger : field.filter.formItem?.validateTrigger ? [...field.filter.formItem.validateTrigger] : undefined}
              rules={field.filter?.rules as any}
              validateStatus={errors.length ? 'error' : undefined}
              help={errorId ? <span id={errorId}>{errors[0]}</span> : undefined}
              style={{ minWidth: 190, marginBlockEnd: placement === 'advanced' ? 16 : 0, flex: '1 1 190px' }}
            >
              <ListFilterControl
                field={field}
                value={getPathValue(values, path) as never}
                onChange={(value) => formInstance.setFieldValue(path as any, value as never)}
                values={values}
                optionSource={field.filter?.optionSourceKey ? propsRef.current.optionSources?.[field.filter.optionSourceKey] as ListOptionSource<FilterValues> | undefined : undefined}
                renderers={propsRef.current.renderers?.filters}
                id={id}
                errorId={errorId}
                disabled={disabled}
              />
            </Form.Item>
          );
        }}
      </Form.Item>
    );
  };

  const advancedGroupedFields = useMemo(() => {
    const grouped = new Map<string, typeof filteredDrawerFields>();
    for (const field of filteredDrawerFields) {
      const key = field.filter?.groupKey ?? '';
      grouped.set(key, [...(grouped.get(key) ?? []), field]);
    }
    const ordered: Array<{ key: string; label?: string; fields: typeof filteredDrawerFields }> = [];
    for (const group of filterGroups) {
      const fields = grouped.get(group.key);
      if (fields?.length) ordered.push({ key: group.key, label: group.label, fields });
    }
    const ungrouped = grouped.get('');
    if (ungrouped?.length) ordered.unshift({ key: '__ungrouped', fields: ungrouped });
    for (const [key, fields] of grouped) {
      if (key && !filterGroups.some((group) => group.key === key) && fields.length) ordered.push({ key, label: key, fields });
    }
    return ordered;
  }, [filterGroups, filteredDrawerFields]);

  const viewItemsForBar: SavedViewItem[] = useMemo(() => viewItems
    .filter((view) => isViewSnapshotCompatible(schema, view.snapshot))
    .filter((view) => schema.views?.mode !== 'personal-only' || view.scope === 'personal')
    .map((view) => ({ id: view.id, name: view.name, scope: view.scope, isDefault: view.isDefault })), [schema, viewItems]);

  const viewBar = schema.views?.enabled && props.viewController ? (
    <SavedViewBar
      views={viewItemsForBar}
      activeViewId={activeViewId}
      dirty={activeViewDirty}
      loading={props.viewController.loading}
      error={viewError}
      onRetry={props.viewController.onRetry ? () => { setViewError(undefined); props.viewController?.onRetry?.(); } : undefined}
      maxVisible={schema.views.maxVisible ?? 5}
      overflow={schema.views.overflow ?? 'menu'}
      onChange={handleViewChange}
      onSave={activeViewRecord?.scope === 'personal' ? () => handleViewMutation('save') : undefined}
      onSaveAs={(name) => handleViewMutation('save-as', { name })}
      onRename={(viewId, name) => handleViewMutation('rename', { viewId, name })}
      onDelete={(viewId) => handleViewMutation('delete', { viewId })}
      onSetDefault={(viewId) => handleViewMutation('set-default', { viewId })}
      onReorder={props.viewController.onReorder ? (ids) => props.viewController!.onReorder!(ids) : undefined}
      onActionError={(error) => setViewError(error instanceof Error ? error.message : '视图操作未完成，请重试。')}
    />
  ) : null;

  const availableAction = (actionKey: string) => props.actionAvailability?.[actionKey]?.visible === true;
  const actionDisabled = (actionKey: string) => props.actionAvailability?.[actionKey]?.disabled === true;
  const actionReason = (actionKey: string) => props.actionAvailability?.[actionKey]?.disabledReason;
  const iconNode = (iconKey?: string) => iconKey ? props.renderers?.icons?.[iconKey] : undefined;

  const renderToolbarAction = (
    action: NonNullable<ListSchema<Row, FilterValues, Summary, any>['toolbar']>['primary'],
    primary = false,
  ) => {
    if (!action || !availableAction(action.actionKey) || !props.onToolbarAction) return null;
    return (
      <Tooltip key={action.key} title={actionDisabled(action.actionKey) ? actionReason(action.actionKey) : undefined}>
        <span>
          <Button
            type={primary && !action.danger ? 'primary' : 'default'}
            danger={action.danger}
            disabled={actionDisabled(action.actionKey)}
            icon={iconNode(action.iconKey)}
            loading={actionBusy}
            onClick={() => void runToolbarAction(action.actionKey)}
          >
            {action.label}
          </Button>
        </span>
      </Tooltip>
    );
  };

  const selectionState = getSelectionState();
  const visibleBatchActions = (schema.selection?.batchActions ?? []).filter((action) => availableAction(action.actionKey) && Boolean(props.onBatchAction));
  const visibleSecondaryActions = (schema.toolbar?.secondary ?? []).filter((action) => availableAction(action.actionKey) && Boolean(props.onToolbarAction));
  const visibleOverflowActions = (schema.toolbar?.overflow ?? []).filter((action) => availableAction(action.actionKey) && Boolean(props.onToolbarAction));
  const hasSelectionActions = Boolean(schema.selection && props.selectionController && selectionState.selectedRowKeys.length);

  const toolbarControls: ReactNode[] = [];
  if (schema.toolbar?.controls?.includes('refresh')) toolbarControls.push(
    <Tooltip key="refresh" title="刷新列表"><Button aria-label="刷新列表" icon={<ReloadOutlined aria-hidden="true" />} disabled={actionBusy} loading={runtime.loading} onClick={() => void handleRefresh()} /></Tooltip>,
  );
  if (schema.toolbar?.controls?.includes('density')) toolbarControls.push(
    <Dropdown key="density" menu={{
      selectable: true,
      selectedKeys: [effectiveDensity],
      items: [
        { key: 'compact', label: '紧凑' },
        { key: 'middle', label: '标准' },
        { key: 'comfortable', label: '宽松' },
      ],
      onClick: ({ key }) => handleDensityChange(key as NonNullable<ListPreferenceState['density']>),
    }}>
      <Button aria-label="表格密度" icon={<ColumnHeightOutlined aria-hidden="true" />} />
    </Dropdown>,
  );
  if (schema.toolbar?.controls?.includes('columnSettings') || schema.table.columnSettings) toolbarControls.push(
    <Tooltip key="columns" title="列设置"><Button aria-label="列设置" icon={<SettingOutlined aria-hidden="true" />} onClick={() => setColumnSettingsOpen(true)} /></Tooltip>,
  );
  if (schema.toolbar?.controls?.includes('fullscreen')) toolbarControls.push(
    <Tooltip key="fullscreen" title={fullscreen ? '退出全屏' : '全屏显示列表'}><Button aria-label={fullscreen ? '退出全屏' : '全屏显示列表'} icon={fullscreen ? <FullscreenExitOutlined aria-hidden="true" /> : <FullscreenOutlined aria-hidden="true" />} onClick={() => {
      const element = rootRef.current;
      if (!element) return;
      if (!document.fullscreenElement) void element.requestFullscreen?.().then(() => setFullscreen(true));
      else void document.exitFullscreen?.().then(() => setFullscreen(false));
    }} /></Tooltip>,
  );

  const toolbarActions = (
    <Space size={6} wrap className="sxw-list-schema-workbench__actions">
      {schema.toolbar?.primary ? renderToolbarAction(schema.toolbar.primary, true) : null}
      {visibleSecondaryActions.map((action) => renderToolbarAction(action))}
      {visibleOverflowActions.length ? (
        <Dropdown
          trigger={['click']}
          menu={{
            items: visibleOverflowActions.map((action) => ({
              key: action.actionKey,
              label: action.label,
              icon: iconNode(action.iconKey),
              danger: action.danger,
              disabled: actionDisabled(action.actionKey),
              title: actionDisabled(action.actionKey) ? actionReason(action.actionKey) : undefined,
            })),
            onClick: ({ key }) => void runToolbarAction(String(key)),
          }}
        >
          <Button icon={<MoreOutlined aria-hidden="true" />} disabled={actionBusy}>更多操作</Button>
        </Dropdown>
      ) : null}
      {schema.toolbar?.export && availableAction(schema.toolbar.export.actionKey) && props.onExport ? (
        <Tooltip title={actionDisabled(schema.toolbar.export.actionKey) ? actionReason(schema.toolbar.export.actionKey) : undefined}>
          <span>
            <Button
              key="export"
              icon={iconNode(schema.toolbar.export.iconKey) ?? <DownloadOutlined aria-hidden="true" />}
              disabled={actionDisabled(schema.toolbar.export.actionKey) || actionBusy || (schema.toolbar.export.scope === 'selected-rows' && !selectionState.selectedRowKeys.length)}
              loading={actionBusy}
              onClick={() => void runExport()}
            >
              {schema.toolbar.export.label ?? '导出'}
            </Button>
          </span>
        </Tooltip>
      ) : null}
      {toolbarControls}
    </Space>
  );

  const primaryScope = schema.scopes?.primaryTabs;
  const statusScope = schema.scopes?.statusFilters;
  const scopeTabItems = primaryScope?.items ?? [];
  const statusTabItems = statusScope?.items ?? [];
  const optionKey = (items: readonly { value: unknown }[], selected: unknown) => String(Math.max(0, items.findIndex((item) => Object.is(item.value, selected))));
  const scopeValue = (key: string, fallback: unknown) => query.applied.scopes[key] ?? fallback;
  const facet = schema.scopes?.facet;
  const flatFacet = facet ? flattenFacet(facet.items) : [];
  const facetValue = facet ? query.applied.scopes[facet.key] ?? facet.defaultValue : undefined;
  const facetTreeData = facet ? filterFacetTreeData(facet.items, facet.searchable ? facetSearch : '') : [];
  const facetSelectedKeys = facet && facet.selection === 'multiple'
    ? flatFacet.filter((item) => Array.isArray(facetValue) && facetValue.some((value) => Object.is(value, item.value))).map((item) => item.key)
    : flatFacet.filter((item) => Object.is(item.value, facetValue)).map((item) => item.key);

  const renderFacet = facet ? (
    <div className="sxw-list-schema-workbench__facet-content">
      {facet.searchable ? <Input.Search aria-label={`搜索${facet.ariaLabel}`} placeholder={`搜索${facet.label}`} allowClear value={facetSearch} onChange={(event) => setFacetSearch(event.target.value)} /> : null}
      <Tree
        aria-label={facet.ariaLabel}
        checkable={facet.selection === 'multiple'}
        defaultExpandedKeys={[...(facet.defaultExpandedKeys ?? [])]}
        selectedKeys={facet.selection === 'multiple' ? undefined : facetSelectedKeys}
        checkedKeys={facet.selection === 'multiple' ? facetSelectedKeys : undefined}
        treeData={facetTreeData as any}
        onSelect={(keys) => {
          if (facet.selection === 'multiple') return;
          const selected = flatFacet.find((item) => item.key === keys[0]);
          onScopeChange(facet.key, selected?.value);
        }}
        onCheck={(keys) => {
          if (facet.selection !== 'multiple') return;
          const selectedKeys = Array.isArray(keys) ? keys : keys.checked;
          const values = flatFacet.filter((item) => selectedKeys.includes(item.key)).map((item) => item.value);
          onScopeChange(facet.key, values);
        }}
      />
    </div>
  ) : null;

  const listToolbar = (
    <div className="sxw-list-schema-workbench__toolbar">
      {primaryScope || statusScope || (facet && (facetCompact || facet.placement === 'drawer')) ? (
        <div className="sxw-list-schema-workbench__scope-row">
          {primaryScope ? (
            <StatusTabs
              ariaLabel={primaryScope.ariaLabel}
              items={scopeTabItems.map((item, index) => ({ key: String(index), label: item.label, count: item.count, disabled: item.disabled }))}
              value={optionKey(scopeTabItems, scopeValue(primaryScope.key, primaryScope.defaultValue ?? scopeTabItems[0]?.value))}
              onChange={(index) => onScopeChange(primaryScope.key, scopeTabItems[Number(index)]?.value)}
              size="small"
            />
          ) : null}
          <div className="sxw-list-schema-workbench__scope-spacer" />
          {statusScope ? (
            <StatusTabs
              ariaLabel={statusScope.ariaLabel}
              items={statusTabItems.map((item, index) => ({ key: String(index), label: item.label, count: item.count, disabled: item.disabled }))}
              value={optionKey(statusTabItems, scopeValue(statusScope.key, statusScope.defaultValue ?? statusTabItems[0]?.value))}
              onChange={(index) => onScopeChange(statusScope.key, statusTabItems[Number(index)]?.value)}
              size="small"
            />
          ) : null}
          {facet && (facetCompact || facet.placement === 'drawer') ? <Button aria-label={facet.ariaLabel} icon={<FilterOutlined aria-hidden="true" />} onClick={() => setFacetOpen(true)}>{facet.label}</Button> : null}
        </div>
      ) : null}
      {viewBar ? <div className="sxw-list-schema-workbench__views">{viewBar}</div> : null}
      {schema.query ? (
        <div ref={filterBarRef} className="sxw-list-schema-workbench__filter-row">
          <FilterBar ariaLabel={schema.query.ariaLabel} landmark={!schema.query.keyword} className="sxw-list-schema-workbench__filter-bar">
            <div className="sxw-list-schema-workbench__filter-fields">
              {schema.query.keyword ? (
                <div className="sxw-list-schema-workbench__keyword">
                  <ListKeywordSearch
                    ariaLabel={schema.query.keyword.ariaLabel}
                    placeholder={schema.query.keyword.placeholder}
                    value={keywordDraft}
                    mode={schema.query.keyword.mode ?? 'expanded'}
                    hasCommittedQuery={Boolean(query.applied.keyword)}
                    disabled={!queryInteractionsEnabled}
                    onChange={(event) => setKeywordDraft(event.target.value)}
                    onSearch={(value, event) => {
                      if (event && 'nativeEvent' in event && (event.nativeEvent as KeyboardEvent).isComposing) return;
                      submitKeyword(value);
                    }}
                  />
                </div>
              ) : null}
              {visibleQuickFields.map((field) => getFilterElement(field, 'quick'))}
              {collapsedQuickFields.length && !quickExpanded ? (
                <Button key="show-quick" type="text" onClick={() => setQuickExpanded(true)}>展开筛选</Button>
              ) : null}
              {collapsedQuickFields.length && quickExpanded ? (
                <div className="sxw-list-schema-workbench__quick-expanded">
                  {collapsedQuickFields.map((field) => getFilterElement(field, 'quick'))}
                  <Button type="text" icon={<CloseOutlined aria-hidden="true" />} onClick={() => setQuickExpanded(false)}>收起</Button>
                </div>
              ) : null}
            </div>
            <Space size={4} wrap className="sxw-list-schema-workbench__filter-actions">
              {shouldShowDrawer ? (
                <Button
                  icon={<FilterOutlined aria-hidden="true" />}
                  aria-label={`更多筛选（${schema.query.ariaLabel}）${activeFilters.length ? `，已应用 ${activeFilters.length} 项` : ''}`}
                  disabled={!queryInteractionsEnabled}
                  onClick={() => { setFilterSearch(''); setFilterOpen(true); }}
                >
                  更多筛选{activeFilters.length ? ` ${activeFilters.length}` : ''}
                </Button>
              ) : null}
              {schema.query.applyMode !== 'change' ? <Button type="primary" disabled={!queryInteractionsEnabled} onClick={() => void submitFilterValues()}>{schema.query.applyMode === 'submit' ? '查询' : '应用'}</Button> : null}
              <Button disabled={!queryInteractionsEnabled} onClick={() => void resetQuery(schema.query?.resetScope ?? 'allQuery')}>重置</Button>
            </Space>
          </FilterBar>
        </div>
      ) : null}
      {activeFilters.length || query.applied.keyword ? (
        <div className="sxw-list-schema-workbench__applied">
          {query.applied.keyword ? <Tag closable onClose={(event) => { event.preventDefault(); submitKeyword(''); }}>关键词：{query.applied.keyword}</Tag> : null}
          {activeFilters.map(({ field, value }) => (
            <Tag key={field.key} closable onClose={(event) => {
              event.preventDefault();
              const nextValues = { ...(queryRef.current.applied.values as Record<string, unknown>) };
              setPathValue(nextValues, getFilterPath(field), undefined);
              const next: ListRequestParams<FilterValues> = { ...queryRef.current, applied: { ...queryRef.current.applied, values: normalizeFilterValues(nextValues) as FilterValues }, pagination: resetPagination(queryRef.current.pagination) };
              form.setFieldsValue(next.applied.values as FilterValues);
              void commitQuery(next, 'filter');
            }}>{field.filter?.label ?? field.title}：{valueLabel(value, field)}</Tag>
          ))}
          <Button type="link" size="small" onClick={() => void resetQuery('allQuery')}>清空全部</Button>
        </div>
      ) : null}
      <div className="sxw-list-schema-workbench__result-toolbar">
        {hasSelectionActions ? (
          <Space size={8} wrap>
            <Typography.Text>已选 {selectionState.selectedRowKeys.length} 项</Typography.Text>
            {visibleBatchActions.map((action) => (
              <Button
                key={action.key}
                danger={action.danger}
                disabled={actionDisabled(action.actionKey) || actionBusy || batchPreparationLoading}
                loading={batchPreparationLoading}
                icon={iconNode(action.iconKey)}
                onClick={() => void beginBatchAction(action)}
              >
                {action.label}
              </Button>
            ))}
            {lastBatchResult?.action.retryFailures && lastBatchResult.items.some((item) => item.outcome === 'failed' && item.retryable) ? <Button onClick={retryFailedBatchAction}>重试失败项</Button> : null}
            <Button type="link" onClick={() => props.selectionController?.onChange({ selectedRowKeys: [], selectedRows: [], selectedRowsCoverage: 'all-selected' }, 'clear')}>清除选择</Button>
          </Space>
        ) : <span />}
        {toolbarActions}
      </div>
    </div>
  );

  const resultSummary = runtime.summary ?? (!requestMode && 'summary' in props ? props.summary : undefined);
  const resultData = requestMode ? runtime.data : ('dataSource' in props ? props.dataSource : []);
  const resultLoading = requestMode ? runtime.loading : ('loading' in props ? Boolean(props.loading) : false);
  const resultError = requestMode ? runtime.error : ('error' in props ? props.error : undefined);
  const resultTotal = requestMode ? runtime.total : ('total' in props ? props.total ?? resultData.length : resultData.length);
  const appliedQueryActive = Boolean(query.applied.keyword || valuesAreApplied(query.applied.values as Record<string, unknown>));
  const emptyKind: EmptyStateSchema['kind'] = appliedQueryActive ? 'no-match' : 'no-data';
  const emptySchema = schema.states?.empty?.[emptyKind] ?? schema.states?.empty?.['filtered-or-empty'] ?? { kind: emptyKind, title: appliedQueryActive ? '没有符合条件的记录' : '暂无数据' };
  const selection = props.selectionController;
  const rowSelection: TableProps<Row>['rowSelection'] = schema.selection && selection ? {
    type: schema.selection.type === 'radio' ? 'radio' : 'checkbox',
    selectedRowKeys: selection.selectedRowKeys as Key[],
    preserveSelectedRowKeys: schema.selection.preserveAcrossPages !== false,
    columnWidth: schema.selection.columnWidth,
    getCheckboxProps: (record) => {
      const state = selection.getRowState?.(record);
      return { disabled: state ? !state.selectable : false, title: state?.reason };
    },
    onChange: (selectedRowKeys, selectedRows, info) => {
      const previous = getSelectionState();
      const pageKeys = new Set(resultData.map((row) => getRowKey(schema, row)));
      const selectedKeySet = new Set(selectedRowKeys);
      const priorRows = (previous.selectedRows ?? []).filter((row) => selectedKeySet.has(getRowKey(schema, row)) && !pageKeys.has(getRowKey(schema, row)));
      const mergedRows = [...priorRows, ...selectedRows];
      const spansPages = selectedRowKeys.some((key) => !pageKeys.has(key));
      const coverage = selection.selectedRowsCoverage ?? (spansPages ? 'keys-only' : 'current-page-only');
      const reason = info.type === 'all'
        ? 'all-visible'
        : info.type === 'none'
          ? 'clear'
          : info.type === 'multiple'
            ? 'page'
            : 'row';
      selection.onChange({ selectedRowKeys, selectedRows: coverage === 'keys-only' ? undefined : mergedRows, selectedRowsCoverage: coverage }, reason);
    },
  } : undefined;

  const currentPageRows = resultData;
  const summaryFields = schema.table.summary?.currentPage?.fields ?? [];
  const summaryValues = summaryFields.map((field) => {
    const values = currentPageRows.map((row) => getPathValue(row, field.valueKey));
    let value: unknown;
    if (field.aggregate === 'count') value = currentPageRows.length;
    else {
      const numbers = values.map(Number).filter(Number.isFinite);
      if (!numbers.length) value = undefined;
      else if (field.aggregate === 'sum') value = numbers.reduce((sum, number) => sum + number, 0);
      else if (field.aggregate === 'min') value = Math.min(...numbers);
      else value = Math.max(...numbers);
    }
    return { ...field, value };
  });
  const resultSummaryFields = schema.table.summary?.result?.fields ?? [];
  const renderedSummary = schema.table.summary?.rendererKey ? props.renderers?.summaries?.[schema.table.summary.rendererKey]?.({ rows: currentPageRows, result: resultSummary as Summary | undefined }) : null;

  const paginationProps = query.pagination.mode === 'offset' ? {
    current: query.pagination.current,
    pageSize: query.pagination.pageSize,
    total: resultTotal,
    showSizeChanger: schema.pagination?.showSizeChanger ?? true,
    showQuickJumper: schema.pagination?.showQuickJumper,
    hideOnSinglePage: schema.pagination?.hideOnSinglePage,
    pageSizeOptions: pageSizeOptions.map(String),
    showTotal: schema.pagination?.showTotal === false ? undefined : (total: number, range: [number, number]) => `${range[0]}-${range[1]} / ${schema.pagination?.totalLabel ?? '共'} ${total} 条`,
    onChange: (current: number, pageSize: number) => {
      const currentPagination = queryRef.current.pagination;
      if (currentPagination.mode !== 'offset') return;
      if (pageSize !== currentPagination.pageSize) handlePageSizeChange(pageSize);
      else {
        const next: ListRequestParams<FilterValues> = { ...queryRef.current, pagination: { mode: 'offset', current, pageSize } };
        void commitQuery(next, 'pagination');
      }
    },
  } : undefined;
  const offsetPagination = paginationEnabled && query.pagination.mode === 'offset' ? (
    <Pagination {...paginationProps} size="small" />
  ) : null;
  const cursorPagination = paginationEnabled && query.pagination.mode === 'cursor' ? (
    <Space size={8} className="sxw-list-schema-workbench__cursor-pagination">
      <Button disabled={cursorPage <= 1 || resultLoading || (runtime.previousCursor === undefined && cursorHistory.length === 0)} onClick={() => {
        const currentCursor = queryRef.current.pagination;
        const hasHistoryCursor = cursorHistory.length > 0;
        const cursor = runtime.previousCursor !== undefined
          ? runtime.previousCursor
          : cursorHistory[cursorHistory.length - 1];
        if (runtime.previousCursor === undefined && !hasHistoryCursor) return;
        setCursorHistory((current) => current.slice(0, -1));
        setCursorPage((current) => Math.max(1, current - 1));
        const current = queryRef.current;
        if (currentCursor.mode !== 'cursor') return;
        void commitQuery({ ...current, pagination: { mode: 'cursor', cursor, direction: 'previous', pageSize: currentCursor.pageSize } }, 'pagination');
      }}>上一页</Button>
      <Typography.Text>第 {cursorPage} 页</Typography.Text>
      <Button disabled={!runtime.nextCursor || resultLoading} onClick={() => {
        const cursor = runtime.nextCursor;
        if (!cursor) return;
        const current = queryRef.current;
        if (current.pagination.mode !== 'cursor') return;
        const currentCursor = current.pagination.cursor;
        const pageSize = current.pagination.pageSize;
        setCursorHistory((history) => [...history, currentCursor]);
        setCursorPage((page) => page + 1);
        void commitQuery({ ...current, pagination: { mode: 'cursor', cursor, direction: 'next', pageSize } }, 'pagination');
      }}>下一页</Button>
      <Segmented
        aria-label="每页记录数"
        value={query.pagination.pageSize}
        options={pageSizeOptions.map((value) => ({ label: `${value} 条`, value }))}
        onChange={(value) => handlePageSizeChange(Number(value))}
      />
    </Space>
  ) : null;
  const renderPagination = (position: 'top' | 'bottom') => {
    const configured = schema.pagination?.position ?? 'bottom';
    if (!paginationEnabled || !(configured === 'both' || configured === position)) return null;
    return <div className={`sxw-list-schema-workbench__pagination sxw-list-schema-workbench__pagination--${position}`}>{query.pagination.mode === 'cursor' ? cursorPagination : offsetPagination}</div>;
  };

  const onRow: TableProps<Row>['onRow'] = schema.table.rowClickActionKey ? (row, index) => ({
    tabIndex: 0,
    onClick: (event) => {
      const target = event.target as HTMLElement;
      if (target.closest('a,button,input,textarea,select,[role="button"],[role="menuitem"]')) return;
      void runRowAction(schema.table.rowClickActionKey!, row);
    },
    onKeyDown: (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target as HTMLElement;
      if (target.closest('a,button,input,textarea,select,[role="button"],[role="menuitem"]')) return;
      event.preventDefault();
      void runRowAction(schema.table.rowClickActionKey!, row);
    },
    'data-sxw-row-tone': schema.table.rowTone?.(row, index ?? 0) ?? 'default',
  }) : undefined;

  const tableExpandable: TableProps<Row>['expandable'] = schema.table.expandable ? {
    rowExpandable: schema.table.expandable.rowExpandable,
    expandedRowRender: (row, index) => {
      const rendererKey = schema.table.expandable?.rendererKey;
      if (rendererKey) return props.renderers?.expandedRows?.[rendererKey]?.(row, index) ?? null;
      const path = schema.table.expandable?.childrenField;
      const children = path ? getPathValue(row, String(path)) : undefined;
      return Array.isArray(children) ? <pre>{JSON.stringify(children, null, 2)}</pre> : null;
    },
  } : undefined;

  const emptyActionAvailability = emptySchema.actionKey ? props.actionAvailability?.[emptySchema.actionKey] : undefined;
  const emptyAction = emptySchema.actionKey && props.onAction && emptyActionAvailability?.visible === true ? (
    <Tooltip title={emptyActionAvailability.disabled ? emptyActionAvailability.disabledReason : undefined}>
      <span>
        <Button type="primary" disabled={emptyActionAvailability.disabled} onClick={() => void runGenericAction(emptySchema.actionKey!)}>
          {emptySchema.actionLabel ?? '继续'}
        </Button>
      </span>
    </Tooltip>
  ) : null;
  const defaultEmptyContent = (
    <Empty
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      description={(
        <Space orientation="vertical" size={6}>
          <Typography.Text strong>{emptySchema.title ?? (appliedQueryActive ? '没有符合条件的记录' : '暂无数据')}</Typography.Text>
          {emptySchema.description ? <Typography.Text type="secondary">{emptySchema.description}</Typography.Text> : null}
          {emptyAction}
        </Space>
      )}
    />
  );
  const emptyContent = emptySchema.kind === 'custom' && emptySchema.rendererKey
    ? props.renderers?.emptyStates?.[emptySchema.rendererKey]?.(emptySchema) ?? defaultEmptyContent
    : defaultEmptyContent;
  const schemaErrors = diagnostics.filter((issue) => issue.severity === 'error');
  const refreshActionKey = resultData.length ? schema.states?.staleResult?.refreshActionKey : undefined;
  const retryActionKey = refreshActionKey ?? schema.states?.requestError?.retryActionKey;
  const runStateRefresh = () => {
    const availability = retryActionKey ? props.actionAvailability?.[retryActionKey] : undefined;
    if (retryActionKey && availability?.visible === true && !availability.disabled) void runGenericAction(retryActionKey);
    else void handleRefresh();
  };
  const requestError = resultError ? (
    <Alert
      className="sxw-list-schema-workbench__request-error"
      type="error"
      showIcon
      role="alert"
      title={schema.states?.requestError?.title ?? '列表加载失败'}
      description={resultData.length ? schema.states?.staleResult?.label ?? '当前保留的是上一次成功加载的结果。' : undefined}
      action={<Button size="small" onClick={runStateRefresh}>{schema.states?.requestError?.retryLabel ?? '重试'}</Button>}
    />
  ) : null;

  const tableNode = (
    <>
      <div
        className="sxw-list-schema-workbench__table-wrap"
        role="region"
        tabIndex={0}
        aria-label={schema.table.ariaLabel ?? '列表结果'}
      >
        <Table<Row>
          rowKey={schema.rowKey as any}
          columns={finalColumns}
          dataSource={resultData as Row[]}
          loading={resultLoading ? { spinning: true, delay: schema.states?.loading?.delayMs ?? 150, tip: schema.states?.loading?.label } : false}
          size={effectiveDensity === 'compact' ? 'small' : effectiveDensity === 'comfortable' ? 'large' : 'middle'}
          rowSelection={rowSelection}
          pagination={false}
          onChange={handleTableChange}
          onRow={onRow as any}
          components={schema.table.resizableColumns ? resizable.components : undefined}
          scroll={{ ...schema.table.scroll, x: scrollX ?? schema.table.scroll?.x, y: fillTableHeight ?? schema.table.scroll?.y }}
          sticky={schema.table.stickyHeader}
          virtual={schema.table.virtual}
          bordered={schema.table.bordered}
          showHeader={schema.table.showHeader}
          tableLayout={schema.table.tableLayout}
          childrenColumnName={schema.table.childrenColumnName}
          expandable={tableExpandable}
          locale={{ emptyText: emptyContent }}
          classNames={{
            root: FILL_TABLE_CLASSES.root,
            section: FILL_TABLE_CLASSES.section,
            header: { row: FILL_TABLE_CLASSES.headerRow },
            body: { wrapper: FILL_TABLE_CLASSES.body },
          }}
          className="sxw-list-schema-workbench__table"
        />
      </div>
      {summaryValues.length || resultSummaryFields.length || renderedSummary ? (
        <div className="sxw-list-schema-workbench__summary" aria-label="列表汇总">
          {schema.table.summary?.currentPage ? <Typography.Text type="secondary">{schema.table.summary.currentPage.label ?? (query.pagination.mode === 'none' ? '结果合计' : '当前页合计')}</Typography.Text> : null}
          {summaryValues.map((item) => (
            <span key={item.key}>
              <Typography.Text type="secondary">{item.label}：</Typography.Text>
              {item.value === undefined
                ? item.formatOptions?.emptyText ?? '—'
                : formatCellValue(item.value, currentPageRows[0] ?? ({} as Row), item.format, item.formatOptions)}
            </span>
          ))}
          {schema.table.summary?.result?.label ? <Typography.Text type="secondary">{schema.table.summary.result.label}</Typography.Text> : null}
          {resultSummaryFields.map((field) => {
            const value = getPathValue(resultSummary, field.valueKey);
            return (
              <span key={field.key}>
                <Typography.Text type="secondary">{field.label}：</Typography.Text>
                {value === undefined || value === null
                  ? field.formatOptions?.emptyText ?? '—'
                  : formatCellValue(value, (resultSummary ?? {}) as Summary, field.format, field.formatOptions)}
              </span>
            );
          })}
          {renderedSummary}
        </div>
      ) : null}
      {renderPagination('bottom')}
    </>
  );

  useImperativeHandle(props.ref, () => ({
    refresh: handleRefresh,
    submitQuery: submitFilterValues,
    resetQuery,
    getAppliedQuery: () => queryRef.current,
    clearSelection: () => propsRef.current.selectionController?.onChange({ selectedRowKeys: [], selectedRows: [], selectedRowsCoverage: 'all-selected' }, 'clear'),
    focusFilter: (fieldKey) => {
      const field = fieldsByKey.get(fieldKey);
      if (!field) return;
      const isQuick = quickFields.some((item) => item.key === fieldKey);
      if (!isQuick) setFilterOpen(true);
      else if (!visibleQuickFields.some((item) => item.key === fieldKey)) setQuickExpanded(true);
      window.setTimeout(() => {
        const placement = isQuick ? 'quick' : 'advanced';
        const id = `${queryFieldId}-${placement}-${fieldKey.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
        document.getElementById(id)?.focus();
        document.getElementById(id)?.scrollIntoView({ block: 'center' });
      }, 0);
    },
  }), [fieldsByKey, handleRefresh, queryFieldId, quickFields, resetQuery, submitFilterValues, visibleQuickFields]);

  return (
    <Form form={form} component={false} layout="vertical" onValuesChange={onFilterValuesChange} onFinish={(values) => void submitFilterValues(values as FilterValues)}>
      <ListScreenContainer
        as={props.as ?? 'section'}
        frame={schema.layout === 'embedded' ? 'none' : 'inherit'}
        fill={schema.height === 'fill'}
        toolbar={listToolbar}
        className={[
          'sxw-crud-list-workbench',
          'sxw-list-schema-workbench',
          schema.layout === 'embedded' ? 'sxw-crud-list-workbench--embedded' : 'sxw-crud-list-workbench--page-surface',
          schema.height === 'fill' ? 'sxw-crud-list-workbench--fill' : '',
          facet && !facetCompact && facet.placement === 'sidebar' ? 'sxw-crud-list-workbench--with-facet' : '',
          props.className,
        ].filter(Boolean).join(' ')}
      >
        <div ref={rootRef} className="sxw-crud-list-workbench__layout" data-facet-layout={facet ? (facetCompact || facet.placement === 'drawer' ? 'drawer' : 'sidebar') : 'none'}>
          {facet && facet.placement === 'sidebar' && !facetCompact ? <aside className="sxw-crud-list-workbench__facet" aria-label={facet.ariaLabel}>{renderFacet}</aside> : null}
          <div ref={resultRef} className="sxw-crud-list-workbench__results">
            {schemaErrors.length ? <Alert type="error" showIcon title="列表配置存在问题" description={schemaErrors.map((issue) => `${issue.path}：${issue.message}`).join('；')} /> : null}
            {requestError}
            {notice ? <Alert type={notice.type} showIcon closable onClose={() => setNotice(undefined)} title={notice.message} /> : null}
            {renderPagination('top')}
            <div className="sxw-list-schema-workbench__table-region">{tableNode}</div>
          </div>
        </div>
      </ListScreenContainer>

      {shouldShowDrawer ? (
        <Drawer
          title={<Space><span>筛选条件</span>{activeFilters.length ? <Tag color="blue">已应用 {activeFilters.length} 项</Tag> : null}</Space>}
          size="min(720px, 100vw)"
          className="sxw-list-schema-workbench__filter-drawer"
          open={filterOpen}
          onClose={() => { form.setFieldsValue(queryRef.current.applied.values as FilterValues); setFilterOpen(false); }}
          destroyOnHidden={false}
          footer={<div className="sxw-list-schema-workbench__drawer-footer"><Button disabled={!queryInteractionsEnabled} onClick={() => void resetQuery('formOnly')}>重置</Button><Space><Button onClick={() => { form.setFieldsValue(queryRef.current.applied.values as FilterValues); setFilterOpen(false); }}>取消</Button><Button type="primary" loading={resultLoading} disabled={!queryInteractionsEnabled} onClick={() => void submitFilterValues()}>查询</Button></Space></div>}
        >
          <div className="sxw-list-schema-workbench__drawer-content">
            {useFilterSearch ? <div className="sxw-list-schema-workbench__filter-search"><Input allowClear prefix={<SearchOutlined aria-hidden="true" />} aria-label={typeof schema.query?.searchable === 'object' ? schema.query.searchable.ariaLabel ?? '搜索筛选字段' : '搜索筛选字段'} placeholder={typeof schema.query?.searchable === 'object' ? schema.query.searchable.placeholder ?? '搜索字段名称' : '搜索字段名称'} value={filterSearch} onChange={(event) => setFilterSearch(event.target.value)} /></div> : null}
            {filterGroups.length > 0 ? <Segmented aria-label="跳转到筛选分组" options={advancedGroupedFields.flatMap((group) => group.label ? [{ label: group.label, value: group.key }] : [])} onChange={(value) => document.getElementById(groupId(String(value)))?.scrollIntoView({ behavior: 'smooth', block: 'start' })} /> : null}
            {advancedGroupedFields.length ? advancedGroupedFields.map((group) => (
              <section key={group.key} id={group.label ? groupId(group.key) : undefined} className="sxw-list-schema-workbench__filter-group" aria-label={group.label}>
                {group.label ? <Typography.Title level={5}>{group.label}</Typography.Title> : null}
                <div className="sxw-list-schema-workbench__filter-grid" style={{ gridTemplateColumns: `repeat(${filterGridColumns}, minmax(0, 1fr))` }}>
                  {group.fields.map((field) => getFilterElement(field, 'advanced'))}
                </div>
              </section>
            )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="没有匹配的筛选字段" />}
          </div>
        </Drawer>
      ) : null}

      {facet && (facetCompact || facet.placement === 'drawer') ? <Drawer title={facet.label} placement="left" size={300} open={facetOpen} onClose={() => setFacetOpen(false)}>{renderFacet}</Drawer> : null}

      {schema.table.columnSettings || schema.toolbar?.controls?.includes('columnSettings') ? (
        <ColumnSettingsDrawer
          open={columnSettingsOpen}
          columns={fieldsForColumnSettings}
          orderable={schema.table.columnState?.orderable ?? false}
          density={effectiveDensity}
          onClose={() => setColumnSettingsOpen(false)}
          onColumnsChange={handleColumnsChange}
          onDensityChange={handleDensityChange}
          onReset={async () => {
            await props.preferences?.onReset?.();
            setViewColumnOverride(undefined);
            setDensityOverride(undefined);
            setColumnStates(resolveColumnPreferences(schema));
            setPreferences({});
          }}
        />
      ) : null}

      <Modal
        title={pendingBatch?.preparation?.title ?? '确认批量操作'}
        open={Boolean(pendingBatch)}
        onCancel={() => setPendingBatch(undefined)}
        confirmLoading={actionBusy}
        onOk={() => pendingBatch && void executeBatchAction(pendingBatch.action, pendingBatch.selection, pendingBatch.preparation)}
        okText="确认执行"
        cancelText="取消"
      >
        {pendingBatch ? <div className="sxw-list-schema-workbench__batch-preparation">
          {pendingBatch.preparation?.description ? <Typography.Paragraph>{pendingBatch.preparation.description}</Typography.Paragraph> : null}
          <Typography.Text>共影响 {pendingBatch.preparation?.affectedCount ?? pendingBatch.selection.selectedRowKeys.length} 项。</Typography.Text>
          {pendingBatch.preparation?.items?.length ? <div className="sxw-list-schema-workbench__batch-items">{pendingBatch.preparation.items.map((item) => <div key={String(item.rowKey)}><Tag color={item.status === 'ready' ? 'success' : item.status === 'blocked' ? 'error' : 'default'}>{item.status === 'ready' ? '可执行' : item.status === 'blocked' ? '受阻' : '跳过'}</Tag><Typography.Text>{item.label}</Typography.Text>{item.reason ? <Typography.Text type="secondary">{item.reason}</Typography.Text> : null}{item.details?.map((detail) => <Typography.Text key={detail.label} type="secondary">{detail.label}：{detail.value}</Typography.Text>)}</div>)}</div> : null}
        </div> : null}
      </Modal>
    </Form>
  );
}

function getRowKey<Row extends object, Values extends object, Summary>(schema: ListSchema<Row, Values, Summary, any>, row: Row): Key {
  return typeof schema.rowKey === 'function' ? schema.rowKey(row) : getPathValue(row, String(schema.rowKey)) as Key;
}
