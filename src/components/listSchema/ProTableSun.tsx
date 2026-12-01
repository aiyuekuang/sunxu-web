import {
  ClearOutlined,
  ColumnHeightOutlined,
  CloseCircleFilled,
  DownOutlined,
  DownloadOutlined,
  FilterOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  MoreOutlined,
  PlusOutlined,
  ReloadOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Badge,
  Button,
  Drawer,
  Dropdown,
  Empty,
  Form,
  Input,
  Modal,
  Popover,
  Pagination,
  Segmented,
  Space,
  Table,
  Tag,
  theme,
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
import {
  safeLocalStorageGetItem,
  safeLocalStorageRemoveItem,
  safeLocalStorageSetItem,
} from '../../business/utils/safeStorage';
import {
  TABLE_PREFERENCES_STORAGE_PREFIX,
  TABLE_WIDTH_KEY_PREFIX,
} from '../../business/utils/storageSchema';
import { ListFilterBar, ListQuickFilterBar } from '../ListFilterBar';
import type { ListFilterScopeField } from '../ListFilterBar';
import { HeaderActionButton } from '../HeaderActionButton';
import { ListKeywordSearch } from '../ListKeywordSearch';
import { ListScreenContainer } from '../PageContainers';
import { RowActions } from '../RowActions';
import { ensureVisibleFlexHookColumn } from '../resizableTableColumns';
import type { RowActionItem as DisplayRowActionItem } from '../RowActions';
import { SavedViewBar } from '../SavedViewBar';
import type { SavedViewItem } from '../SavedViewBar';
import { StatusTabs } from '../StatusTabs';
import { ListFilterControl } from './FilterControl';
import { ColumnSettingsDrawer } from './ColumnSettingsDrawer';
import { ViewApplySequence } from './viewApplySequence';
import {
  capabilityProjectedColumnsEqual,
  isCapabilityVisible,
  projectCapabilitySnapshot,
  resolveCapabilitySort,
} from './capabilityProjection';
import { buildScopeTransition } from './queryTransitions';
import {
  getSourceRow,
  normalizeTreeRows,
  reconcileBatchSelection,
  resolveBatchResultState,
} from './tableIntegrationHelpers';
import type {
  BatchActionContext,
  BatchActionPreparation,
  BatchActionSchema,
  ProTableSunProps,
  DynamicFieldKey,
  EmptyStateSchema,
  ExportActionContext,
  FacetNode,
  ListActionContext,
  ListActionAvailability,
  ListActionItemResult,
  ListActionResult,
  ListColumnSnapshot,
  ListFieldSchema,
  ListInitialQuery,
  ListFilterValuePath,
  ListOptionSource,
  ListPaginationParams,
  ListPreferenceState,
  ListRequestParams,
  ListRequestResult,
  ListSchema,
  ListSchemaDiagnostic,
  ListScopeSchema,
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
  isMissingCellValue,
  normalizeFilterValues,
  parseFiniteNumber,
  resetPagination,
  withoutFilterValue,
  parseDynamicFieldKey,
  setPathValue,
  stableSerialize,
  valuesAreApplied,
} from './utils';

type QuerySource = NonNullable<ProTableSunProps<any, any, any, any, any>['onQueryChange']> extends (
  query: any,
  source: infer Source,
) => void ? Source : never;
type RequestReason = 'initial' | 'filter' | 'keyword' | 'scope' | 'view' | 'sort' | 'pagination' | 'refresh';
type RuntimeState<Row, Summary, Capabilities extends object> = {
  data: readonly Row[];
  total: number;
  loading: boolean;
  error?: unknown;
  summary?: Summary;
  capabilities?: Readonly<Capabilities>;
  nextCursor?: string;
  previousCursor?: string;
  emptyKind?: 'not-configured';
  loadedQueryKey?: string;
};
type CursorPageTransition =
  | { kind: 'next'; historyCursor?: string }
  | { kind: 'previous' }
  | { kind: 'reset'; persistPageSize?: boolean };
type PendingCursorPageRequest<Values extends object> = {
  query: ListRequestParams<Values>;
  source: QuerySource;
  transition: CursorPageTransition;
};
type RequestOutcome<Row, Summary, Capabilities extends object> =
  | { status: 'success'; result: ListRequestResult<Row, Summary, Capabilities> }
  | { status: 'failed'; error: unknown }
  | { status: 'cancelled' };
type ActionNotice = { type: 'success' | 'info' | 'warning' | 'error'; message: string };
type PendingBatchAction<Row, Values extends object, Capabilities extends object, ActionKey extends string> = {
  action: BatchActionSchema<ActionKey>;
  preparation?: BatchActionPreparation;
  selection: SelectionState<Row>;
  context: BatchActionContext<Row, Values, Capabilities>;
};
type ColumnPreference = NonNullable<ListPreferenceState['columns']>[number];
type RuntimeField<Row, Values extends object, Key extends string = string, Capabilities extends object = object> = ListFieldSchema<Row, Values, Key | DynamicFieldKey, any, any, string, Capabilities>;
type FilterableRuntimeField<Row, Values extends object, Key extends string = string, Capabilities extends object = object> = RuntimeField<Row, Values, Key, Capabilities> & {
  filter: NonNullable<RuntimeField<Row, Values, Key>['filter']>;
};

const DEFAULT_PAGE_SIZE = 20;
const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const TABLE_MIN_BODY_HEIGHT = 80;
const DEFAULT_PAGINATION_SPACE = 64;
const FILL_BOTTOM_GAP = 2;
const ROW_INDEX_KEY = '__sxw_row_index__';
const ROW_ACTIONS_KEY = '__sxw_row_actions__';
const ROW_ACTION_COLUMN_WIDTH = 48;
const DEFAULT_COLUMN_MIN_WIDTH = 48;

type ColumnWidthConstraints = {
  minConstraints?: unknown;
  maxConstraints?: unknown;
};

function clampColumnWidth(width: number, column: ColumnWidthConstraints): number {
  const configuredMin = column.minConstraints;
  const requestedMin = typeof configuredMin === 'number' && Number.isFinite(configuredMin)
    ? Math.max(1, configuredMin)
    : DEFAULT_COLUMN_MIN_WIDTH;
  const configuredMax = column.maxConstraints;
  const maxWidth = typeof configuredMax === 'number' && Number.isFinite(configuredMax)
    ? Math.max(1, configuredMax)
    : Number.POSITIVE_INFINITY;
  const minWidth = Math.min(requestedMin, maxWidth);
  const normalizedWidth = Number.isFinite(width) ? width : minWidth;
  return Math.max(minWidth, Math.min(maxWidth, normalizedWidth));
}

function getFieldColumnWidthConstraints(table: { minWidth?: number; maxWidth?: number }): ColumnWidthConstraints {
  const maxConstraints = table.maxWidth;
  return {
    minConstraints: table.minWidth ?? (
      typeof maxConstraints === 'number' && Number.isFinite(maxConstraints)
        ? Math.min(DEFAULT_COLUMN_MIN_WIDTH, maxConstraints)
        : DEFAULT_COLUMN_MIN_WIDTH
    ),
    maxConstraints,
  };
}

function getColumnWidthConstraints(
  table: { minWidth?: number; maxWidth?: number },
  isActionColumn: boolean,
): ColumnWidthConstraints {
  return isActionColumn
    ? { minConstraints: ROW_ACTION_COLUMN_WIDTH, maxConstraints: ROW_ACTION_COLUMN_WIDTH }
    : getFieldColumnWidthConstraints(table);
}

function getColumnWidthIdentity(column: { key?: unknown; dataIndex?: unknown }): string | undefined {
  const identity = column.key ?? column.dataIndex;
  if (Array.isArray(identity)) return identity.map((part) => String(part)).join('.');
  return typeof identity === 'string' || typeof identity === 'number' ? String(identity) : undefined;
}

function readPersistedColumnWidths(storageKey?: string): Record<string, number> {
  if (!storageKey) return {};
  const raw = safeLocalStorageGetItem(storageKey);
  if (!raw) return {};
  try {
    const saved = JSON.parse(raw) as {
      version?: unknown;
      widths?: Record<string, unknown>;
    };
    if (saved.version !== 1) return {};
    const widths: Record<string, number> = {};
    if (saved.widths && typeof saved.widths === 'object' && !Array.isArray(saved.widths)) {
      for (const [key, width] of Object.entries(saved.widths)) {
        if (typeof width === 'number' && Number.isFinite(width)) widths[key] = width;
      }
    }
    return widths;
  } catch {
    return {};
  }
}

function isStorageRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readPersistedListPreferences(storageKey: string): ListPreferenceState {
  const raw = safeLocalStorageGetItem(storageKey);
  if (!raw) return {};
  try {
    const saved: unknown = JSON.parse(raw);
    if (!isStorageRecord(saved) || saved.version !== 1 || !isStorageRecord(saved.preferences)) return {};
    const stored = saved.preferences;
    const columns: ColumnPreference[] = [];
    if (Array.isArray(stored.columns)) {
      for (const item of stored.columns) {
        if (!isStorageRecord(item) || typeof item.fieldKey !== 'string' || !item.fieldKey.trim()) continue;
        columns.push({
          fieldKey: item.fieldKey,
          ...(typeof item.visible === 'boolean' ? { visible: item.visible } : {}),
          ...(typeof item.order === 'number' && Number.isFinite(item.order) ? { order: item.order } : {}),
          ...(typeof item.width === 'number' && Number.isFinite(item.width) && item.width > 0 ? { width: item.width } : {}),
          ...(item.fixed === 'start' || item.fixed === 'end' || item.fixed === false ? { fixed: item.fixed } : {}),
        });
      }
    }
    const pageSize = stored.pageSize;
    const density = stored.density;
    return {
      ...(columns.length ? { columns } : {}),
      ...(typeof pageSize === 'number' && Number.isInteger(pageSize) && pageSize > 0 ? { pageSize } : {}),
      ...(density === 'compact' || density === 'middle' || density === 'comfortable' ? { density } : {}),
    };
  } catch {
    return {};
  }
}

function writePersistedListPreferences(storageKey: string, preferences: ListPreferenceState): void {
  safeLocalStorageSetItem(storageKey, JSON.stringify({ version: 1, preferences }));
}

function applyPersistedColumnWidths(
  columns: TableColumnsType<any>,
  widths: Readonly<Record<string, number>>,
): TableColumnsType<any> {
  return columns.map((column: any) => {
    const key = getColumnWidthIdentity(column);
    const width = key ? widths[key] : undefined;
    const boundedWidth = typeof width === 'number' ? clampColumnWidth(width, column) : undefined;
    return {
      ...column,
      ...(boundedWidth !== undefined ? { width: boundedWidth } : {}),
      ...(Array.isArray(column.children)
        ? { children: applyPersistedColumnWidths(column.children, widths) }
        : {}),
    };
  });
}

function isActionField(field: { table?: { kind?: 'data' | 'actions' } }) {
  return field.table?.kind === 'actions';
}

function resolveActionAvailability<Capabilities extends object>(
  availability: ListActionAvailability<Capabilities> | undefined,
  capabilities?: Readonly<Capabilities>,
) {
  const context = { capabilities };
  return {
    visible: availability?.visible === true && isCapabilityVisible(availability.visibleWhen, capabilities),
    disabled: Boolean(availability?.disabled || availability?.disabledWhen?.(context)),
    disabledReason: availability?.disabledReason,
  };
}

function domIdPart(value: string): string {
  return Array.from(value, (character) => character.codePointAt(0)!.toString(16)).join('_') || 'empty';
}

type ValuePath = readonly (string | number)[];

function collectChangedValuePaths(value: unknown, path: ValuePath = []): ValuePath[] {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype) {
    return path.length ? [path] : [];
  }
  const entries = Object.entries(value);
  if (!entries.length) return path.length ? [path] : [];
  return entries.flatMap(([key, nested]) => collectChangedValuePaths(nested, [...path, key]));
}

function valuePathsOverlap(left: ValuePath, right: ValuePath): boolean {
  const sharedLength = Math.min(left.length, right.length);
  return left.slice(0, sharedLength).every((part, index) => String(part) === String(right[index]));
}

function hasPathValue(source: unknown, path: ValuePath): boolean {
  let current = source;
  for (const part of path) {
    if (!current || typeof current !== 'object' || !Object.prototype.hasOwnProperty.call(current, part)) return false;
    current = (current as Record<string | number, unknown>)[part];
  }
  return true;
}

function collectDependencyCycles(fields: readonly ListFieldSchema<any, any, any, any, any, any, any>[]): Set<string> {
  const byKey = new Map(fields.map((field) => [field.key, field]));
  const visiting: string[] = [];
  const visited = new Set<string>();
  const cycles = new Set<string>();
  const visit = (key: string) => {
    const cycleStart = visiting.indexOf(key);
    if (cycleStart >= 0) {
      for (const cycleKey of visiting.slice(cycleStart)) cycles.add(cycleKey);
      return;
    }
    if (visited.has(key)) return;
    const field = byKey.get(key);
    if (!field) return;
    visiting.push(key);
    for (const dependency of field.filter?.dependencies ?? []) visit(String(dependency));
    visiting.pop();
    visited.add(key);
  };
  for (const field of fields) visit(field.key);
  return cycles;
}

const EMPTY_RESIZABLE_COLUMNS: Record<string, unknown>[] = [];
const FILL_TABLE_CLASSES = {
  root: 'sxw-crud-list-workbench__fill-table-root',
  section: 'sxw-crud-list-workbench__fill-table-section',
  headerRow: 'sxw-crud-list-workbench__fill-table-header-row',
  body: 'sxw-crud-list-workbench__fill-table-body',
} as const;
const antFixed = (position?: 'start' | 'end' | false) =>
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

function isRequestMode<
  Row,
  Values extends object,
  Summary,
  SchemaKey extends string,
  ValuePaths extends Partial<Record<SchemaKey, ListFilterValuePath>>,
  Capabilities extends object,
  ActionKey extends string,
>(
  props: ProTableSunProps<Row, Values, Summary, SchemaKey, ValuePaths, Capabilities, ActionKey>,
): props is Extract<ProTableSunProps<Row, Values, Summary, SchemaKey, ValuePaths, Capabilities, ActionKey>, { request: unknown }> {
  return typeof (props as { request?: unknown }).request === 'function';
}

function getDefaultView<Values extends object>(
  schema: ListSchema<any, Values, any, any, any, any>,
  records: readonly SavedViewRecord<Values>[] | undefined,
  activeId?: string,
) {
  if (!schema.views?.enabled || !records?.length) return undefined;
  const allowed = records
    .filter((record) => schema.views?.mode !== 'personal-only' || record.scope === 'personal')
    .filter((record) => isViewSnapshotCompatible(schema, record.snapshot));
  const active = allowed.find((record) => record.id === activeId);
  if (active) return active;
  return allowed.find((record) => record.isDefault);
}

function changePageSize(pagination: ListPaginationParams, pageSize: number): ListPaginationParams {
  if (pagination.mode === 'offset') return { ...pagination, current: 1, pageSize };
  if (pagination.mode === 'cursor') return { mode: 'cursor', pageSize };
  return pagination;
}

function isViewSnapshotCompatible<Values extends object>(
  schema: ListSchema<any, Values, any, any, any, any>,
  snapshot: SavedViewSnapshot<Values>,
) {
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    Boolean(value && typeof value === 'object' && !Array.isArray(value));
  if (!isRecord(snapshot)) return false;
  if (snapshot.schemaVersion !== schema.schemaVersion) return false;
  if (snapshot.scopes !== undefined && !isRecord(snapshot.scopes)) return false;
  if (snapshot.filters !== undefined && !isRecord(snapshot.filters)) return false;
  if (snapshot.sort !== undefined && !Array.isArray(snapshot.sort)) return false;
  if (snapshot.keyword !== undefined && typeof snapshot.keyword !== 'string') return false;
  if (snapshot.density !== undefined && !['compact', 'middle', 'comfortable'].includes(snapshot.density)) return false;
  if (snapshot.pageSize !== undefined && (!Number.isInteger(snapshot.pageSize) || snapshot.pageSize <= 0)) return false;
  if (snapshot.columns !== undefined) {
    if (!Array.isArray(snapshot.columns)) return false;
    const columnKeys = new Set<string>();
    for (const column of snapshot.columns) {
      if (!isRecord(column) || typeof column.fieldKey !== 'string' || !column.fieldKey.trim() || columnKeys.has(column.fieldKey)) return false;
      if (column.visible !== undefined && typeof column.visible !== 'boolean') return false;
      if (column.order !== undefined && (typeof column.order !== 'number' || !Number.isFinite(column.order) || column.order < 0)) return false;
      if (column.width !== undefined && (typeof column.width !== 'number' || !Number.isFinite(column.width) || column.width <= 0)) return false;
      if (column.fixed !== undefined && column.fixed !== false && column.fixed !== 'start' && column.fixed !== 'end') return false;
      columnKeys.add(column.fieldKey);
    }
  }
  const dynamicFieldSets = schema.dynamicFieldSets ?? [];
  const snapshotDynamicVersions = snapshot.dynamicFieldVersions;
  if (snapshotDynamicVersions !== undefined && (!snapshotDynamicVersions || typeof snapshotDynamicVersions !== 'object' || Array.isArray(snapshotDynamicVersions))) return false;
  const dynamicVersions = snapshotDynamicVersions ?? {};
  if (Object.keys(dynamicVersions).length !== dynamicFieldSets.length) return false;
  if (!dynamicFieldSets.every((set) => dynamicVersions[set.key] === set.schemaVersion)) return false;

  const fields = [...schema.fields, ...dynamicFieldSets.flatMap((set) => set.fields)];
  return isListSortValid(schema, snapshot.sort ?? [], fields);
}

type SortValidationField = {
  key: string;
  table?: { sortable?: false | 'local' | 'remote'; sortKey?: string };
};
type SortValidationSchema = {
  fields: readonly SortValidationField[];
  dynamicFieldSets?: readonly { fields: readonly SortValidationField[] }[];
};
function isListSortValid(
  schema: SortValidationSchema,
  sort: readonly ListSort[],
  suppliedFields?: readonly SortValidationField[],
) {
  if (!Array.isArray(sort)) return false;
  const fields = suppliedFields ?? [...schema.fields, ...(schema.dynamicFieldSets ?? []).flatMap((set) => set.fields)];
  const byKey = new Map(fields.map((field) => [field.key, field]));
  const seenSortKeys = new Set<string>();
  const seenPriorities = new Set<number>();
  for (const item of sort) {
    if (!item || typeof item.fieldKey !== 'string' || seenSortKeys.has(item.fieldKey)) return false;
    const field = byKey.get(item.fieldKey);
    if (field?.table?.sortable !== 'local' && field?.table?.sortable !== 'remote') return false;
    if (item.sortKey && field.table.sortKey && item.sortKey !== field.table.sortKey) return false;
    if (item.direction !== 'ascend' && item.direction !== 'descend') return false;
    if (item.priority !== undefined && (!Number.isInteger(item.priority) || item.priority < 1)) return false;
    if (item.priority !== undefined && seenPriorities.has(item.priority)) return false;
    seenSortKeys.add(item.fieldKey);
    if (item.priority !== undefined) seenPriorities.add(item.priority);
  }
  return true;
}

function normalizeListSort(sort: readonly ListSort[], mode?: 'single' | 'multiple'): readonly ListSort[] {
  if (mode !== 'single' || sort.length === 0) return sort;
  const selected = sort.reduce((current, candidate) =>
    (candidate.priority ?? Number.NEGATIVE_INFINITY) > (current.priority ?? Number.NEGATIVE_INFINITY)
      ? candidate
      : current,
  );
  if (sort.length === 1 && selected.priority === undefined) return sort;
  return [{
    fieldKey: selected.fieldKey,
    ...(selected.sortKey ? { sortKey: selected.sortKey } : {}),
    direction: selected.direction,
  }];
}

function resolveRemoteSortPriorities(
  fields: readonly { key: string; table?: { sortable?: false | 'local' | 'remote'; sortPriority?: number } }[],
  sort: readonly ListSort[],
) {
  const remoteFields = fields.filter((field) => field.table?.sortable === 'remote');
  const remoteKeys = new Set(remoteFields.map((field) => field.key));
  const priorities = new Map<string, number>();
  const used = new Set<number>();
  const reserve = (key: string, priority?: number) => {
    if (priority === undefined || !Number.isInteger(priority) || priority < 1 || priorities.has(key) || used.has(priority)) return;
    priorities.set(key, priority);
    used.add(priority);
  };
  // Explicit query/restored-view priorities override schema defaults.
  for (const item of sort) if (remoteKeys.has(item.fieldKey)) reserve(item.fieldKey, item.priority);
  for (const field of remoteFields) reserve(field.key, field.table?.sortPriority);
  const implicitFields = remoteFields.filter((field) => !priorities.has(field.key));
  // Each implicit field gets a distinct slot, with earlier fields compared first.
  let slot = 1;
  for (const field of implicitFields.reverse()) {
    while (used.has(slot)) slot += 1;
    reserve(field.key, slot);
  }
  return priorities;
}

function allowedScopeValues<Values extends object>(
  schema: ListSchema<any, Values, any, any, any, any>,
  values?: Readonly<Record<string, unknown>>,
) {
  const result: Record<string, unknown> = {};
  const resolveSingle = (scope: NonNullable<ListSchema<any, Values, any, any, any, any>['scopes']>['primaryTabs']) => {
    if (!scope) return;
    const optionValues = scope.items.map((item) => item.value);
    const current = values?.[scope.key];
    const configuredDefault = scope.defaultValue;
    const fallback = configuredDefault !== undefined && optionValues.some((value) => Object.is(value, configuredDefault))
      ? configuredDefault
      : optionValues[0];
    const next = optionValues.some((value) => Object.is(value, current)) ? current : fallback;
    if (next !== undefined) result[scope.key] = next;
  };
  resolveSingle(schema.scopes?.primaryTabs);
  resolveSingle(schema.scopes?.statusFilters);

  const facet = schema.scopes?.facet;
  if (facet) {
    const optionValues = flattenFacet(facet.items).map((item) => item.value);
    const current = values?.[facet.key];
    const isAllowed = (value: unknown) => optionValues.some((optionValue) => Object.is(optionValue, value));
    if (facet.selection === 'multiple') {
      const candidate = Array.isArray(current) ? current : facet.defaultValue ?? [];
      result[facet.key] = candidate.filter(isAllowed);
    } else {
      const next = isAllowed(current) ? current : isAllowed(facet.defaultValue) ? facet.defaultValue : undefined;
      if (next !== undefined) result[facet.key] = next;
    }
  }
  return result;
}

function pickViewScopeValues<Values extends object>(
  schema: ListSchema<any, Values, any, any, any, any>,
  values?: Readonly<Record<string, unknown>>,
) {
  const viewScopeKeys = [schema.scopes?.primaryTabs, schema.scopes?.statusFilters, schema.scopes?.facet]
    .filter((scope) => scope?.persistence === 'view')
    .map((scope) => scope!.key);
  return Object.fromEntries(viewScopeKeys.flatMap((key) =>
    values?.[key] === undefined ? [] : [[key, values[key]]],
  ));
}

function mergeViewScopeValues<Values extends object>(
  schema: ListSchema<any, Values, any, any, any, any>,
  current: Readonly<Record<string, unknown>>,
  snapshot?: Readonly<Record<string, unknown>>,
) {
  return allowedScopeValues(schema, { ...current, ...pickViewScopeValues(schema, snapshot) });
}

function pickFilterValues<Values extends object>(
  schema: ListSchema<any, Values, any, any, any, any>,
  source?: Readonly<Partial<Values>>,
): Readonly<Values> {
  const output: Record<string, unknown> = {};
  const normalizedSource = normalizeFilterValues(source) as Partial<Values> | undefined;
  const fields = [...schema.fields, ...(schema.dynamicFieldSets ?? []).flatMap((set) => set.fields)];
  const byKey = new Map(fields.map((field) => [field.key, field]));
  for (const key of schema.query?.fields ?? []) {
    const field = byKey.get(key);
    if (!field?.filter) continue;
    const value = getPathValue(normalizedSource, getFilterPath(field));
    if (value !== undefined) setPathValue(output, getFilterPath(field), value);
  }
  return (normalizeFilterValues(output) ?? {}) as Readonly<Values>;
}

function resolveInitialFilterValues<Values extends object>(
  schema: ListSchema<any, Values, any, any, any, any>,
  sources: readonly (Readonly<Partial<Values>> | undefined)[],
): Readonly<Values> {
  const output: Record<string, unknown> = {};
  const fields = [...schema.fields, ...(schema.dynamicFieldSets ?? []).flatMap((set) => set.fields)];
  const byKey = new Map(fields.map((field) => [field.key, field]));
  for (const key of schema.query?.fields ?? []) {
    const field = byKey.get(key);
    if (!field?.filter) continue;
    const path = getFilterPath(field);
    for (let index = sources.length - 1; index >= 0; index -= 1) {
      const source = sources[index];
      if (!source || !hasPathValue(source, path)) continue;
      setPathValue(output, path, getPathValue(source, path));
      break;
    }
  }
  return pickFilterValues(schema, output as Partial<Values>);
}

function resolveInitialQuery<
  Row,
  Values extends object,
  Summary,
  SchemaKey extends string,
  ValuePaths extends Partial<Record<SchemaKey, ListFilterValuePath>>,
  Capabilities extends object,
  ActionKey extends string,
>(
  props: ProTableSunProps<Row, Values, Summary, SchemaKey, ValuePaths, Capabilities, ActionKey>,
): ListRequestParams<Values> {
  const schema = props.schema;
  if (!isRequestMode(props) && props.queryController) {
    const controlled = props.queryController.value;
    return {
      ...controlled,
      applied: {
        ...controlled.applied,
        values: pickFilterValues(schema, controlled.applied.values),
        fixedContext: {},
        scopes: allowedScopeValues(schema, controlled.applied.scopes),
        sort: normalizeListSort(controlled.applied.sort, schema.table.sortMode),
      },
    };
  }
  const activeView = getDefaultView(schema, props.viewController?.items, props.viewController?.activeId);
  const snapshot = activeView?.snapshot;
  const viewIncludes = (key: SavedViewSnapshot<Values> extends never ? never : string) =>
    schema.views?.snapshot.includes(key as never) ?? false;
  const values = resolveInitialFilterValues(schema, [
    schema.query?.initialValues,
    activeView && viewIncludes('filters') ? snapshot?.filters : undefined,
    props.initialQuery?.values,
  ]);
  const keyword = activeView && viewIncludes('keyword')
    ? snapshot?.keyword
    : props.initialQuery?.keyword ?? schema.query?.keyword?.initialValue;
  const initialScopes = props.initialQuery?.scopes ?? {};
  const scopes = activeView && viewIncludes('scope')
    ? mergeViewScopeValues(schema, initialScopes, snapshot?.scopes)
    : allowedScopeValues(schema, initialScopes);
  const sort = activeView && viewIncludes('sort')
    ? snapshot?.sort ?? schema.table.defaultSort ?? []
    : props.initialQuery?.sort ?? schema.table.defaultSort ?? [];
  const projectedSort = resolveCapabilitySort(schema, sort, false).sort;
  const pageSize = (activeView && viewIncludes('pageSize') ? snapshot?.pageSize : undefined) ??
    props.preferences?.value.pageSize ??
    readPersistedListPreferences(`${TABLE_PREFERENCES_STORAGE_PREFIX}${schema.id}`).pageSize ??
    schema.pagination?.defaultPageSize ?? DEFAULT_PAGE_SIZE;
  const pagination: ListPaginationParams = schema.pagination?.mode === 'none'
    ? { mode: 'none' }
    : schema.pagination?.mode === 'cursor'
      ? { mode: 'cursor', pageSize }
      : { mode: 'offset', current: 1, pageSize };
  const fixedContext = isRequestMode(props) ? props.fixedContext ?? {} : {};
  return {
    applied: { values, keyword, fixedContext, scopes, sort: projectedSort },
    pagination,
  };
}

function resolveColumnPreferences<Row, Values extends object, Summary>(
  schema: ListSchema<Row, Values, Summary, any, any, any>,
  preferenceColumns?: readonly ColumnPreference[],
  snapshotColumns?: readonly ColumnPreference[],
): ColumnPreference[] {
  const tableFields = [...schema.fields, ...(schema.dynamicFieldSets ?? []).flatMap((set) => set.fields)].filter((field) => field.table);
  const fields = [
    ...tableFields.filter((field) => !isActionField(field)),
    ...tableFields.filter(isActionField),
  ];
  const source = snapshotColumns ?? preferenceColumns ?? [];
  const byKey = new Map(source.map((item) => [item.fieldKey, item]));
  const resolved = fields.map((field, index) => {
    const saved = byKey.get(field.key);
    const isActionColumn = isActionField(field);
    const locked = isActionColumn || (schema.table.columnState?.lockedKeys?.includes(field.key) ?? false);
    const rawWidth = isActionColumn
      ? ROW_ACTION_COLUMN_WIDTH
      : saved?.width ?? field.table?.width;
    const width = rawWidth === undefined || !Number.isFinite(rawWidth)
      ? undefined
      : clampColumnWidth(rawWidth, getColumnWidthConstraints(field.table!, isActionColumn));
    return {
      fieldKey: field.key,
      visible: locked || (saved?.visible ?? field.table?.visible ?? true),
      order: locked ? index : Number.isFinite(saved?.order) ? saved!.order! : index,
      width,
      fixed: isActionColumn ? 'end' : locked ? field.table?.fixed : saved?.fixed ?? field.table?.fixed,
    };
  }).sort((left, right) => (left.order ?? 0) - (right.order ?? 0));
  const lockedKeys = new Set([
    ...(schema.table.columnState?.lockedKeys ?? []),
    ...fields.filter(isActionField).map((field) => field.key),
  ]);
  fields.forEach((field, targetIndex) => {
    if (!lockedKeys.has(field.key)) return;
    const currentIndex = resolved.findIndex((item) => item.fieldKey === field.key);
    if (currentIndex < 0 || currentIndex === targetIndex) return;
    const [lockedColumn] = resolved.splice(currentIndex, 1);
    resolved.splice(targetIndex, 0, lockedColumn);
  });
  return resolved.map((item, index) => ({ ...item, order: index }));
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

function getRequestErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error.trim()) return error;
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' && error.message.trim()) {
    return error.message;
  }
  return '请求未完成，请检查网络或稍后重试。';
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

function valueLabel(value: unknown, field: ListFieldSchema<any, any, any, any, any, any, any>): string {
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

function lightFilterSelectionCount(
  value: unknown,
  field: ListFieldSchema<any, any, any, any, any, any, any>,
): number | undefined {
  return field.filter?.control === 'multiSelect' && Array.isArray(value)
    ? value.length
    : undefined;
}

function lightFilterAppliedLabel(
  label: string,
  value: unknown,
  field: ListFieldSchema<any, any, any, any, any, any, any>,
): string {
  const selectedCount = lightFilterSelectionCount(value, field);
  return selectedCount === undefined
    ? `${label}: ${valueLabel(value, field)}`
    : `${label}，已选 ${selectedCount} 项`;
}

function hasFilterValue(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return false;
  return !Array.isArray(value) || value.length > 0;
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
export function ProTableSun<
  Row extends object,
  FilterValues extends object,
  Summary = unknown,
  SchemaKey extends string = Extract<keyof Row | keyof FilterValues, string>,
  ValuePaths extends Partial<Record<SchemaKey, ListFilterValuePath>> = {},
  Capabilities extends object = object,
  ActionKey extends string = string,
>(
  props: ProTableSunProps<Row, FilterValues, Summary, SchemaKey, ValuePaths, Capabilities, ActionKey>,
) {
  const { id, schemaVersion } = props.schema;
  return (
    <ProTableSunInstance<Row, FilterValues, Summary, SchemaKey, ValuePaths, Capabilities, ActionKey>
      key={JSON.stringify([id, typeof schemaVersion, schemaVersion])}
      {...props}
    />
  );
}

function ProTableSunInstance<
  Row extends object,
  FilterValues extends object,
  Summary = unknown,
  SchemaKey extends string = Extract<keyof Row | keyof FilterValues, string>,
  ValuePaths extends Partial<Record<SchemaKey, ListFilterValuePath>> = {},
  Capabilities extends object = object,
  ActionKey extends string = string,
>(
  props: ProTableSunProps<Row, FilterValues, Summary, SchemaKey, ValuePaths, Capabilities, ActionKey>,
) {
  const { schema } = props;
  const { token } = theme.useToken();
  const listActionIconStyle = { fontSize: token.fontSize };
  const columnWidthPersistenceKey = schema.table.resizableColumns
    ? schema.table.columnWidthPersistenceKey === false
      ? undefined
      : schema.table.columnWidthPersistenceKey ?? `${TABLE_WIDTH_KEY_PREFIX}${schema.id}`
    : undefined;
  const preferencePersistenceKey = `${TABLE_PREFERENCES_STORAGE_PREFIX}${schema.id}`;
  const [persistedColumnWidths, setPersistedColumnWidths] = useState<Readonly<Record<string, number>>>(
    () => readPersistedColumnWidths(columnWidthPersistenceKey),
  );
  const persistedColumnWidthsRef = useRef(persistedColumnWidths);
  persistedColumnWidthsRef.current = persistedColumnWidths;
  useEffect(() => {
    const next = readPersistedColumnWidths(columnWidthPersistenceKey);
    persistedColumnWidthsRef.current = next;
    setPersistedColumnWidths(next);
  }, [columnWidthPersistenceKey]);
  const [form] = Form.useForm<FilterValues>();
  const requestMode = isRequestMode(props);
  const queryController = !requestMode && 'queryController' in props ? props.queryController : undefined;
  const controlledQueryKey = queryController ? stableSerialize(queryController.value) : undefined;
  const fixedContextKey = requestMode ? stableSerialize(props.fixedContext ?? {}) : '{}';
  const fixedContextKeyRef = useRef(fixedContextKey);
  const [query, setQuery] = useState<ListRequestParams<FilterValues>>(() => resolveInitialQuery(props));
  const queryRef = useRef(query);
  queryRef.current = query;
  const primaryScope = schema.scopes?.primaryTabs;
  const statusScope = schema.scopes?.statusFilters;
  const scopeTabItems = primaryScope?.items ?? [];
  const statusTabItems = statusScope?.items ?? [];
  const optionKey = (items: readonly { value: unknown }[], selected: unknown) => String(Math.max(0, items.findIndex((item) => Object.is(item.value, selected))));
  const scopeValue = (key: string, fallback: unknown) => query.applied.scopes[key] ?? fallback;
  const [runtime, setRuntime] = useState<RuntimeState<Row, Summary, Capabilities>>({ data: [], total: 0, loading: false });
  const runtimeRef = useRef(runtime);
  runtimeRef.current = runtime;
  const [treeExpansionInitialized, setTreeExpansionInitialized] = useState(false);
  const resultData: readonly Row[] = requestMode
    ? runtime.data
    : ('dataSource' in props ? props.dataSource ?? [] : []);
  const currentPageRowsRef = useRef<readonly Row[]>([]);
  currentPageRowsRef.current = resultData;
  const effectiveChildrenColumnName = schema.table.childrenColumnName ?? 'children';
  const normalizedTreeData = useMemo(
    () => normalizeTreeRows(resultData, effectiveChildrenColumnName),
    [effectiveChildrenColumnName, resultData],
  );
  const tableData = normalizedTreeData.data;
  const getOriginalRow = useCallback(
    (row: Row) => getSourceRow(row, normalizedTreeData.sourceRows),
    [normalizedTreeData],
  );
  const hasTreeRowsInData = tableData.some((row) => {
    const children = Reflect.get(row, effectiveChildrenColumnName);
    return Array.isArray(children) && children.length > 0;
  });
  useLayoutEffect(() => {
    if (schema.table.defaultExpandAllRows && hasTreeRowsInData) {
      setTreeExpansionInitialized(true);
    }
  }, [hasTreeRowsInData, schema.table.defaultExpandAllRows]);
  const propsRef = useRef(props);
  propsRef.current = props;
  const controllerRef = useRef<AbortController | undefined>(undefined);
  const filterChangeTimerRef = useRef<number | undefined>(undefined);
  const submitFilterValuesRef = useRef<(values?: Partial<FilterValues>, submitSurface?: 'quick' | 'advanced', keywordValue?: string, statusScopeValue?: unknown) => Promise<void>>(async () => {});
  const requestSequenceRef = useRef(0);
  const viewApplySequenceRef = useRef(new ViewApplySequence());
  const viewApplyControllerRef = useRef<AbortController | undefined>(undefined);
  const pendingViewApplyRef = useRef<{ id: string; sequence: number; origin: 'internal' | 'controlled' } | undefined>(undefined);
  const lastControllerActiveIdRef = useRef(props.viewController?.activeId);
  const unresolvedControllerActiveIdRef = useRef<string | undefined>(undefined);
  const hasClearedControllerActiveIdRef = useRef(false);
  const mountedRef = useRef(true);
  const initializationRef = useRef(false);
  const initialViewApplyClaimedRef = useRef(false);
  const [keywordDraft, setKeywordDraft] = useState(query.applied.keyword ?? '');
  const [filterOpen, setFilterOpen] = useState(false);
  const [statusScopeDraft, setStatusScopeDraft] = useState<unknown>();
  const filterWasOpenRef = useRef(false);
  useEffect(() => {
    if (filterOpen && !filterWasOpenRef.current && statusScope) {
      const fallback = statusScope.defaultValue ?? statusScope.items[0]?.value;
      setStatusScopeDraft(queryRef.current.applied.scopes[statusScope.key] ?? fallback);
    }
    filterWasOpenRef.current = filterOpen;
  }, [filterOpen, query.applied.scopes, statusScope]);
  const [openLightFilterKey, setOpenLightFilterKey] = useState<string>();
  const [visibleLightFilterKeys, setVisibleLightFilterKeys] = useState<readonly string[]>([]);
  const [visibleLightStatusScope, setVisibleLightStatusScope] = useState(false);
  const [facetOpen, setFacetOpen] = useState(false);
  const [facetCompact, setFacetCompact] = useState(false);
  const [facetSearch, setFacetSearch] = useState('');
  const [filterSearch, setFilterSearch] = useState('');
  const [pendingFilterFocus, setPendingFilterFocus] = useState<{ fieldKey: string; placement: 'quick' | 'advanced' }>();
  const [viewportWidth, setViewportWidth] = useState(() => typeof window === 'undefined' ? 1280 : window.innerWidth);
  const [notice, setNotice] = useState<ActionNotice>();
  const [viewError, setViewError] = useState<string>();
  const [activeViewId, setActiveViewId] = useState(() =>
    getDefaultView(schema, props.viewController?.items, props.viewController?.activeId)?.id,
  );
  const invalidatePendingViewApply = useCallback(() => {
    const pending = pendingViewApplyRef.current;
    if (pending && (pending.origin === 'controlled' || propsRef.current.viewController?.activeId === pending.id)) {
      setActiveViewId(pending.id);
    }
    viewApplySequenceRef.current.invalidate();
    viewApplyControllerRef.current?.abort();
  }, []);
  const [viewItems, setViewItems] = useState<readonly SavedViewRecord<FilterValues>[]>(props.viewController?.items ?? []);
  const [preferences, setPreferences] = useState<ListPreferenceState>(
    () => props.preferences?.value ?? readPersistedListPreferences(preferencePersistenceKey),
  );
  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;
  const initialView = getDefaultView(schema, props.viewController?.items, activeViewId);
  const [columnStates, setColumnStates] = useState<ColumnPreference[]>(() =>
    resolveColumnPreferences(
      schema,
      preferences.columns,
      schema.views?.snapshot.includes('columns') ? initialView?.snapshot.columns : undefined,
    ),
  );
  const [viewColumnOverride, setViewColumnOverride] = useState<readonly ColumnPreference[] | undefined>();
  const [densityOverride, setDensityOverride] = useState<ListPreferenceState['density']>();
  const [cursorPage, setCursorPage] = useState(1);
  const [cursorHistory, setCursorHistory] = useState<Array<string | undefined>>([]);
  const pendingCursorPageRequestRef = useRef<PendingCursorPageRequest<FilterValues> | undefined>(undefined);
  const pendingCapabilitySortRestoreRef = useRef<{
    viewId: string;
    queryKey: string;
    requestedSort: readonly ListSort[];
  } | undefined>(undefined);
  const [columnSettingsOpen, setColumnSettingsOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [busyActionKey, setBusyActionKey] = useState<ActionKey>();
  const [pendingBatch, setPendingBatch] = useState<PendingBatchAction<Row, FilterValues, Capabilities, ActionKey>>();
  const [pendingBatchError, setPendingBatchError] = useState<string>();
  const [batchPreparationLoading, setBatchPreparationLoading] = useState(false);
  const [lastBatchResult, setLastBatchResult] = useState<{
    action: BatchActionSchema<ActionKey>;
    items: readonly ListActionItemResult[];
    preparation?: BatchActionPreparation;
  }>();
  const rootRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const lightFilterBarRef = useRef<HTMLDivElement>(null);
  const lightKeywordRef = useRef<HTMLDivElement>(null);
  const lightFilterMeasureRef = useRef<HTMLDivElement>(null);
  const lightStatusMeasureRef = useRef<HTMLDivElement>(null);
  const lightOverflowMeasureRef = useRef<HTMLButtonElement>(null);
  const lightResetMeasureRef = useRef<HTMLButtonElement>(null);
  const lightApplyMeasureRef = useRef<HTMLButtonElement>(null);
  const lightTriggerRefs = useRef(new Map<string, HTMLElement>());
  const visibleLightFilterKeysRef = useRef<readonly string[]>([]);
  const tableWrapRef = useRef<HTMLDivElement>(null);
  const queryFieldId = useId().replaceAll(':', '');
  visibleLightFilterKeysRef.current = visibleLightFilterKeys;

  useEffect(() => {
    const container = tableWrapRef.current;
    if (!container) return undefined;
    const cleanOwnedAttributes = () => {
      container.querySelectorAll<HTMLElement>('[data-sxw-list-scroll-region="true"]').forEach((node) => {
        node.removeAttribute('role');
        node.removeAttribute('aria-label');
        node.removeAttribute('tabindex');
        node.removeAttribute('data-sxw-list-scroll-region');
        node.classList.remove('sxw-list-schema-workbench__table-scroll-region');
      });
    };
    let resizeObserver: ResizeObserver | undefined;
    const syncScrollableRegion = () => {
      const candidates = [...container.querySelectorAll<HTMLElement>('.ant-table-content, .ant-table-body')];
      const horizontal = candidates.find((node) => {
        const overflow = getComputedStyle(node).overflowX;
        return (overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay') &&
          node.scrollWidth > node.clientWidth + 1;
      });
      const vertical = candidates.find((node) => {
        const overflow = getComputedStyle(node).overflowY;
        return (overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay') &&
          node.scrollHeight > node.clientHeight + 1;
      });
      const target = horizontal ?? vertical;
      for (const node of candidates) {
        if (node !== target && node.dataset.sxwListScrollRegion === 'true') {
          node.removeAttribute('role');
          node.removeAttribute('aria-label');
          node.removeAttribute('tabindex');
          node.removeAttribute('data-sxw-list-scroll-region');
          node.classList.remove('sxw-list-schema-workbench__table-scroll-region');
        }
        resizeObserver?.observe(node);
      }
      if (!target) return;
      target.dataset.sxwListScrollRegion = 'true';
      target.setAttribute('role', 'region');
      target.setAttribute('aria-label', schema.table.ariaLabel);
      target.tabIndex = 0;
      target.classList.add('sxw-list-schema-workbench__table-scroll-region');
    };
    resizeObserver = typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(syncScrollableRegion);
    const mutationObserver = new MutationObserver(syncScrollableRegion);
    mutationObserver.observe(container, { childList: true, subtree: true });
    resizeObserver?.observe(container);
    syncScrollableRegion();
    return () => {
      mutationObserver.disconnect();
      resizeObserver?.disconnect();
      cleanOwnedAttributes();
    };
  }, [schema.id, schema.schemaVersion, schema.table.ariaLabel]);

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

  useEffect(() => {
    const syncFullscreenState = () => setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener('fullscreenchange', syncFullscreenState);
    syncFullscreenState();
    return () => document.removeEventListener('fullscreenchange', syncFullscreenState);
  }, []);

  const activeViewRecord = viewItems.find((view) =>
    view.id === activeViewId &&
    (schema.views?.mode !== 'personal-only' || view.scope === 'personal') &&
    isViewSnapshotCompatible(schema, view.snapshot),
  );
  const viewSnapshotsColumns = Boolean(schema.views?.snapshot.includes('columns'));
  const viewSnapshotsDensity = Boolean(schema.views?.snapshot.includes('density'));
  const activeViewOwnsColumns = activeViewRecord?.snapshot.columns !== undefined;
  const activeViewOwnsDensity = activeViewRecord?.snapshot.density !== undefined;
  const activeViewOwnsPageSize = activeViewRecord?.snapshot.pageSize !== undefined;
  const viewColumns = viewSnapshotsColumns ? viewColumnOverride ?? activeViewRecord?.snapshot.columns : undefined;
  const effectiveColumnStates = useMemo(() => viewColumns
    ? resolveColumnPreferences(schema, undefined, viewColumns)
    : columnStates, [columnStates, schema, viewColumns]);
  const effectiveDensity = (viewSnapshotsDensity ? densityOverride ?? activeViewRecord?.snapshot.density : undefined) ??
    preferences.density ?? schema.table.density ?? 'middle';

  const allFields = useMemo(
    () => [...schema.fields, ...(schema.dynamicFieldSets ?? []).flatMap((set) => set.fields)] as readonly RuntimeField<Row, FilterValues, SchemaKey>[],
    [schema.dynamicFieldSets, schema.fields],
  );
  const fieldsByKey = useMemo(() => new Map<string, RuntimeField<Row, FilterValues, SchemaKey>>(allFields.map((field) => [field.key, field])), [allFields]);
  const dependencyCycleKeys = useMemo(() => collectDependencyCycles(allFields), [allFields]);
  const queryFields = useMemo(
    () => (schema.query?.fields ?? []).map((key) => fieldsByKey.get(key)).filter((field): field is FilterableRuntimeField<Row, FilterValues, SchemaKey> => Boolean(field?.filter)),
    [fieldsByKey, schema.query?.fields],
  );
  const schemaFieldKeyCounts = new Map<string, number>();
  for (const field of allFields) schemaFieldKeyCounts.set(field.key, (schemaFieldKeyCounts.get(field.key) ?? 0) + 1);
  const duplicateSchemaFieldKeys = new Set([...schemaFieldKeyCounts].filter(([, count]) => count > 1).map(([key]) => key));
  const queryFieldKeys = schema.query?.fields ?? [];
  const duplicateQueryFieldKeys = new Set(queryFieldKeys.filter((key, index) => queryFieldKeys.indexOf(key) !== index));
  const invalidQueryFieldKeys = queryFieldKeys.filter((key) => {
    const field = fieldsByKey.get(key);
    return !field?.filter || duplicateSchemaFieldKeys.has(key) || (field.filter.valuePath !== undefined && field.filter.valuePath.length === 0) ||
      (typeof field.filter.optionSourceKey === 'string' && !field.filter.optionSourceKey.trim());
  });
  const dynamicSetKeys = new Set((schema.dynamicFieldSets ?? []).map((set) => set.key));
  const dynamicSetKeyCounts = new Map<string, number>();
  for (const set of schema.dynamicFieldSets ?? []) dynamicSetKeyCounts.set(set.key, (dynamicSetKeyCounts.get(set.key) ?? 0) + 1);
  const duplicateDynamicSetKeys = new Set([...dynamicSetKeyCounts].filter(([, count]) => count > 1).map(([key]) => key));
  const invalidDynamicQueryFieldKeys = (schema.query?.fields ?? []).filter((key) => {
    if (!key.startsWith('dynamic:')) return false;
    const dynamicKey = parseDynamicFieldKey(key);
    return !dynamicKey || !dynamicSetKeys.has(dynamicKey.setKey) || duplicateDynamicSetKeys.has(dynamicKey.setKey);
  });
  const restoreFilterValues = useCallback((values: Readonly<Partial<FilterValues>>) => {
    form.setFields(queryFields.map((field) => {
      const path = getFilterPath(field);
      return {
        name: path as Parameters<typeof form.setFieldValue>[0],
        value: getPathValue(values, path),
        touched: false,
        errors: [],
        warnings: [],
      };
    }));
  }, [form, queryFields]);

  const queryFieldsConfigured = invalidQueryFieldKeys.length === 0 && invalidDynamicQueryFieldKeys.length === 0 && duplicateQueryFieldKeys.size === 0 &&
    !queryFields.some((field) => dependencyCycleKeys.has(field.key));
  const initialQuerySort = props.initialQuery?.sort;
  const controlledQuerySort = queryController?.value.applied.sort;
  const hasViewController = Boolean(props.viewController);
  const hasSavedViews = Boolean(schema.views?.enabled && props.viewController);
  const configuredSort = requestMode
    ? initializationRef.current ? query.applied.sort : initialQuerySort ?? schema.table.defaultSort ?? []
    : controlledQuerySort ?? query.applied.sort;
  const invalidInitialSort = !isListSortValid(schema, configuredSort, allFields);
  const hasQueryController = requestMode || Boolean(queryController);
  const queryInteractionsEnabled = hasQueryController && queryFieldsConfigured && !invalidInitialSort;
  const paginationEnabled = query.pagination.mode !== 'none';
  const pageSizeOptions = schema.pagination?.pageSizeOptions ?? DEFAULT_PAGE_SIZE_OPTIONS;
  const actionAvailability = props.actionAvailability;
  const selectionController = props.selectionController;
  const viewRecords = props.viewController?.items;
  const preferencePageSize = props.preferences?.value.pageSize;
  const optionSources = props.optionSources;
  const renderers = props.renderers;
  const hasActionHandler = typeof (props as { onAction?: unknown }).onAction === 'function';
  const hasRowActionHandler = typeof (props as { onRowAction?: unknown }).onRowAction === 'function';
  const hasToolbarActionHandler = typeof (props as { onToolbarAction?: unknown }).onToolbarAction === 'function';
  const hasBatchActionHandler = typeof (props as { onBatchAction?: unknown }).onBatchAction === 'function';
  const hasBatchPreparationHandler = typeof (props as { onPrepareBatchAction?: unknown }).onPrepareBatchAction === 'function';
  const hasExportHandler = typeof (props as { onExport?: unknown }).onExport === 'function';
  const canRefresh = requestMode || ('onRetry' in props && typeof props.onRetry === 'function') || typeof props.onQueryChange === 'function';

  const diagnostics = useMemo(() => {
    const issues: ListSchemaDiagnostic[] = [];
    const add = (severity: ListSchemaDiagnostic['severity'], code: string, path: string, message: string) =>
      issues.push({ severity, code, path, message });
    const seen = new Set<string>();
    const explicitSortPriorities = new Map<number, string>();
    const dynamicSetKeys = new Set((schema.dynamicFieldSets ?? []).map((set) => set.key));
    const dynamicSetKeyCounts = new Map<string, number>();
    for (const set of schema.dynamicFieldSets ?? []) dynamicSetKeyCounts.set(set.key, (dynamicSetKeyCounts.get(set.key) ?? 0) + 1);
    for (const [index, field] of allFields.entries()) {
      if (seen.has(field.key)) add('error', 'duplicate-field-key', `fields[${index}].key`, `字段 key “${field.key}”重复。`);
      seen.add(field.key);
      if (field.table && (field.dataIndex === undefined) === !field.getValue) {
        add('error', 'field-value-source', `fields[${index}]`, '表格字段必须且只能配置 dataIndex 或 getValue。');
      }
      if (field.table) {
        for (const [widthKey, width] of [
          ['width', field.table.width],
          ['minWidth', field.table.minWidth],
          ['maxWidth', field.table.maxWidth],
        ] as const) {
          if (width !== undefined && (!Number.isFinite(width) || width <= 0)) {
            add('error', 'invalid-column-width', `fields.${field.key}.table.${widthKey}`, '列宽必须是大于 0 的有限数值。');
          }
        }
        if (field.table.minWidth !== undefined && field.table.maxWidth !== undefined && field.table.minWidth > field.table.maxWidth) {
          add('error', 'invalid-column-width-range', `fields.${field.key}.table`, '列最小宽度不能大于最大宽度。');
        } else if (field.table.width !== undefined && (
          (field.table.minWidth !== undefined && field.table.width < field.table.minWidth) ||
          (field.table.maxWidth !== undefined && field.table.width > field.table.maxWidth)
        )) {
          add('warning', 'column-width-outside-range', `fields.${field.key}.table.width`, '列默认宽度超出最小/最大宽度，运行时会按约束调整。');
        }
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
      if (field.filter?.valuePath !== undefined && field.filter.valuePath.length === 0) {
        add('error', 'empty-filter-value-path', `fields.${field.key}.filter.valuePath`, '筛选值路径至少需要包含一个路径段。');
      }
      if (field.filter?.optionSourceKey && field.filter.options) {
        add('error', 'ambiguous-option-source', `fields[${index}].filter`, 'options 与 optionSourceKey 不能同时配置。');
      }
      if (typeof field.filter?.optionSourceKey === 'string' && !field.filter.optionSourceKey.trim()) {
        add('error', 'invalid-option-source-key', `fields.${field.key}.filter.optionSourceKey`, '远程候选数据源 key 不能为空或只包含空白字符。');
      }
      if (field.filter?.options && !['select', 'multiSelect', 'treeSelect', 'boolean'].includes(field.filter.control ?? 'text')) {
        add('error', 'unsupported-static-options-control', `fields.${field.key}.filter.options`, '静态候选项只支持 select、multiSelect、treeSelect 和 boolean 控件。');
      }
      if (field.filter?.optionSourceKey && !['select', 'multiSelect', 'treeSelect', 'boolean'].includes(field.filter.control ?? 'text')) {
        add('error', 'unsupported-option-source-control', `fields.${field.key}.filter.optionSourceKey`, '远程候选数据源只支持 select、multiSelect、treeSelect 和 boolean 控件。');
      }
      if (field.key.startsWith('dynamic:')) {
        const dynamicKey = parseDynamicFieldKey(field.key);
        if (!dynamicKey) add('error', 'invalid-dynamic-field-key', `fields[${index}].key`, '动态字段 key 必须符合 dynamic:<setKey>:<fieldKey>，且两个部分不能为空并且不能包含冒号。');
        else if (!dynamicSetKeys.has(dynamicKey.setKey)) add('error', 'unknown-dynamic-field-set', `fields[${index}].key`, `动态字段 key 引用了未定义的字段集 “${dynamicKey.setKey}”。`);
      }
      if (schema.query?.fields.some((key) => key === field.key) && field.filter?.groupKey && !schema.query.groups?.some((group) => group.key === field.filter?.groupKey)) {
        add('error', 'missing-filter-group', `fields[${index}].filter.groupKey`, `筛选分组 “${field.filter.groupKey}”未定义。`);
      }
      if (field.table && field.display === 'custom' && !field.table.rendererKey) {
        add('error', 'missing-cell-renderer', `fields[${index}].table.rendererKey`, 'custom 单元格必须配置 rendererKey。');
      }
    }
    for (const [setIndex, set] of (schema.dynamicFieldSets ?? []).entries()) {
      if (!set.key || set.key.includes(':')) add('error', 'invalid-dynamic-field-set-key', `dynamicFieldSets[${setIndex}].key`, '动态字段集 key 必须非空且不能包含冒号。');
      if (set.key && dynamicSetKeyCounts.get(set.key)! > 1 && (schema.dynamicFieldSets ?? []).findIndex((item) => item.key === set.key) === setIndex) {
        add('error', 'duplicate-dynamic-field-set-key', `dynamicFieldSets[${setIndex}].key`, `动态字段集 key “${set.key}”重复；版本快照无法区分这些字段集。`);
      }
      for (const [fieldIndex, field] of set.fields.entries()) {
        const dynamicKey = parseDynamicFieldKey(field.key);
        if (!dynamicKey || dynamicKey.setKey !== set.key) add('error', 'dynamic-field-set-key-mismatch', `dynamicFieldSets[${setIndex}].fields[${fieldIndex}].key`, `动态字段 key 必须引用所属字段集 “${set.key}”。`);
      }
    }
    const queryKeys = new Set<string>();
    for (const [index, key] of (schema.query?.fields ?? []).entries()) {
      if (queryKeys.has(key)) add('error', 'duplicate-query-field', `query.fields[${index}]`, `筛选字段 “${key}”重复。`);
      queryKeys.add(key);
      if (!fieldsByKey.get(key)) add('error', 'missing-query-field', `query.fields[${index}]`, `找不到字段 “${key}”。`);
      else if (!fieldsByKey.get(key)?.filter) add('error', 'query-field-without-filter', `query.fields[${index}]`, `字段 “${key}”未配置 filter。`);
    }
    const clearFilterKeys = schema.scopes?.primaryTabs?.clearFilterKeys ?? [];
    const seenClearFilterKeys = new Set<string>();
    for (const [index, key] of clearFilterKeys.entries()) {
      if (seenClearFilterKeys.has(key)) {
        add('error', 'duplicate-primary-tab-clear-filter', `scopes.primaryTabs.clearFilterKeys[${index}]`, `清除字段 “${key}”重复。`);
        continue;
      }
      seenClearFilterKeys.add(key);
      if (!queryKeys.has(key) || !fieldsByKey.get(key)?.filter) {
        add('error', 'invalid-primary-tab-clear-filter', `scopes.primaryTabs.clearFilterKeys[${index}]`, `清除字段 “${key}”必须是已配置的筛选字段。`);
      }
    }
    if (!isListSortValid(schema, schema.table.defaultSort ?? [], allFields)) {
      add('error', 'invalid-default-sort', 'table.defaultSort', '默认排序必须只引用存在且支持排序的表格字段，并提供有效的方向和优先级。');
    }
    const diagnosticSort = requestMode
      ? initializationRef.current ? query.applied.sort : initialQuerySort
      : controlledQuerySort ?? query.applied.sort;
    if (diagnosticSort && !isListSortValid(schema, diagnosticSort, allFields)) {
      const isInitialSort = requestMode && !initializationRef.current;
      add('error', isInitialSort ? 'invalid-initial-query-sort' : 'invalid-controlled-query-sort', isInitialSort ? 'initialQuery.sort' : 'queryController.value.applied.sort', '当前排序包含不存在、不支持排序或方向无效的字段。');
    }
    for (const key of dependencyCycleKeys) {
      add('error', 'filter-dependency-cycle', `fields.${key}.filter.dependencies`, '筛选字段依赖形成了循环，无法安全清除下游值。');
    }
    const validateScopeOptions = (scope: { key: string; items: readonly { value: unknown }[]; defaultValue?: unknown }, path: string) => {
      if (!scope.key.trim()) add('error', 'invalid-scope-key', `${path}.key`, '范围 key 不能为空或只包含空白字符。');
      if (!scope.items.length) add('error', 'empty-scope-options', `${path}.items`, '范围至少需要一个选项。');
      const seenValues: unknown[] = [];
      for (const [index, item] of scope.items.entries()) {
        if (seenValues.some((value) => Object.is(value, item.value))) add('error', 'duplicate-scope-option', `${path}.items[${index}].value`, '范围选项值不能重复。');
        else seenValues.push(item.value);
      }
      if (scope.defaultValue !== undefined && !scope.items.some((item) => Object.is(item.value, scope.defaultValue))) {
        add('error', 'invalid-scope-default', `${path}.defaultValue`, '范围默认值必须对应一个已配置选项。');
      }
    };
    if (schema.scopes?.primaryTabs) validateScopeOptions(schema.scopes.primaryTabs, 'scopes.primaryTabs');
    if (schema.scopes?.statusFilters) validateScopeOptions(schema.scopes.statusFilters, 'scopes.statusFilters');
    if (schema.scopes?.facet) {
      const facetItems = flattenFacet(schema.scopes.facet.items);
      const seenFacetKeys = new Set<string>();
      const seenFacetValues: unknown[] = [];
      for (const [index, item] of facetItems.entries()) {
        if (seenFacetKeys.has(item.key)) add('error', 'duplicate-facet-key', `scopes.facet.items[${index}].key`, `Facet key “${item.key}”重复。`);
        seenFacetKeys.add(item.key);
        if (seenFacetValues.some((value) => Object.is(value, item.value))) add('error', 'duplicate-facet-value', `scopes.facet.items[${index}].value`, 'Facet 选项值不能重复。');
        else seenFacetValues.push(item.value);
      }
      const facetDefault = schema.scopes.facet.defaultValue;
      const validFacetDefault = schema.scopes.facet.selection === 'multiple'
        ? (Array.isArray(facetDefault) ? facetDefault : []).every((value: unknown) => facetItems.some((item) => Object.is(item.value, value)))
        : facetDefault === undefined || facetItems.some((item) => Object.is(item.value, facetDefault));
      if (!validFacetDefault) add('error', 'invalid-scope-default', 'scopes.facet.defaultValue', 'Facet 默认值必须对应已配置选项。');
    }
    const isPositiveInteger = (value: number) => Number.isInteger(value) && value > 0;
    if (schema.pagination?.defaultPageSize !== undefined && !isPositiveInteger(schema.pagination.defaultPageSize)) {
      add('error', 'invalid-default-page-size', 'pagination.defaultPageSize', '默认每页条数必须是正整数。');
    }
    if (preferencePageSize !== undefined && !isPositiveInteger(preferencePageSize)) {
      add('error', 'invalid-preference-page-size', 'preferences.value.pageSize', '列表偏好的每页条数必须是正整数。');
    }
    if (schema.pagination?.pageSizeOptions) {
      const options = schema.pagination.pageSizeOptions;
      if (!options.length || options.some((value) => !isPositiveInteger(value))) {
        add('error', 'invalid-page-size-options', 'pagination.pageSizeOptions', '每页条数选项必须是非空的正整数列表。');
      }
      if (new Set(options).size !== options.length) {
        add('error', 'duplicate-page-size-option', 'pagination.pageSizeOptions', '每页条数选项不能重复。');
      }
      if (schema.pagination.defaultPageSize !== undefined && !options.includes(schema.pagination.defaultPageSize)) {
        add('error', 'default-page-size-not-listed', 'pagination.defaultPageSize', '默认每页条数必须包含在 pageSizeOptions 中。');
      }
    }
    if (schema.query?.columns) {
      if (!isPositiveInteger(schema.query.columns.default)) add('error', 'invalid-filter-column-count', 'query.columns.default', '筛选表单默认列数必须是正整数。');
      for (const [breakpoint, count] of Object.entries(schema.query.columns.breakpoints ?? {})) {
        if (!isPositiveInteger(count)) add('error', 'invalid-filter-column-breakpoint', `query.columns.breakpoints.${breakpoint}`, '筛选表单断点列数必须是正整数。');
      }
    }
    if (schema.query?.drawerWidth !== undefined && !isPositiveInteger(schema.query.drawerWidth)) {
      add('error', 'invalid-filter-drawer-width', 'query.drawerWidth', '筛选抽屉宽度必须是正整数。');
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
    if (schema.toolbar?.export && !hasExportHandler) add('error', 'missing-export-handler', 'toolbar.export', '配置 export 时必须提供 onExport。');
    if (schema.rowActions && !hasRowActionHandler) add('error', 'missing-row-action-handler', 'rowActions', '配置 rowActions 时必须提供 onRowAction。');
    if (schema.table.rowClickActionKey && !hasRowActionHandler) add('error', 'missing-row-click-handler', 'table.rowClickActionKey', '配置行点击动作时必须提供 onRowAction。');
    const rowClickAvailability = schema.table.rowClickActionKey ? actionAvailability?.[schema.table.rowClickActionKey] : undefined;
    if (schema.table.rowClickActionKey && rowClickAvailability?.visible == null && !rowClickAvailability?.visibleWhen) add('warning', 'hidden-row-click-action', 'table.rowClickActionKey', '行点击动作没有明确提供可见条件，将不会启用点击或键盘触发。');
    if (schema.states?.staleResult?.refreshActionKey && !hasActionHandler) add('error', 'missing-stale-refresh-handler', 'states.staleResult.refreshActionKey', '配置 refreshActionKey 时必须提供 onAction。');
    if (schema.toolbar && (schema.toolbar.primary || schema.toolbar.secondary?.length || schema.toolbar.overflow?.length) && !hasToolbarActionHandler) add('error', 'missing-toolbar-action-handler', 'toolbar', '配置工具栏业务动作时必须提供 onToolbarAction。');
    if (schema.toolbar?.controls?.includes('refresh') && !canRefresh) add('error', 'missing-refresh-handler', 'toolbar.controls', 'dataSource 模式的刷新按钮必须提供 onRetry 或 onQueryChange。');
    if (schema.toolbar?.primary && actionAvailability?.[schema.toolbar.primary.actionKey]?.visible == null) add('warning', 'hidden-primary-action', 'toolbar.primary', '主操作没有明确提供 visible: true，将不会显示。');
    if (schema.selection?.type === 'radio' && schema.selection.batchActions?.length) add('error', 'radio-batch-selection', 'selection.batchActions', '单选模式不能配置批量操作。');
    if (schema.selection && !selectionController) add('warning', 'missing-selection-controller', 'selection', '配置 selection 但没有 selectionController，选择控件将不启用。');
    for (const [index, action] of (schema.selection?.batchActions ?? []).entries()) {
      if (!hasBatchActionHandler) {
        add('error', 'missing-batch-action-handler', `selection.batchActions[${index}]`, `动作 “${action.actionKey}”要求提供 onBatchAction。`);
      }
      if (action.preparation === 'required' && !hasBatchPreparationHandler) {
        add('error', 'missing-batch-preparation', `selection.batchActions[${index}]`, `动作 “${action.actionKey}”要求预检，但没有 onPrepareBatchAction。`);
      }
    }
    for (const [kind, state] of Object.entries(schema.states?.empty ?? {})) {
      if (state?.actionKey && !hasActionHandler) add('error', 'missing-empty-action-handler', `states.empty.${kind}.actionKey`, '空状态配置 actionKey 时必须提供 onAction。');
      if (state?.actionKey && !state.actionLabel?.trim()) add('error', 'missing-empty-action-label', `states.empty.${kind}.actionLabel`, '空状态配置 actionKey 时必须提供业务化 actionLabel。');
      if (state?.kind === 'custom' && !state.rendererKey?.trim()) add('error', 'missing-custom-empty-renderer-key', `states.empty.${kind}.rendererKey`, 'custom 空状态必须配置 rendererKey。');
      if (state?.rendererKey && !renderers?.emptyStates?.[state.rendererKey]) add('error', 'missing-empty-state-renderer', `states.empty.${kind}.rendererKey`, `空状态 renderer “${state.rendererKey}”没有注册。`);
    }
    if (schema.states?.requestError?.retryActionKey && !hasActionHandler) add('error', 'missing-retry-action-handler', 'states.requestError.retryActionKey', '配置 retryActionKey 时必须提供 onAction。');
    if (schema.views?.enabled && !hasViewController) add('warning', 'missing-view-controller', 'views', '启用了保存视图但没有 viewController，视图栏将不会显示。');
    for (const [index, view] of (viewRecords ?? []).entries()) {
      if (!isViewSnapshotCompatible(schema, view.snapshot)) add('warning', 'incompatible-view-snapshot', `viewController.items[${index}].snapshot`, `视图“${view.name}”使用了不同的 schemaVersion 或动态字段版本，不能应用。`);
    }
    const needsControlledQuery = Boolean(
      schema.query?.fields.length || schema.query?.keyword || schema.table.defaultSort?.length ||
      paginationEnabled || schema.scopes || allFields.some((field) => field.table?.sortable === 'remote'),
    );
    if (!requestMode && needsControlledQuery && !hasQueryController) add('error', 'missing-query-controller', 'queryController', 'dataSource 模式配置了筛选、排序、范围或分页时必须提供 queryController。');
    if (schema.pagination?.mode === 'cursor' && !requestMode) add('error', 'cursor-requires-request', 'pagination.mode', 'cursor 分页需要 request 模式。');
    if (schema.pagination?.mode === 'none' && schema.views?.snapshot.includes('pageSize')) add('warning', 'unused-view-page-size', 'views.snapshot', '无分页列表不能应用或保存 pageSize 视图状态，请移除该快照项。');
    if (schema.query && schema.query.fields.length === 0 && !schema.query.keyword) add('warning', 'unused-query', 'query', 'query 没有可渲染字段。');
    for (const field of allFields) {
      if (field.filter?.optionSourceKey?.trim() && !optionSources?.[field.filter.optionSourceKey]) {
        add('error', 'missing-option-source', `fields.${field.key}.filter.optionSourceKey`, `筛选字段 “${field.key}”没有注册候选数据源 “${field.filter.optionSourceKey}”。`);
      }
      if (field.table?.rendererKey && !renderers?.cells?.[field.table.rendererKey]) {
        add('error', 'missing-cell-renderer-registration', `fields.${field.key}.table.rendererKey`, `单元格 renderer “${field.table.rendererKey}”没有注册。`);
      }
      if (field.filter?.control === 'custom' && field.filter.rendererKey && !renderers?.filters?.[field.filter.rendererKey]) {
        add('error', 'missing-filter-renderer-registration', `fields.${field.key}.filter.rendererKey`, `筛选 renderer “${field.filter.rendererKey}”没有注册。`);
      }
    }
    if (schema.table.summary?.rendererKey && !renderers?.summaries?.[schema.table.summary.rendererKey]) {
      add('error', 'missing-summary-renderer', 'table.summary.rendererKey', `汇总 renderer “${schema.table.summary.rendererKey}”没有注册。`);
    }
    if (schema.table.summary?.rendererKey !== undefined && !schema.table.summary.rendererKey.trim()) {
      add('error', 'invalid-summary-renderer-key', 'table.summary.rendererKey', '汇总 renderer key 不能为空或只包含空白字符。');
    }
    if (schema.table.summary && !schema.table.summary.currentPage?.fields.length && !schema.table.summary.result?.fields.length && !schema.table.summary.rendererKey) {
      add('warning', 'empty-summary-schema', 'table.summary', '汇总配置为空；请至少配置当前页字段、结果字段或汇总 renderer。');
    }
    if (schema.table.expandable?.rendererKey && !renderers?.expandedRows?.[schema.table.expandable.rendererKey]) {
      add('error', 'missing-expanded-row-renderer', 'table.expandable.rendererKey', `展开行 renderer “${schema.table.expandable.rendererKey}”没有注册。`);
    }
    if (schema.table.expandable && !schema.table.expandable.rendererKey?.trim() && !schema.table.expandable.childrenField) {
      add('error', 'missing-expandable-content', 'table.expandable', '展开行必须配置 rendererKey 或 childrenField。');
    }
    if (schema.table.expandable?.rendererKey?.trim() && schema.table.expandable.childrenField) {
      add('warning', 'ambiguous-expandable-content', 'table.expandable', 'rendererKey 与 childrenField 同时配置时只使用 rendererKey，请移除未使用的 childrenField。');
    }
    const hasFixedColumns = allFields.some((field) => field.table?.fixed) || Boolean(schema.rowActions);
    const hasTreeRows = Boolean(schema.table.childrenColumnName || schema.table.defaultExpandAllRows);
    if (schema.table.virtual && (hasFixedColumns || schema.table.expandable || hasTreeRows || schema.table.columnGroups?.length)) {
      add('warning', 'unverified-virtual-table-combination', 'table.virtual', '虚拟列表与固定列、树形行、展开行或分组表头的组合尚未完成交叉验收。');
    }
    if (hasTreeRows && schema.table.expandable) {
      add('warning', 'unverified-tree-expand-combination', 'table.expandable', '树形行与展开行同时启用的组合尚未完成交叉验收。');
    }
    if (requestMode && allFields.some((field) => field.table?.sortable === 'local')) {
      add('error', 'local-sort-in-request-mode', 'fields[].table.sortable', 'request 模式只支持服务端排序；请将这些字段设为 remote，或改用受控数据模式。');
    }
    return issues;
  }, [actionAvailability, allFields, canRefresh, controlledQuerySort, dependencyCycleKeys, hasActionHandler, hasBatchActionHandler, hasBatchPreparationHandler, hasExportHandler, hasQueryController, hasRowActionHandler, hasToolbarActionHandler, hasViewController, initialQuerySort, optionSources, paginationEnabled, preferencePageSize, query.applied.sort, renderers, requestMode, schema, selectionController, viewRecords]);

  const requestList = useCallback(async (
    nextQuery: ListRequestParams<FilterValues>,
    reason: RequestReason,
    options?: { deferCommit?: boolean },
  ): Promise<RequestOutcome<Row, Summary, Capabilities>> => {
    const currentProps = propsRef.current;
    if (!isRequestMode(currentProps)) return { status: 'cancelled' };
    const schemaFields = [...currentProps.schema.fields, ...(currentProps.schema.dynamicFieldSets ?? []).flatMap((set) => set.fields)];
    const configuredQueryFields = currentProps.schema.query?.fields ?? [];
    const fieldKeyCounts = new Map<string, number>();
    for (const field of schemaFields) fieldKeyCounts.set(field.key, (fieldKeyCounts.get(field.key) ?? 0) + 1);
    const invalidQueryField = configuredQueryFields.find((key) => {
      const field = schemaFields.find((item) => item.key === key);
      return !field?.filter || fieldKeyCounts.get(key) !== 1 ||
        (typeof field.filter.optionSourceKey === 'string' && !field.filter.optionSourceKey.trim());
    });
    const duplicateQueryField = configuredQueryFields.find((key, index) => configuredQueryFields.indexOf(key) !== index);
    const dynamicSetKeys = (currentProps.schema.dynamicFieldSets ?? []).map((set) => set.key);
    const currentDynamicSetKeys = new Set(dynamicSetKeys);
    const invalidDynamicQueryField = (currentProps.schema.query?.fields ?? []).find((key) => {
      if (!key.startsWith('dynamic:')) return false;
      const dynamicKey = parseDynamicFieldKey(key);
      return !dynamicKey || !currentDynamicSetKeys.has(dynamicKey.setKey) || dynamicSetKeys.filter((setKey) => setKey === dynamicKey.setKey).length > 1;
    });
    const sortIsRemote = nextQuery.applied.sort.every((item) => schemaFields.find((field) => field.key === item.fieldKey)?.table?.sortable === 'remote');
    const pageSize = nextQuery.pagination.mode === 'none' ? undefined : nextQuery.pagination.pageSize;
    const pageSizeIsValid = pageSize === undefined || (Number.isInteger(pageSize) && pageSize > 0);
    if (invalidQueryField || duplicateQueryField || invalidDynamicQueryField || !isListSortValid(currentProps.schema, nextQuery.applied.sort, schemaFields) || !sortIsRemote || !pageSizeIsValid) {
      controllerRef.current?.abort();
      requestSequenceRef.current += 1;
      const error = new Error(invalidQueryField
        ? `筛选字段配置无效：${invalidQueryField} 缺少唯一字段/filter，或远程候选数据源 key 为空。`
        : duplicateQueryField
          ? `筛选字段配置无效：${duplicateQueryField} 在 query.fields 中重复。`
        : invalidDynamicQueryField
          ? `筛选字段配置无效：动态字段 key “${invalidDynamicQueryField}”不符合约定、字段集未定义或字段集 key 重复。`
        : !pageSizeIsValid
          ? '分页配置无效：每页条数必须是正整数。'
          : '排序配置无效：排序字段必须存在且支持服务端排序。');
      setRuntime((current) => ({ ...current, loading: false, error }));
      return { status: 'failed', error };
    }
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const requestId = ++requestSequenceRef.current;
    const queryKey = stableSerialize(nextQuery);
    setRuntime((current) => ({ ...current, loading: true, error: undefined }));
    try {
      const remoteSortPriorities = resolveRemoteSortPriorities(schemaFields, nextQuery.applied.sort);
      const requestQuery: ListRequestParams<FilterValues> = {
        ...nextQuery,
        applied: {
          ...nextQuery.applied,
          sort: nextQuery.applied.sort.map((item) => {
            const field = schemaFields.find((candidate) => candidate.key === item.fieldKey);
            return {
              ...item,
              ...(item.sortKey || !field?.table?.sortKey ? {} : { sortKey: field.table.sortKey }),
              priority: remoteSortPriorities.get(item.fieldKey),
            };
          }),
        },
      };
      const result = await currentProps.request(requestQuery, {
        signal: controller.signal,
        reason,
        currentCapabilities: runtimeRef.current.capabilities,
      });
      if (controller.signal.aborted || requestId !== requestSequenceRef.current || !mountedRef.current) return { status: 'cancelled' };
      if (!result || !Array.isArray(result.data)) throw new Error('列表请求结果必须包含 data 数组。');
      if (result.success === false) throw new Error('列表请求返回失败状态。');
      if (nextQuery.pagination.mode === 'offset' && (typeof result.total !== 'number' || !Number.isInteger(result.total) || result.total < 0)) {
        throw new Error('offset 分页请求结果必须包含非负整数 total。');
      }
      if (!options?.deferCommit) {
        setRuntime({
          data: result.data ?? [],
          total: result.total ?? result.data?.length ?? 0,
          loading: false,
          summary: result.summary,
          capabilities: result.capabilities,
          nextCursor: result.nextCursor,
          previousCursor: result.previousCursor,
          emptyKind: result.emptyKind,
          loadedQueryKey: queryKey,
        });
      }
      return { status: 'success', result };
    } catch (error) {
      if (controller.signal.aborted || requestId !== requestSequenceRef.current || !mountedRef.current) return { status: 'cancelled' };
      setRuntime((current) => ({ ...current, loading: false, error }));
      propsRef.current.onRequestError?.(error, nextQuery);
      return { status: 'failed', error };
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      viewApplySequenceRef.current.invalidate();
      viewApplyControllerRef.current?.abort();
      controllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!requestMode || props.viewController?.loading || initializationRef.current || !queryFieldsConfigured || invalidInitialSort) return undefined;
    const timer = window.setTimeout(() => {
      if (initializationRef.current) return;
      initializationRef.current = true;
      // A saved-view application owns the first query when it starts before
      // this timer. Avoid a duplicate request that aborts the view request.
      if (initialViewApplyClaimedRef.current) return;
      const initial = resolveInitialQuery(propsRef.current);
      queryRef.current = initial;
      setQuery(initial);
      setKeywordDraft(initial.applied.keyword ?? '');
      restoreFilterValues(initial.applied.values);
      const view = getDefaultView(schema, props.viewController?.items, props.viewController?.activeId);
      if (view) setActiveViewId(view.id);
      pendingCapabilitySortRestoreRef.current = undefined;
      if (view && schema.views?.snapshot.includes('sort')) {
        const requestedSort = normalizeListSort(
          view.snapshot.sort ?? schema.table.defaultSort ?? [],
          schema.table.sortMode,
        );
        const sortResolution = resolveCapabilitySort(schema, requestedSort, false);
        if (sortResolution.pendingSort) {
          pendingCapabilitySortRestoreRef.current = {
            viewId: view.id,
            queryKey: stableSerialize(initial),
            requestedSort: sortResolution.pendingSort,
          };
        }
      }
      const useViewColumns = Boolean(view && schema.views?.snapshot.includes('columns'));
      setColumnStates(resolveColumnPreferences(schema, preferencesRef.current.columns, useViewColumns ? view?.snapshot.columns : undefined));
      void requestList(initial, 'initial');
      propsRef.current.onQueryChange?.(initial, 'initial');
    }, 0);
    return () => window.clearTimeout(timer);
  }, [invalidInitialSort, props.viewController?.loading, queryFieldsConfigured, requestList, requestMode, restoreFilterValues, schema]);

  useEffect(() => {
    if (requestMode || controlledQueryKey === undefined) return;
    const currentProps = propsRef.current;
    if (!('queryController' in currentProps) || !currentProps.queryController) return;
    const next = resolveInitialQuery(currentProps);
    const current = queryRef.current;
    if (stableSerialize(current.applied.values) !== stableSerialize(next.applied.values)) {
      restoreFilterValues(next.applied.values);
    }
    if (current.applied.keyword !== next.applied.keyword) setKeywordDraft(next.applied.keyword ?? '');
    if (stableSerialize(current) !== stableSerialize(next)) {
      queryRef.current = next;
      setQuery(next);
    }
  }, [controlledQueryKey, requestMode, restoreFilterValues]);

  useEffect(() => {
    setViewItems(props.viewController?.items ?? []);
  }, [props.viewController?.items]);
  useEffect(() => {
    if (!pendingBatch) return;
    const availability = resolveActionAvailability(props.actionAvailability?.[pendingBatch.action.actionKey], runtime.capabilities);
    if (!availability.visible || availability.disabled) {
      setPendingBatchError(availability?.disabledReason ?? '此操作当前不可用，请刷新列表后重试。');
    } else {
      setPendingBatchError(undefined);
    }
  }, [pendingBatch, props.actionAvailability, runtime.capabilities]);
  const handlePreferenceChange = useCallback(async (patch: Partial<ListPreferenceState>) => {
    const next = { ...preferencesRef.current, ...patch };
    preferencesRef.current = next;
    setPreferences(next);
    try {
      const preferenceController = propsRef.current.preferences;
      if (preferenceController) {
        await preferenceController.onChange(patch);
      } else {
        writePersistedListPreferences(preferencePersistenceKey, next);
      }
    } catch {
      setNotice({ type: 'error', message: '列表偏好未保存，当前页面将继续使用本次设置。' });
    }
  }, [preferencePersistenceKey]);

  const clearSelectionForScopeChange = useCallback((
    previous: ListRequestParams<FilterValues>,
    next: ListRequestParams<FilterValues>,
  ) => {
    const selection = propsRef.current.selectionController;
    const changed = stableSerialize(previous.applied.scopes) !== stableSerialize(next.applied.scopes) ||
      stableSerialize(previous.applied.fixedContext) !== stableSerialize(next.applied.fixedContext);
    if (!changed || schema.selection?.retention !== 'clear-with-notice' || !selection?.selectedRowKeys.length) return;
    try {
      selection.onInvalidated?.(selection.selectedRowKeys, 'scope-changed');
    } catch {
      // Selection invalidation reporting must not prevent the configured clear policy.
    }
    selection.onChange({ selectedRowKeys: [], selectedRows: [], selectedRowsCoverage: 'all-selected' }, 'clear');
    setNotice({ type: 'info', message: '列表范围已变化，之前的已选记录已清除。' });
  }, [schema.selection?.retention]);

  const clearSelectionForPageChange = useCallback(() => {
    const selection = propsRef.current.selectionController;
    if (schema.selection?.preserveAcrossPages !== false || !selection?.selectedRowKeys.length) return;
    selection.onChange({ selectedRowKeys: [], selectedRows: [], selectedRowsCoverage: 'all-selected' }, 'clear');
  }, [schema.selection?.preserveAcrossPages]);

  const commitQuery = useCallback(async function commitQueryImpl(
    next: ListRequestParams<FilterValues>,
    source: QuerySource,
    requestResult?: ListRequestResult<Row, Summary, Capabilities>,
    cursorTransition?: CursorPageTransition,
    viewSequence?: number,
    viewSignal?: AbortSignal,
    transitionEffects?: { clearFilterPaths?: readonly (readonly (string | number)[])[] },
  ): Promise<boolean> {
    if (source !== 'view') pendingCapabilitySortRestoreRef.current = undefined;
    const normalizedSort = normalizeListSort(next.applied.sort, schema.table.sortMode);
    if (stableSerialize(normalizedSort) !== stableSerialize(next.applied.sort)) {
      next = { ...next, applied: { ...next.applied, sort: normalizedSort } };
    }
    const pendingCursorRequest = pendingCursorPageRequestRef.current;
    if (pendingCursorRequest && (source === 'view' || stableSerialize(pendingCursorRequest.query) !== stableSerialize(next))) {
      pendingCursorPageRequestRef.current = undefined;
    }
    if (!queryFieldsConfigured || !isListSortValid(schema, next.applied.sort, allFields)) return false;
    if (requestMode && next.applied.sort.some((item) => fieldsByKey.get(item.fieldKey)?.table?.sortable !== 'remote')) return false;
    if (next.pagination.mode !== 'none' && (!Number.isInteger(next.pagination.pageSize) || next.pagination.pageSize <= 0)) return false;

    if (source === 'view') {
      if (viewSequence === undefined || !viewApplySequenceRef.current.isCurrent(viewSequence, viewSignal)) return false;
    } else {
      invalidatePendingViewApply();
    }

    const currentProps = propsRef.current;
    const cursorRequest = requestMode && next.pagination.mode === 'cursor' && source !== 'view';
    if (requestMode && !requestResult && (cursorRequest || source === 'view')) {
      const transition = cursorTransition ?? { kind: 'reset' as const };
      const pending = cursorRequest ? { query: next, source, transition } : undefined;
      if (pending) pendingCursorPageRequestRef.current = pending;
      const outcome = await requestList(next, findQueryReason(source), { deferCommit: true });
      if (outcome.status !== 'success') return false;
      if (pending && pendingCursorPageRequestRef.current !== pending) return false;
      if (source === 'view' && (viewSequence === undefined || !viewApplySequenceRef.current.isCurrent(viewSequence, viewSignal))) return false;
      return commitQueryImpl(
        next,
        source,
        outcome.result,
        cursorRequest ? transition : cursorTransition,
        viewSequence,
        viewSignal,
        transitionEffects,
      );
    }

    if (source === 'view' && (viewSequence === undefined || !viewApplySequenceRef.current.isCurrent(viewSequence, viewSignal))) return false;

    const previousQuery = queryRef.current;
    queryRef.current = next;
    setQuery(next);
    setNotice(undefined);
    if (source === 'filter' || source === 'reset' || source === 'view') {
      restoreFilterValues(next.applied.values);
    }
    for (const path of transitionEffects?.clearFilterPaths ?? []) {
      form.setFieldValue(path as any, undefined);
    }
    if (source === 'keyword' || source === 'view') {
      setKeywordDraft(next.applied.keyword ?? '');
    }
    if (!isRequestMode(currentProps) && currentProps.queryController) currentProps.queryController.onChange(next);
    currentProps.onQueryChange?.(next, source);
    if (isRequestMode(currentProps)) {
      if (requestResult) {
        setRuntime({
          data: requestResult.data ?? [],
          total: requestResult.total ?? requestResult.data?.length ?? 0,
          loading: false,
          summary: requestResult.summary,
          capabilities: requestResult.capabilities,
          nextCursor: requestResult.nextCursor,
          previousCursor: requestResult.previousCursor,
          emptyKind: requestResult.emptyKind,
          loadedQueryKey: stableSerialize(next),
        });
        if (cursorRequest && next.pagination.mode === 'cursor') {
          const transition = cursorTransition ?? { kind: 'reset' as const };
          if (transition.kind === 'next') {
            setCursorHistory((history) => [...history, transition.historyCursor]);
            setCursorPage((page) => page + 1);
          } else if (transition.kind === 'previous') {
            setCursorHistory((history) => history.slice(0, -1));
            setCursorPage((page) => Math.max(1, page - 1));
          } else {
            setCursorHistory([]);
            setCursorPage(1);
          }
          if (source === 'pagination') clearSelectionForPageChange();
          if (source === 'scope' || source === 'reset' || source === 'refresh') clearSelectionForScopeChange(previousQuery, next);
          if (transition.kind === 'reset' && transition.persistPageSize && !activeViewOwnsPageSize) {
            void handlePreferenceChange({ pageSize: next.pagination.pageSize });
          }
          if (pendingCursorPageRequestRef.current && stableSerialize(pendingCursorPageRequestRef.current.query) === stableSerialize(next)) {
            pendingCursorPageRequestRef.current = undefined;
          }
        }
        return true;
      }
      if (source === 'refresh') clearSelectionForScopeChange(previousQuery, next);
      const outcome = await requestList(next, findQueryReason(source));
      return outcome.status === 'success' && (source !== 'view' || (viewSequence !== undefined && viewApplySequenceRef.current.isCurrent(viewSequence, viewSignal)));
    }
    return true;
  }, [activeViewOwnsPageSize, allFields, clearSelectionForPageChange, clearSelectionForScopeChange, fieldsByKey, form, handlePreferenceChange, invalidatePendingViewApply, queryFieldsConfigured, requestList, requestMode, restoreFilterValues, schema]);

  useEffect(() => {
    const pending = pendingCapabilitySortRestoreRef.current;
    if (!requestMode || !pending || runtime.capabilities === undefined || !runtime.loadedQueryKey) return;
    if (pending.viewId !== activeViewId) {
      pendingCapabilitySortRestoreRef.current = undefined;
      return;
    }
    if (stableSerialize(queryRef.current) !== pending.queryKey) {
      pendingCapabilitySortRestoreRef.current = undefined;
      return;
    }

    const sort = resolveCapabilitySort(schema, pending.requestedSort, true, runtime.capabilities).sort;
    pendingCapabilitySortRestoreRef.current = undefined;
    if (stableSerialize(sort) === stableSerialize(queryRef.current.applied.sort)) return;

    const current = queryRef.current;
    const next = { ...current, applied: { ...current.applied, sort } };
    void (async () => {
      const outcome = await requestList(next, 'sort', { deferCommit: true });
      if (outcome.status !== 'success' || stableSerialize(queryRef.current) !== pending.queryKey) return;
      await commitQuery(next, 'sort', outcome.result);
    })();
  }, [activeViewId, commitQuery, requestList, requestMode, runtime.capabilities, runtime.loadedQueryKey, schema]);

  useEffect(() => {
    const nextPreferences = props.preferences?.value ?? readPersistedListPreferences(preferencePersistenceKey);
    setPreferences((current) => stableSerialize(current) === stableSerialize(nextPreferences) ? current : nextPreferences);
    const nextColumns = resolveColumnPreferences(schema, nextPreferences.columns);
    setColumnStates((current) => stableSerialize(current) === stableSerialize(nextColumns) ? current : nextColumns);
    const current = queryRef.current;
    if (
      nextPreferences?.pageSize !== undefined &&
      current.pagination.mode !== 'none' &&
      (!requestMode || initializationRef.current) &&
      !activeViewOwnsPageSize &&
      nextPreferences.pageSize !== current.pagination.pageSize
    ) {
      void commitQuery({ ...current, pagination: changePageSize(current.pagination, nextPreferences.pageSize) }, 'pagination');
    }
  }, [activeViewOwnsPageSize, commitQuery, preferencePersistenceKey, props.preferences?.value, requestMode, schema]);

  useEffect(() => {
    if (fixedContextKeyRef.current === fixedContextKey) return;
    fixedContextKeyRef.current = fixedContextKey;
    if (!requestMode || !initializationRef.current || !isRequestMode(propsRef.current)) return;
    const current = queryRef.current;
    const fixedContext = propsRef.current.fixedContext ?? {};
    if (stableSerialize(current.applied.fixedContext) === fixedContextKey) return;
    void commitQuery({
      applied: { ...current.applied, fixedContext },
      pagination: resetPagination(current.pagination),
    }, 'refresh');
  }, [commitQuery, fixedContextKey, requestMode]);

  const clearFilterChangeTimer = useCallback(() => {
    if (filterChangeTimerRef.current === undefined) return;
    window.clearTimeout(filterChangeTimerRef.current);
    filterChangeTimerRef.current = undefined;
  }, []);

  const closeFilterDrawer = useCallback(() => {
    clearFilterChangeTimer();
    restoreFilterValues(queryRef.current.applied.values);
    setFilterOpen(false);
  }, [clearFilterChangeTimer, restoreFilterValues]);

  const clearDependentFilterValues = (changedPaths: readonly ValuePath[]) => {
    const pendingPaths = [...changedPaths];
    const clearedPaths: ValuePath[] = [];
    while (pendingPaths.length) {
      const changedPath = pendingPaths.shift()!;
      for (const field of queryFields) {
        if (field.filter?.clearOnDependencyChange === false) continue;
        const fieldPath = getFilterPath(field);
        if (clearedPaths.some((path) => valuePathsOverlap(path, fieldPath))) continue;
        const dependencyChanged = (field.filter?.dependencies ?? []).some((dependency) => {
          const dependencyField = fieldsByKey.get(dependency);
          const dependencyPath = dependencyField ? getFilterPath(dependencyField) : [String(dependency)];
          return valuePathsOverlap(changedPath, dependencyPath);
        });
        if (!dependencyChanged) continue;
        form.setFieldValue(fieldPath as any, undefined);
        clearedPaths.push(fieldPath);
        pendingPaths.push(fieldPath);
      }
    }
  };

  const onFilterValuesChange = useCallback((changedValues: Partial<FilterValues>, _allValues: FilterValues) => {
    clearDependentFilterValues(collectChangedValuePaths(changedValues));
    if (schema.query?.applyMode === 'change' && queryInteractionsEnabled) {
      clearFilterChangeTimer();
      filterChangeTimerRef.current = window.setTimeout(() => {
        filterChangeTimerRef.current = undefined;
        void submitFilterValuesRef.current();
      }, 300);
    }
  }, [clearDependentFilterValues, clearFilterChangeTimer, queryInteractionsEnabled, schema.query?.applyMode]);

  const submitFilterValues = useCallback(async (values?: Partial<FilterValues>, submitSurface?: 'quick' | 'advanced', keywordValue?: string, statusScopeValue?: unknown) => {
    clearFilterChangeTimer();
    const current = queryRef.current;
    if (values) {
      const previousValues = form.getFieldsValue(true) as Partial<FilterValues>;
      form.setFieldsValue(values as FilterValues);
      const nextValues = form.getFieldsValue(true) as Partial<FilterValues>;
      const changedPaths = queryFields.flatMap((field) => {
        const path = getFilterPath(field);
        return stableSerialize(getPathValue(previousValues, path)) === stableSerialize(getPathValue(nextValues, path)) ? [] : [path];
      });
      clearDependentFilterValues(changedPaths);
    }
    let raw: Partial<FilterValues>;
    try {
      await form.validateFields();
      raw = form.getFieldsValue(true) as Partial<FilterValues>;
    } catch (error) {
      const errorFields = (error as { errorFields?: Array<{ name: (string | number)[] }> }).errorFields ?? [];
      const firstName = errorFields[0]?.name ?? [];
      const fieldKey = String(firstName[0] ?? '');
      const errorField = allFields.find((field) => field.key === fieldKey || stableSerialize(getFilterPath(field)) === stableSerialize(firstName));
      const surface = errorField?.filter?.surface ?? 'advanced';
      const mode = schema.query?.mode;
      const lightPresentation = Boolean(schema.query && schema.query.filterPresentation !== 'form');
      const inlineHybrid = mode === 'hybrid' && !hasSavedViews && queryFields.length <= 3;
      const quickCandidates = queryFields.filter((field) => ['quick', 'both'].includes(field.filter?.surface ?? 'advanced'));
      const frequencyRank = { high: 0, medium: 1, low: 2 };
      const selectedQuickKeys = lightPresentation
        ? [...visibleLightFilterKeysRef.current]
        : mode === 'inline'
        ? queryFields.map((field) => field.key)
        : inlineHybrid
          ? queryFields.map((field) => field.key)
          : mode === 'hybrid' && !hasSavedViews
            ? quickCandidates.slice().sort((left, right) => frequencyRank[left.filter?.frequency ?? 'medium'] - frequencyRank[right.filter?.frequency ?? 'medium'] || quickCandidates.indexOf(left) - quickCandidates.indexOf(right)).slice(0, 3).map((field) => field.key)
            : [];
      const isQuickField = Boolean(errorField && selectedQuickKeys.includes(errorField.key));
      const isAdvancedField = lightPresentation
        ? Boolean(errorField && !isQuickField)
        : mode === 'advanced' || hasSavedViews || (mode === 'hybrid' && !inlineHybrid && (
          surface === 'advanced' || surface === 'both' || (surface === 'quick' && !isQuickField)
        ));
      const quickIndex = errorField ? selectedQuickKeys.indexOf(errorField.key) : -1;
      const placement = isQuickField && isAdvancedField
        ? submitSurface ?? (quickIndex >= 0 ? 'quick' : 'advanced')
        : isQuickField ? 'quick' : 'advanced';
      if (placement === 'advanced' && isAdvancedField) setFilterOpen(true);
      if (errorField) {
        if (lightPresentation) {
          setPendingFilterFocus({ fieldKey: errorField.key, placement });
          if (placement === 'quick') setOpenLightFilterKey(errorField.key);
        } else {
          const id = `${queryFieldId}-${placement}-${domIdPart(errorField.key)}`;
          window.setTimeout(() => (document.getElementById(id) ?? document.getElementById(`${id}-start`))?.focus(), 0);
        }
      }
      return;
    }
    const normalized = (normalizeFilterValues(raw) ?? {}) as FilterValues;
    const currentStatusValue = statusScope
      ? current.applied.scopes[statusScope.key] ?? statusScope.defaultValue ?? statusScope.items[0]?.value
      : undefined;
    const updatesStatusScope = Boolean(statusScope && statusScopeValue !== undefined && !Object.is(currentStatusValue, statusScopeValue));
    const currentPrimaryTabValue = primaryScope
      ? current.applied.scopes[primaryScope.key] ?? primaryScope.defaultValue ?? primaryScope.items[0]?.value
      : undefined;
    const scopeTransition = updatesStatusScope && statusScope
      ? buildScopeTransition(current, statusScope.key, statusScopeValue, primaryScope, currentPrimaryTabValue, new Map())
      : undefined;
    const queryBase = scopeTransition?.query ?? current;
    const next: ListRequestParams<FilterValues> = {
      applied: {
        ...queryBase.applied,
        values: pickFilterValues(schema, normalized),
        ...(keywordValue !== undefined ? { keyword: keywordValue.trim() || undefined } : {}),
      },
      pagination: resetPagination(queryBase.pagination),
    };
    const committed = await commitQuery(next, keywordValue !== undefined ? 'keyword' : 'filter');
    if (updatesStatusScope && committed) clearSelectionForScopeChange(current, next);
    const explicitlySubmittedLightQuery = Boolean(schema.query && schema.query.filterPresentation !== 'form') && (submitSurface !== undefined || keywordValue !== undefined);
    if ((schema.query?.applyMode !== 'change' || explicitlySubmittedLightQuery) && (current.pagination.mode !== 'cursor' || committed)) setFilterOpen(false);
  }, [allFields, clearDependentFilterValues, clearFilterChangeTimer, clearSelectionForScopeChange, commitQuery, form, hasSavedViews, queryFieldId, queryFields, schema, statusScope]);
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
    void commitQuery(next, 'keyword');
  }, [commitQuery]);

  const submitLightQuery = useCallback((value: string) => {
    setKeywordDraft(value);
    void submitFilterValuesRef.current(undefined, 'quick', value);
  }, []);

  const resetQuery = useCallback(async (
    scope: 'allQuery' | 'formOnly' = schema.query?.resetScope ?? 'allQuery',
    clearAll = false,
  ) => {
    clearFilterChangeTimer();
    if (!queryInteractionsEnabled) return;
    const current = queryRef.current;
    const resetTarget = schema.query?.resetTo;
    const viewFilters = resetTarget === 'activeView' && schema.views?.snapshot.includes('filters')
      ? activeViewRecord?.snapshot.filters
      : undefined;
    const initialValues = resolveInitialFilterValues(schema, [schema.query?.initialValues, viewFilters]);
    const resetValues = clearAll
      ? queryFields.reduce<Record<string, unknown>>((values, field) => {
          if (field.filter?.clearable !== false) return values;
          const path = getFilterPath(field);
          const value = getPathValue(current.applied.values, path) ?? getPathValue(initialValues, path);
          if (value !== undefined) setPathValue(values, path, value);
          return values;
        }, {}) as Readonly<FilterValues>
      : resetTarget === 'activeView' || resetTarget === 'initialValues'
        ? initialValues
        : ({} as Readonly<FilterValues>);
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
    if (scope === 'allQuery' && current.pagination.mode !== 'cursor') setKeywordDraft('');
    const committed = await commitQuery(next, clearAll ? 'filter' : 'reset');
    if (current.pagination.mode === 'cursor') {
      if (scope === 'allQuery' && committed) setKeywordDraft('');
    } else {
      clearSelectionForScopeChange(current, next);
    }
  }, [activeViewRecord, clearFilterChangeTimer, clearSelectionForScopeChange, commitQuery, queryFields, queryInteractionsEnabled, schema]);

  const handleRefresh = useCallback(async () => {
    invalidatePendingViewApply();
    const pending = pendingCursorPageRequestRef.current;
    if (pending) {
      await commitQuery(pending.query, pending.source, undefined, pending.transition);
      return;
    }
    const current = queryRef.current;
    propsRef.current.onQueryChange?.(current, 'refresh');
    if (isRequestMode(propsRef.current)) await requestList(current, 'refresh');
    else if (!requestMode && 'onRetry' in propsRef.current) propsRef.current.onRetry?.();
  }, [commitQuery, invalidatePendingViewApply, requestList, requestMode]);

  const onScopeChange = useCallback((key: string, value: unknown) => {
    if (!queryInteractionsEnabled) return;
    const current = queryRef.current;
    const primaryTabs = schema.scopes?.primaryTabs;
    const currentPrimaryTabValue = primaryTabs
      ? current.applied.scopes[primaryTabs.key] !== undefined
        ? current.applied.scopes[primaryTabs.key]
        : primaryTabs.defaultValue !== undefined
          ? primaryTabs.defaultValue
          : primaryTabs.items[0]?.value
      : undefined;
    const clearFilterPaths = new Map<string, readonly (string | number)[]>();
    if (primaryTabs?.key === key) {
      for (const fieldKey of primaryTabs.clearFilterKeys ?? []) {
        const field = fieldsByKey.get(fieldKey);
        if (field?.filter && queryFields.some((queryField) => queryField.key === fieldKey)) {
          clearFilterPaths.set(fieldKey, getFilterPath(field));
        }
      }
    }
    const transition = buildScopeTransition(
      current,
      key,
      value,
      primaryTabs,
      currentPrimaryTabValue,
      clearFilterPaths,
    );
    if (!transition) return;
    if (primaryTabs?.key === key) {
      // Do not let a queued change-mode filter submit follow this atomic scope update.
      clearFilterChangeTimer();
    }
    const next = transition.query;
    void commitQuery(next, 'scope', undefined, undefined, undefined, undefined, {
      clearFilterPaths: transition.clearFilterPaths,
    });
    if (current.pagination.mode !== 'cursor') clearSelectionForScopeChange(current, next);
  }, [clearFilterChangeTimer, clearSelectionForScopeChange, commitQuery, fieldsByKey, queryFields, queryInteractionsEnabled, schema.scopes?.primaryTabs]);

  const currentColumnsSnapshot = useMemo<ListColumnSnapshot[]>(() => {
    const stateByKey = new Map(effectiveColumnStates.map((item) => [item.fieldKey, item]));
    return allFields.filter((field) => field.table).map((field, index) => {
      const state = stateByKey.get(field.key);
      const capabilityVisible = isCapabilityVisible(field.table?.visibleWhen, runtime.capabilities);
      return {
        fieldKey: field.key,
        title: field.title,
        dataIndex: Array.isArray(field.dataIndex) ? field.dataIndex : field.dataIndex === undefined ? undefined : String(field.dataIndex),
        visible: capabilityVisible && (state?.visible ?? field.table?.visible ?? true),
        order: state?.order ?? index,
        width: state?.width ?? field.table?.width,
        fixed: state?.fixed === false ? undefined : state?.fixed ?? field.table?.fixed,
        // Capability-hidden fields are never exportable, even in all-exportable mode.
        exportable: capabilityVisible && field.table?.exportable !== false,
      };
    }).sort((left, right) => left.order - right.order);
  }, [allFields, effectiveColumnStates, runtime.capabilities]);

  const getSelectionState = useCallback((): SelectionState<Row> => {
    const selection = propsRef.current.selectionController;
    const selectedRowKeys = selection?.selectedRowKeys ?? [];
    const selectedKeys = new Set(selectedRowKeys);
    const coverage = selection?.selectedRowsCoverage ?? 'keys-only';
    const currentPageKeys = new Set(currentPageRowsRef.current.map((row) => getRowKey(propsRef.current.schema, row)));
    const selectedRows = coverage === 'keys-only' ? undefined : selection?.selectedRows?.filter((row) => {
      const key = getRowKey(propsRef.current.schema, row);
      return selectedKeys.has(key) && (coverage !== 'current-page-only' || currentPageKeys.has(key));
    });
    return {
      selectedRowKeys,
      selectedRows,
      selectedRowsCoverage: coverage,
    };
  }, []);

  const getActionContext = useCallback((): ListActionContext<Row, FilterValues, Capabilities> => ({
    applied: queryRef.current.applied,
    pagination: queryRef.current.pagination,
    selection: propsRef.current.selectionController ? getSelectionState() : undefined,
    columns: currentColumnsSnapshot,
    capabilities: runtime.capabilities,
  }), [currentColumnsSnapshot, getSelectionState, runtime.capabilities]);

  const handleActionResult = useCallback((result: void | ListActionResult) => {
    const nextNotice = displayActionResult(result);
    setNotice(nextNotice);
    return result;
  }, []);

  const runGenericAction = useCallback(async (actionKey: ActionKey) => {
    const handler = propsRef.current.onAction;
    const availability = resolveActionAvailability(propsRef.current.actionAvailability?.[actionKey], runtime.capabilities);
    if (!handler || actionBusy || !availability.visible || availability.disabled) return;
    setActionBusy(true);
    setBusyActionKey(actionKey);
    setNotice(undefined);
    try {
      handleActionResult(await handler(actionKey, getActionContext()));
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : '操作未完成，请重试。' });
    } finally {
      setActionBusy(false);
      setBusyActionKey(undefined);
    }
  }, [actionBusy, getActionContext, handleActionResult, runtime.capabilities]);

  const runToolbarAction = useCallback(async (actionKey: ActionKey) => {
    const handler = propsRef.current.onToolbarAction;
    const availability = resolveActionAvailability(propsRef.current.actionAvailability?.[actionKey], runtime.capabilities);
    if (!handler || actionBusy || !availability.visible || availability.disabled) return;
    setActionBusy(true);
    setBusyActionKey(actionKey);
    setNotice(undefined);
    try {
      handleActionResult(await handler(actionKey, getActionContext()));
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : '操作未完成，请重试。' });
    } finally {
      setActionBusy(false);
      setBusyActionKey(undefined);
    }
  }, [actionBusy, getActionContext, handleActionResult, runtime.capabilities]);

  const runRowAction = useCallback(async (actionKey: ActionKey, row: Row, requireVisible = false) => {
    const handler = propsRef.current.onRowAction;
    const configuredAvailability = propsRef.current.actionAvailability?.[actionKey];
    const availability = resolveActionAvailability(configuredAvailability, runtime.capabilities);
    if (!handler || actionBusy || (requireVisible ? !availability.visible : configuredAvailability?.visible === false || Boolean(configuredAvailability?.visibleWhen && !availability.visible)) || availability.disabled) return;
    setActionBusy(true);
    setBusyActionKey(actionKey);
    setNotice(undefined);
    try {
      handleActionResult(await handler(actionKey, row, getActionContext()));
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : '操作未完成，请重试。' });
    } finally {
      setActionBusy(false);
      setBusyActionKey(undefined);
    }
  }, [actionBusy, getActionContext, handleActionResult, runtime.capabilities]);

  const exportColumns = useCallback((scope: 'visible' | 'all-exportable') =>
    currentColumnsSnapshot.filter((column) => column.exportable && (scope === 'all-exportable' || column.visible)),
  [currentColumnsSnapshot]);

  const runExport = useCallback(async () => {
    const exportSchema = schema.toolbar?.export;
    const handler = propsRef.current.onExport;
    const availability = resolveActionAvailability(exportSchema ? propsRef.current.actionAvailability?.[exportSchema.actionKey] : undefined, runtime.capabilities);
    if (!exportSchema || !handler || actionBusy || !availability.visible || availability.disabled) return;
    const selection = getSelectionState();
    if (exportSchema.scope === 'selected-rows' && selection.selectedRowKeys.length === 0) return;
    const context: ExportActionContext<Row, FilterValues, Capabilities> = exportSchema.scope === 'selected-rows'
      ? { scope: 'selected-rows', applied: queryRef.current.applied, columns: exportColumns(exportSchema.columns ?? 'visible'), selection, capabilities: runtime.capabilities }
      : { scope: 'current-query', applied: queryRef.current.applied, columns: exportColumns(exportSchema.columns ?? 'visible'), capabilities: runtime.capabilities };
    setActionBusy(true);
    setBusyActionKey(exportSchema.actionKey);
    setNotice(undefined);
    try {
      handleActionResult(await handler(context));
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : '导出未完成，请重试。' });
    } finally {
      setActionBusy(false);
      setBusyActionKey(undefined);
    }
  }, [actionBusy, exportColumns, getSelectionState, handleActionResult, runtime.capabilities, schema.toolbar?.export]);

  const executeBatchAction = useCallback(async (
    action: BatchActionSchema<ActionKey>,
    context: BatchActionContext<Row, FilterValues, Capabilities>,
  ) => {
    const { selection, preparation } = context;
    const currentProps = propsRef.current;
    const handler = currentProps.onBatchAction;
    const availability = resolveActionAvailability(currentProps.actionAvailability?.[action.actionKey], runtime.capabilities);
    if (!handler || actionBusy || !availability.visible || availability.disabled) {
      const message = availability?.disabledReason ?? '此操作当前不可用，请刷新列表后重试。';
      if (pendingBatch?.action.actionKey === action.actionKey) setPendingBatchError(message);
      else setNotice({ type: 'warning', message });
      return;
    }
    setActionBusy(true);
    setBusyActionKey(action.actionKey);
    setPendingBatch(undefined);
    setPendingBatchError(undefined);
    setNotice(undefined);
    if (context.attempt === 'initial') setLastBatchResult(undefined);
    try {
      const result = await handler(action.actionKey, context);
      const nextNotice = displayActionResult(result);
      setNotice(nextNotice);
      setLastBatchResult(resolveBatchResultState(
        lastBatchResult,
        context.attempt,
        result,
        result?.status === 'partial' ? { action, items: result.items, preparation } : undefined,
      ));
      if (result?.status === 'partial') {
        const succeededKeys = new Set(result.items.filter((item) => item.outcome === 'succeeded').map((item) => item.rowKey));
        const nextSelection = reconcileBatchSelection(
          getSelectionState(),
          selection,
          [...succeededKeys],
          false,
          (row) => getRowKey(schema, row),
        );
        if (nextSelection) propsRef.current.selectionController?.onChange(
          nextSelection,
          nextSelection.selectedRowKeys.length ? 'page' : 'clear',
        );
      }
      else if (result?.status === 'completed') {
        const nextSelection = reconcileBatchSelection(
          getSelectionState(),
          selection,
          [],
          true,
          (row) => getRowKey(schema, row),
        );
        if (nextSelection) propsRef.current.selectionController?.onChange(
          nextSelection,
          nextSelection.selectedRowKeys.length ? 'page' : 'clear',
        );
      }
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : '批量操作未完成，请重试。' });
    } finally {
      setActionBusy(false);
      setBusyActionKey(undefined);
    }
  }, [actionBusy, getSelectionState, lastBatchResult, pendingBatch, runtime.capabilities, schema]);

  const prepareOrExecuteBatchAction = useCallback(async (
    action: BatchActionSchema<ActionKey>,
    context: BatchActionContext<Row, FilterValues, Capabilities>,
  ) => {
    if (actionBusy || batchPreparationLoading || pendingBatch) return;
    const availability = resolveActionAvailability(propsRef.current.actionAvailability?.[action.actionKey], runtime.capabilities);
    if (!availability.visible || availability.disabled) return;
    setPendingBatchError(undefined);
    if (context.attempt === 'initial') setLastBatchResult(undefined);
    if (action.preparation !== 'required') {
      await executeBatchAction(action, context);
      return;
    }
    const prepare = propsRef.current.onPrepareBatchAction;
    if (!prepare) return;
    setBatchPreparationLoading(true);
    setNotice(undefined);
    try {
      // The preview is valid only for the context supplied to this preflight, including its key subset.
      const preparation = await prepare(action.actionKey, context);
      setPendingBatch({ action, preparation, selection: context.selection, context: { ...context, preparation } });
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : '操作预检失败，请重试。' });
    } finally {
      setBatchPreparationLoading(false);
    }
  }, [actionBusy, batchPreparationLoading, executeBatchAction, pendingBatch, runtime.capabilities]);

  const beginBatchAction = useCallback(async (action: BatchActionSchema<ActionKey>) => {
    const selection = getSelectionState();
    if (!selection.selectedRowKeys.length) return;
    await prepareOrExecuteBatchAction(action, { ...getActionContext(), selection, attempt: 'initial' });
  }, [getActionContext, getSelectionState, prepareOrExecuteBatchAction]);

  const retryFailedBatchAction = useCallback(() => {
    if (!lastBatchResult) return;
    const succeededKeys = new Set(lastBatchResult.items.filter((item) => item.outcome === 'succeeded').map((item) => item.rowKey));
    const keys = [...new Set(lastBatchResult.items
      .filter((item) => item.outcome === 'failed' && item.retryable && !succeededKeys.has(item.rowKey))
      .map((item) => item.rowKey))];
    if (!keys.length) return;
    const current = getSelectionState();
    const rowsByKey = new Map((current.selectedRows ?? []).map((row) => [getRowKey(schema, row), row]));
    const retrySelection: SelectionState<Row> = {
      selectedRowKeys: keys,
      selectedRows: keys.flatMap((key) => rowsByKey.has(key) ? [rowsByKey.get(key)!] : []),
      selectedRowsCoverage: 'keys-only',
    };
    void prepareOrExecuteBatchAction(lastBatchResult.action, {
      ...getActionContext(),
      selection: retrySelection,
      attempt: 'retry-failures',
    });
  }, [getActionContext, getSelectionState, lastBatchResult, prepareOrExecuteBatchAction, schema]);

  const projectViewSnapshot = useCallback(
    (snapshot: SavedViewSnapshot<FilterValues>) =>
      projectCapabilitySnapshot(schema, snapshot, runtime.capabilities),
    [runtime.capabilities, schema],
  );

  const makeViewSnapshot = useCallback((): SavedViewSnapshot<FilterValues> => {
    const include = (key: 'scope' | 'filters' | 'keyword' | 'sort' | 'columns' | 'density' | 'pageSize') => schema.views?.snapshot.includes(key) ?? false;
    const snapshot: SavedViewSnapshot<FilterValues> = { schemaVersion: schema.schemaVersion };
    if (schema.dynamicFieldSets?.length) snapshot.dynamicFieldVersions = Object.fromEntries(schema.dynamicFieldSets.map((set) => [set.key, set.schemaVersion]));
    if (include('scope')) snapshot.scopes = pickViewScopeValues(schema, queryRef.current.applied.scopes);
    if (include('filters')) snapshot.filters = pickFilterValues(schema, queryRef.current.applied.values);
    if (include('keyword') && queryRef.current.applied.keyword) snapshot.keyword = queryRef.current.applied.keyword;
    if (include('sort')) snapshot.sort = queryRef.current.applied.sort;
    if (include('columns')) snapshot.columns = effectiveColumnStates;
    if (include('density')) snapshot.density = effectiveDensity;
    if (include('pageSize') && queryRef.current.pagination.mode !== 'none') snapshot.pageSize = queryRef.current.pagination.pageSize;
    return projectViewSnapshot(snapshot);
  }, [effectiveColumnStates, effectiveDensity, projectViewSnapshot, schema]);

  const currentViewSnapshot = makeViewSnapshot();
  const activeViewDirty = Boolean(activeViewRecord && (() => {
    const saved = projectViewSnapshot(activeViewRecord.snapshot);
    const includes = (key: 'scope' | 'filters' | 'keyword' | 'sort' | 'columns' | 'density' | 'pageSize') =>
      schema.views?.snapshot.includes(key) ?? false;
    if (includes('filters') && stableSerialize(currentViewSnapshot.filters) !== stableSerialize(resolveInitialFilterValues(schema, [schema.query?.initialValues, saved.filters]))) return true;
    if (includes('keyword') && (currentViewSnapshot.keyword ?? '') !== (saved.keyword ?? '')) return true;
    if (includes('scope')) {
      const savedScopes = pickViewScopeValues(schema, saved.scopes);
      if (Object.entries(savedScopes).some(([key, value]) =>
        stableSerialize(currentViewSnapshot.scopes?.[key]) !== stableSerialize(value),
      )) return true;
    }
    if (includes('sort') && stableSerialize(currentViewSnapshot.sort) !== stableSerialize(
      normalizeListSort(saved.sort ?? schema.table.defaultSort ?? [], schema.table.sortMode),
    )) return true;
    if (includes('columns')) {
      const resolvedSavedColumns = resolveColumnPreferences(
        schema,
        preferences.columns,
        saved.columns,
      );
      if (!capabilityProjectedColumnsEqual(
        schema,
        currentViewSnapshot.columns ?? [],
        resolvedSavedColumns,
        runtime.capabilities,
      )) return true;
    }
    if (includes('density') && currentViewSnapshot.density !== (saved.density ?? preferences.density ?? schema.table.density ?? 'middle')) return true;
    if (includes('pageSize') && queryRef.current.pagination.mode !== 'none' &&
      currentViewSnapshot.pageSize !== (saved.pageSize ?? preferences.pageSize ?? schema.pagination?.defaultPageSize ?? DEFAULT_PAGE_SIZE)) return true;
    return false;
  })());

  const handleViewChange = useCallback(async (
    viewId: string,
    options?: { notifyHost?: boolean },
  ) => {
    const view = viewItems.find((item) => item.id === viewId);
    const controller = propsRef.current.viewController;
    if (!view || !controller) return false;
    pendingCapabilitySortRestoreRef.current = undefined;
    const notifyHost = options?.notifyHost ?? true;
    setViewError(undefined);
    if (!isViewSnapshotCompatible(schema, view.snapshot)) {
      setViewError('此视图使用了不同版本的列表配置，请刷新视图或重新保存。');
      return false;
    }
    if (!initializationRef.current) initialViewApplyClaimedRef.current = true;
    viewApplyControllerRef.current?.abort();
    const applyController = new AbortController();
    const applySequence = viewApplySequenceRef.current.begin();
    viewApplyControllerRef.current = applyController;
    pendingViewApplyRef.current = {
      id: viewId,
      sequence: applySequence,
      origin: notifyHost ? 'internal' : 'controlled',
    };
    let requestWasStaged = false;
    try {
      const snapshot = view.snapshot;
      const include = (key: string) => schema.views?.snapshot.includes(key as never) ?? false;
      const current = queryRef.current;
      const requestedSort = normalizeListSort(
        snapshot.sort ?? schema.table.defaultSort ?? [],
        schema.table.sortMode,
      );
      const sortResolution = include('sort')
        ? requestMode || runtime.capabilities !== undefined
          ? resolveCapabilitySort(
              schema,
              requestedSort,
              runtime.capabilities !== undefined,
              runtime.capabilities,
            )
          : { sort: requestedSort }
        : undefined;
      const fallbackPageSize = preferences.pageSize ?? schema.pagination?.defaultPageSize ?? DEFAULT_PAGE_SIZE;
      const pageSize = include('pageSize') ? snapshot.pageSize ?? fallbackPageSize : current.pagination.mode === 'none' ? undefined : current.pagination.pageSize;
      const next: ListRequestParams<FilterValues> = {
        applied: {
          ...current.applied,
          values: include('filters')
            ? resolveInitialFilterValues(schema, [schema.query?.initialValues, snapshot.filters])
            : current.applied.values,
          keyword: include('keyword') ? snapshot.keyword : current.applied.keyword,
          scopes: include('scope') ? mergeViewScopeValues(schema, current.applied.scopes, snapshot.scopes) : current.applied.scopes,
          sort: sortResolution?.sort ?? current.applied.sort,
        },
        pagination: current.pagination.mode === 'none'
          ? current.pagination
          : changePageSize(
              resetPagination(current.pagination),
              pageSize ?? current.pagination.pageSize,
            ),
      };

      if (
        requestMode &&
        runtime.capabilities === undefined &&
        sortResolution?.pendingSort
      ) {
        pendingCapabilitySortRestoreRef.current = {
          viewId,
          queryKey: stableSerialize(next),
          requestedSort: sortResolution.pendingSort,
        };
      }

      const requestOutcome = requestMode
        ? await requestList(next, 'view', { deferCommit: true })
        : undefined;
      const isCurrentApply = () =>
        viewApplySequenceRef.current.isCurrent(applySequence, applyController.signal);
      if (!isCurrentApply()) return false;
      if (requestOutcome?.status === 'failed') {
        setViewError(`视图应用失败：${getRequestErrorMessage(requestOutcome.error)}`);
        return false;
      }
      // Cancellation means a newer list request or view now owns the result.
      // It is an expected concurrency outcome, not a user-facing view failure.
      if (requestOutcome?.status === 'cancelled') {
        return false;
      }
      requestWasStaged = requestOutcome?.status === 'success';
      if (notifyHost) {
        await controller.onApply(viewId, { signal: applyController.signal });
      }
      if (!isCurrentApply()) {
        return false;
      }
      const committed = await commitQuery(
        next,
        'view',
        requestOutcome?.status === 'success' ? requestOutcome.result : undefined,
        undefined,
        applySequence,
        applyController.signal,
      );
      if (!committed) {
        if (isCurrentApply()) {
          setViewError('视图应用失败，当前视图保持不变。');
          setRuntime((currentRuntime) => ({ ...currentRuntime, loading: false }));
        }
        return false;
      }

      setActiveViewId(viewId);
      if (notifyHost) lastControllerActiveIdRef.current = viewId;
      setViewColumnOverride(undefined);
      setDensityOverride(undefined);
      setCursorPage(1);
      setCursorHistory([]);
      if (include('columns')) {
        setColumnStates(resolveColumnPreferences(schema, preferences.columns, snapshot.columns));
        setViewColumnOverride(snapshot.columns);
      } else {
        setColumnStates(resolveColumnPreferences(schema, preferences.columns));
      }
      if (include('density')) setDensityOverride(snapshot.density);
      clearSelectionForScopeChange(current, next);
      return true;
    } catch (error) {
      const stillCurrent = viewApplySequenceRef.current.isCurrent(applySequence, applyController.signal);
      if (stillCurrent) {
        if (requestWasStaged) setRuntime((currentRuntime) => ({ ...currentRuntime, loading: false }));
        setViewError(error instanceof Error ? error.message : '视图应用失败，当前状态已保留。');
      }
      return false;
    } finally {
      if (pendingViewApplyRef.current?.sequence === applySequence) pendingViewApplyRef.current = undefined;
      if (viewApplyControllerRef.current === applyController) viewApplyControllerRef.current = undefined;
    }
  }, [clearSelectionForScopeChange, commitQuery, preferences.columns, preferences.pageSize, requestList, requestMode, runtime.capabilities, schema, viewItems]);

  useEffect(() => {
    if (props.viewController?.loading) return;
    const requestedId = props.viewController?.activeId;
    const previousId = lastControllerActiveIdRef.current;
    const changed = !Object.is(previousId, requestedId);
    const retryUnresolved = requestedId !== undefined && unresolvedControllerActiveIdRef.current === requestedId;
    const initializeDefault = requestedId === undefined && !hasClearedControllerActiveIdRef.current && !activeViewId;
    if (!changed && !retryUnresolved && !initializeDefault) {
      if (requestedId !== undefined && !viewItems.some((item) => item.id === requestedId)) {
        unresolvedControllerActiveIdRef.current = requestedId;
        setViewError('宿主指定的视图不存在，请刷新视图列表后重试。');
      }
      return;
    }
    lastControllerActiveIdRef.current = requestedId;
    if (requestedId === undefined) {
      if (previousId !== undefined) hasClearedControllerActiveIdRef.current = true;
      unresolvedControllerActiveIdRef.current = undefined;
      if (!hasClearedControllerActiveIdRef.current && !activeViewId) {
        const defaultView = getDefaultView(schema, viewItems, undefined);
        if (defaultView) {
          void handleViewChange(defaultView.id, { notifyHost: false });
          return;
        }
      }
      if (previousId !== undefined) setActiveViewId(undefined);
      return;
    }
    const pendingApply = pendingViewApplyRef.current;
    if (pendingApply?.origin === 'internal' && pendingApply.id === requestedId) {
      if (!viewApplySequenceRef.current.isCurrent(pendingApply.sequence)) {
        setActiveViewId(requestedId);
        setViewError('视图应用已被更新的查询取代，当前查询结果已保留。');
      }
      return;
    }
    const view = viewItems.find((item) => item.id === requestedId);
    if (!view) {
      unresolvedControllerActiveIdRef.current = requestedId;
      setViewError('宿主指定的视图不存在，请刷新视图列表后重试。');
      return;
    }
    if (!isViewSnapshotCompatible(schema, view.snapshot)) {
      unresolvedControllerActiveIdRef.current = requestedId;
      setViewError('宿主指定的视图使用了不同版本的列表配置，请刷新视图或重新保存。');
      return;
    }
    unresolvedControllerActiveIdRef.current = undefined;
    void handleViewChange(requestedId, { notifyHost: false });
  }, [activeViewId, handleViewChange, props.viewController?.activeId, props.viewController?.loading, schema, viewItems]);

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
        if (operation === 'save-as') {
          setActiveViewId(result.record.id);
          lastControllerActiveIdRef.current = result.record.id;
        }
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

  const fieldsForColumnSettings = useMemo(() => allFields.filter((field) =>
    field.table && field.table.settingsVisible !== false && !isActionField(field) &&
      isCapabilityVisible(field.table.visibleWhen, runtime.capabilities),
  ).map((field) => {
    const current = effectiveColumnStates.find((item) => item.fieldKey === field.key);
    const locked = schema.table.columnState?.lockedKeys?.includes(field.key) ?? false;
    return {
      key: field.key,
      title: field.title,
      visible: locked || (current?.visible ?? field.table?.visible ?? true),
      locked,
      order: current?.order ?? 0,
      width: current?.width,
      fixed: current?.fixed,
      minWidth: field.table?.minWidth,
      maxWidth: field.table?.maxWidth,
    };
  }), [allFields, effectiveColumnStates, runtime.capabilities, schema.table.columnState?.lockedKeys]);

  const resetColumnPreferences = useCallback(async () => {
    const preferenceController = propsRef.current.preferences;
    const reset = preferenceController?.onReset;
    if (reset) {
      try {
        await reset(['columns', 'density']);
      } catch (error) {
        setNotice({ type: 'error', message: getRequestErrorMessage(error) || '恢复列与密度默认值失败，请重试。' });
        return;
      }
    }
    if (activeViewOwnsColumns) setViewColumnOverride(undefined);
    if (activeViewOwnsDensity) setDensityOverride(undefined);
    if (reset || !preferenceController) {
      setColumnStates(resolveColumnPreferences(schema));
      const nextPreferences = { ...preferencesRef.current };
      delete nextPreferences.columns;
      delete nextPreferences.density;
      preferencesRef.current = nextPreferences;
      setPreferences(nextPreferences);
      if (!preferenceController) {
        writePersistedListPreferences(preferencePersistenceKey, nextPreferences);
      }
    }
    if (columnWidthPersistenceKey) {
      safeLocalStorageRemoveItem(columnWidthPersistenceKey);
      persistedColumnWidthsRef.current = {};
      setPersistedColumnWidths({});
    }
    setNotice(undefined);
  }, [activeViewOwnsColumns, activeViewOwnsDensity, columnWidthPersistenceKey, preferencePersistenceKey, schema]);

  const handleColumnsChange = useCallback((next: readonly (ColumnPreference | { key: string; visible: boolean; order: number; width?: number; fixed?: 'start' | 'end' | false })[]) => {
    const normalized = resolveColumnPreferences(schema, undefined, next.map((item) => 'fieldKey' in item
      ? item
      : { fieldKey: item.key, visible: item.visible, order: item.order, width: item.width, fixed: item.fixed }));
    setColumnStates(normalized);
    if (activeViewOwnsColumns) setViewColumnOverride(normalized);
    else {
      const persistLocalWidth = propsRef.current.preferences || schema.table.columnWidthPersistenceKey !== false;
      const preferenceColumns = persistLocalWidth
        ? normalized
        : normalized.map(({ fieldKey, visible, order, fixed }) => ({ fieldKey, visible, order, fixed }));
      void handlePreferenceChange({ columns: preferenceColumns });
    }
  }, [activeViewOwnsColumns, handlePreferenceChange, schema]);

  const handleDensityChange = useCallback((density: NonNullable<ListPreferenceState['density']>) => {
    if (activeViewOwnsDensity) setDensityOverride(density);
    else void handlePreferenceChange({ density });
  }, [activeViewOwnsDensity, handlePreferenceChange]);

  const handlePageSizeChange = useCallback((pageSize: number) => {
    const current = queryRef.current;
    const next: ListRequestParams<FilterValues> = {
      ...current,
      pagination: changePageSize(current.pagination, pageSize),
    };
    if (current.pagination.mode === 'cursor') {
      void commitQuery(next, 'pagination', undefined, { kind: 'reset', persistPageSize: true });
      return;
    }
    if (!activeViewOwnsPageSize) void handlePreferenceChange({ pageSize });
    clearSelectionForPageChange();
    void commitQuery(next, 'pagination');
  }, [activeViewOwnsPageSize, clearSelectionForPageChange, commitQuery, handlePreferenceChange]);

  const fieldColumnMap = useMemo(() => new Map(effectiveColumnStates.map((item) => [item.fieldKey, item])), [effectiveColumnStates]);
  const orderedTableFields = useMemo(() => allFields.filter((field) => field.table).slice().sort((left, right) => {
    const leftIsActionColumn = isActionField(left);
    const rightIsActionColumn = isActionField(right);
    if (leftIsActionColumn !== rightIsActionColumn) return leftIsActionColumn ? 1 : -1;
    return (fieldColumnMap.get(left.key)?.order ?? 0) - (fieldColumnMap.get(right.key)?.order ?? 0);
  }), [allFields, fieldColumnMap]);
  const remoteSortPriorities = useMemo(() => resolveRemoteSortPriorities(allFields, query.applied.sort), [allFields, query.applied.sort]);

  const persistColumnWidth = useCallback((column: { key?: unknown; dataIndex?: unknown } & ColumnWidthConstraints, width: number) => {
    const key = getColumnWidthIdentity(column);
    if (!columnWidthPersistenceKey || !key) return;
    const next = { ...persistedColumnWidthsRef.current, [key]: clampColumnWidth(width, column) };
    persistedColumnWidthsRef.current = next;
    setPersistedColumnWidths(next);
    safeLocalStorageSetItem(columnWidthPersistenceKey, JSON.stringify({ version: 1, widths: next }));
  }, [columnWidthPersistenceKey]);

  const onResizeEnd = useCallback((column: Record<string, unknown> & { key?: Key; dataIndex?: unknown; width?: number }) => {
    const constraints: ColumnWidthConstraints = {
      minConstraints: column.minConstraints,
      maxConstraints: column.maxConstraints,
    };
    const width = typeof column.width === 'number' ? clampColumnWidth(column.width, constraints) : undefined;
    if (width !== undefined) persistColumnWidth(column, width);
    const fieldKey = String(column.key ?? '');
    if (!fieldKey || fieldKey === ROW_INDEX_KEY || fieldKey === ROW_ACTIONS_KEY || width === undefined) return;
    if (allFields.some((field) => field.key === fieldKey && isActionField(field))) return;
    handleColumnsChange(effectiveColumnStates.map((item) => item.fieldKey === fieldKey ? { ...item, width } : item));
  }, [allFields, effectiveColumnStates, handleColumnsChange, persistColumnWidth]);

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
      const isActionColumn = isActionField(field);
      const state = fieldColumnMap.get(field.key);
      const capabilityVisible = isCapabilityVisible(tableConfig.visibleWhen, runtime.capabilities);
      if (!capabilityVisible || (!isActionColumn && !(state?.visible ?? tableConfig.visible ?? true))) continue;
      const sort = queryRef.current.applied.sort.find((item) => item.fieldKey === field.key);
      const options = tableConfig.valueMap;
      const column: any = {
        key: field.key,
        title: field.title,
        dataIndex: field.dataIndex as any,
        width: isActionColumn ? ROW_ACTION_COLUMN_WIDTH : state?.width ?? tableConfig.width,
        fixed: isActionColumn ? 'right' : antFixed(state?.fixed ?? tableConfig.fixed),
        align: isActionColumn ? 'right' : tableConfig.align,
        ellipsis: tableConfig.ellipsis,
        className: tableConfig.wrap ? 'sxw-list-schema-table__cell--wrap' : undefined,
        sorter: isActionColumn ? false : tableConfig.sortable === 'remote'
          ? schema.table.sortMode === 'single' ? true : { multiple: remoteSortPriorities.get(field.key) ?? 1 }
          : tableConfig.sortable === 'local' && !requestMode
            ? (left: Row, right: Row) => compareValues(
                field.getSortValue?.(getOriginalRow(left)) ?? buildFieldValue(field, getOriginalRow(left), 0),
                field.getSortValue?.(getOriginalRow(right)) ?? buildFieldValue(field, getOriginalRow(right), 0),
              )
            : false,
        sortOrder: isActionColumn ? undefined : sort?.direction,
        sortDirections: schema.table.sortDirections ?? ['ascend', 'descend'],
        resizable: !isActionColumn && Boolean(schema.table.resizableColumns && (state?.width ?? tableConfig.width) && tableConfig.resizable !== false),
        ...getColumnWidthConstraints(tableConfig, isActionColumn),
        render: (_value: unknown, row: Row, index: number) => {
          const sourceRow = getOriginalRow(row);
          const value = buildFieldValue(field, sourceRow, index);
          if (tableConfig.rendererKey) {
            const renderer = propsRef.current.renderers?.cells?.[tableConfig.rendererKey];
            if (renderer) {
              return renderer({ value, row: sourceRow, index, capabilities: runtime.capabilities });
            }
          }
          return formatCellValue(value, sourceRow, field.display, field.displayFormat, options, tableConfig.copyable);
        },
      };
      fieldColumns.set(field.key, column);
    }
    const groups = schema.table.columnGroups ?? [];
    const emittedGroups = new Set<string>();
    for (const field of orderedTableFields) {
      if (!field.table || !isCapabilityVisible(field.table.visibleWhen, runtime.capabilities) ||
        !(fieldColumnMap.get(field.key)?.visible ?? field.table.visible ?? true)) continue;
      const group = groups.find((candidate) => candidate.fieldKeys.includes(field.key));
      if (!group) {
        columns.push(fieldColumns.get(field.key));
        continue;
      }
      if (emittedGroups.has(group.key)) continue;
      emittedGroups.add(group.key);
      const groupFieldKeys = new Set(group.fieldKeys);
      const children = orderedTableFields
        .filter((candidate) => groupFieldKeys.has(candidate.key) &&
          isCapabilityVisible(candidate.table?.visibleWhen, runtime.capabilities) &&
          (fieldColumnMap.get(candidate.key)?.visible ?? candidate.table?.visible ?? true))
        .map((candidate) => fieldColumns.get(candidate.key))
        .filter(Boolean);
      if (children.length) columns.push({ key: group.key, title: group.title, children });
    }
    if (schema.rowActions) {
      columns.push({
        key: ROW_ACTIONS_KEY,
        title: schema.rowActions.headerLabel ?? '操作',
        width: ROW_ACTION_COLUMN_WIDTH,
        fixed: 'right',
        align: 'right',
        render: (_value: unknown, row: Row) => {
          const sourceRow = getOriginalRow(row);
          const actionItems = schema.rowActions?.getActions(sourceRow) ?? [];
          const mapped: DisplayRowActionItem[] = actionItems.flatMap((action) => {
            const configuredAvailability = propsRef.current.actionAvailability?.[action.actionKey];
            const availability = resolveActionAvailability(configuredAvailability, runtime.capabilities);
            if (configuredAvailability && !availability.visible) return [];
            return [{
              key: action.key,
              label: action.label,
              icon: action.iconKey ? propsRef.current.renderers?.icons?.[action.iconKey] : undefined,
              danger: action.tone === 'danger',
              disabled: action.disabled || availability.disabled || actionBusy,
              disabledReason: action.disabledReason ?? availability.disabledReason,
              group: action.group,
              onClick: () => void runRowAction(action.actionKey, sourceRow),
            }];
          });
          return <RowActions actions={mapped} overflowLabel={schema.rowActions?.overflowLabel} />;
        },
      });
    }
    return columns;
  }, [actionBusy, busyActionKey, cursorPage, fieldColumnMap, getOriginalRow, orderedTableFields, query.applied.sort, remoteSortPriorities, requestMode, runRowAction, runtime.capabilities, schema]);

  const persistedTableColumns = useMemo(
    () => viewColumns === undefined
      ? applyPersistedColumnWidths(tableColumns, persistedColumnWidths)
      : tableColumns,
    [persistedColumnWidths, tableColumns, viewColumns],
  );
  const hookColumns = useMemo(
    () => schema.table.resizableColumns
      ? ensureVisibleFlexHookColumn(
          persistedTableColumns as unknown as Record<string, unknown>[],
        )
      : EMPTY_RESIZABLE_COLUMNS,
    [persistedTableColumns, schema.table.resizableColumns],
  );
  const resizable = useAntdResizableHeader({
    columns: hookColumns as any,
    defaultWidth: 120,
    minConstraints: 48,
    onResizeEnd: onResizeEnd as any,
  });
  const finalColumns = schema.table.resizableColumns ? resizable.resizableColumns as TableColumnsType<Row> : tableColumns;
  const configuredScrollX = schema.table.scroll?.x;
  const scrollX = (typeof configuredScrollX === 'function'
    ? configuredScrollX({ capabilities: runtime.capabilities })
    : configuredScrollX) ?? (schema.table.resizableColumns ? resizable.tableWidth : undefined);
  const fillTableHeight = useFillTableHeight(
    schema.height === 'fill',
    paginationEnabled && schema.pagination?.position !== 'top',
    schema.table.scroll?.y,
    resultRef,
  );
  const scrollY = fillTableHeight ?? schema.table.scroll?.y;

  const handleTableChange: TableProps<Row>['onChange'] = (pagination, _filters, sorter) => {
    const sorters = Array.isArray(sorter) ? sorter : [sorter];
    const parsedSort: ListSort[] = sorters.flatMap((item) => {
      const fieldKey = typeof item.columnKey === 'string' ? item.columnKey : undefined;
      const field = fieldKey ? fieldsByKey.get(fieldKey) : undefined;
      const direction = item.order;
      if (!fieldKey || !direction || (field?.table?.sortable !== 'local' && field?.table?.sortable !== 'remote')) return [];
      return [{ fieldKey, ...(field.table.sortKey ? { sortKey: field.table.sortKey } : {}), direction, priority: typeof item.column?.sorter === 'object' ? item.column.sorter.multiple : undefined }];
    });
    const sort = normalizeListSort(parsedSort, schema.table.sortMode);
    if (stableSerialize(sort) !== stableSerialize(queryRef.current.applied.sort)) {
      const current = queryRef.current;
      const next: ListRequestParams<FilterValues> = {
        applied: { ...current.applied, sort },
        pagination: resetPagination(current.pagination),
      };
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
    if (!hasFilterValue(value)) return [];
    return [{ field, value }];
  }), [query.applied.values, queryFields]);
  const queryMode = schema.query?.mode;
  const lightFilterPresentation = Boolean(schema.query && schema.query.filterPresentation !== 'form');
  const formFilterPresentation = Boolean(schema.query && schema.query.filterPresentation === 'form');
  const statusScopeDefaultValue = statusScope?.defaultValue ?? statusScope?.items[0]?.value;
  const currentStatusScopeValue = statusScope
    ? scopeValue(statusScope.key, statusScopeDefaultValue)
    : undefined;
  const statusScopeInDrawer = Boolean(lightFilterPresentation && statusScope && !visibleLightStatusScope);
  const activeStatusDrawerFilterCount = statusScopeInDrawer && !Object.is(currentStatusScopeValue, statusScopeDefaultValue) ? 1 : 0;
  const formScopeFields: ListFilterScopeField[] = [];
  const appendFormScope = (scope: ListScopeSchema) => {
    formScopeFields.push({
      key: scope.key,
      label: scope.label ?? scope.ariaLabel,
      value: optionKey(
        scope.items,
        scopeValue(scope.key, scope.defaultValue ?? scope.items[0]?.value),
      ),
      options: scope.items.map((item, index) => ({
        label: item.count === undefined ? item.label : `${item.label} (${item.count})`,
        value: String(index),
        disabled: item.disabled,
      })),
      onChange: (index) => {
        const selected = scope.items[Number(index)];
        if (selected) onScopeChange(scope.key, selected.value);
      },
    });
  };
  if (formFilterPresentation) {
    if (primaryScope) appendFormScope(primaryScope);
    if (statusScope) appendFormScope(statusScope);
  }
  const hybridAllInline = queryMode === 'hybrid' && !hasSavedViews && queryFields.length <= 3;
  const quickCandidates = queryFields.filter((field) => ['quick', 'both'].includes(field.filter?.surface ?? 'advanced'));
  const frequencyRank = { high: 0, medium: 1, low: 2 };
  const prioritizedQuickCandidates = quickCandidates.slice().sort((left, right) =>
    frequencyRank[left.filter?.frequency ?? 'medium'] - frequencyRank[right.filter?.frequency ?? 'medium'] ||
    quickCandidates.indexOf(left) - quickCandidates.indexOf(right),
  );
  const lightQuickCandidates = queryMode === 'inline'
    ? queryFields.slice().sort((left, right) =>
        frequencyRank[left.filter?.frequency ?? 'medium'] - frequencyRank[right.filter?.frequency ?? 'medium'] ||
        queryFields.indexOf(left) - queryFields.indexOf(right),
      )
    : queryMode === 'advanced'
      ? []
      : prioritizedQuickCandidates;
  const lightQuickCandidateKeys = new Set(lightQuickCandidates.map((field) => field.key));
  const stableVisibleLightKeys = new Set(visibleLightFilterKeys);
  const quickFields = lightFilterPresentation
    ? lightQuickCandidates.filter((field) => stableVisibleLightKeys.has(field.key))
    : queryMode === 'inline'
      ? queryFields
      : hybridAllInline
        ? queryFields
        : queryMode === 'hybrid' && !hasSavedViews
          ? prioritizedQuickCandidates.slice(0, 3).sort((left, right) => queryFields.indexOf(left) - queryFields.indexOf(right))
          : [];
  const selectedQuickKeys = new Set(quickFields.map((field) => field.key));
  const advancedFields = lightFilterPresentation
    ? queryFields.filter((field) => !selectedQuickKeys.has(field.key))
    : queryMode === 'advanced' || hasSavedViews
      ? queryFields
      : queryMode === 'hybrid' && !hybridAllInline
        ? queryFields.filter((field) => {
            const surface = field.filter?.surface ?? 'advanced';
            return surface === 'advanced' || surface === 'both' || (surface === 'quick' && !selectedQuickKeys.has(field.key));
          })
        : [];
  const searchConfig = schema.query?.searchable;
  const searchThreshold = typeof searchConfig === 'object' ? searchConfig.threshold ?? 21 : 21;
  const useFilterSearch = searchConfig === true || (
    searchConfig !== false && (
      typeof searchConfig === 'object'
        ? searchConfig.enabled ?? queryFields.length >= searchThreshold
        : queryFields.length >= searchThreshold
    )
  );
  const drawerFields = lightFilterPresentation
    ? advancedFields
    : hasSavedViews ? queryFields : useFilterSearch && advancedFields.length > 0 ? queryFields : advancedFields;
  const shouldShowDrawer = drawerFields.length > 0 || statusScopeInDrawer;
  const drawerFieldKeys = new Set(drawerFields.map((field) => field.key));
  const filterDrawerActionLabel = lightFilterPresentation ? '筛选条件' : useFilterSearch ? '全部筛选' : '高级筛选';
  const activeDrawerFilterCount = activeFilters.filter(({ field }) => drawerFieldKeys.has(field.key)).length + activeStatusDrawerFilterCount;
  const hasLightQueryKeyword = Boolean(schema.query?.keyword);
  const showLightApplyButton = lightFilterPresentation && !hasLightQueryKeyword && schema.query?.applyMode !== 'change';
  const lightFieldMeasureKey = lightQuickCandidates.map((field) => {
    const value = getPathValue(query.applied.values, getFilterPath(field));
    const selectedCount = lightFilterSelectionCount(value, field);
    const summary = !hasFilterValue(value)
      ? ''
      : selectedCount === undefined
        ? valueLabel(value, field)
        : `selected-count:${selectedCount}`;
    return `${field.key}:${summary}`;
  }).join('|') + `|status:${String(currentStatusScopeValue ?? '')}`;
  const lightCandidateSignature = lightQuickCandidates.map((field) => field.key).join('|');
  const availableLightOverflowFields = queryFields.filter((field) => !lightQuickCandidateKeys.has(field.key));

  useLayoutEffect(() => {
    if (!lightFilterPresentation) return undefined;
    const bar = lightFilterBarRef.current;
    const measure = lightFilterMeasureRef.current;
    if (!bar || !measure) return undefined;

    const syncVisibleFields = () => {
      const width = bar.getBoundingClientRect().width;
      if (width <= 0) return;
      const keywordWidth = lightKeywordRef.current?.getBoundingClientRect().width ?? 0;
      const resetWidth = lightResetMeasureRef.current?.getBoundingClientRect().width ?? 0;
      const applyWidth = showLightApplyButton ? lightApplyMeasureRef.current?.getBoundingClientRect().width ?? 0 : 0;
      const overflowWidth = lightOverflowMeasureRef.current?.closest<HTMLElement>('.sxw-list-schema-workbench__filter-action-slot')?.getBoundingClientRect().width ?? 0;
      const statusWidth = lightStatusMeasureRef.current?.getBoundingClientRect().width ?? 0;
      const candidateWidths = new Map<string, number>();
      for (const trigger of measure.querySelectorAll<HTMLElement>('[data-light-filter-key]')) {
        const key = trigger.dataset.lightFilterKey;
        if (key) candidateWidths.set(key, trigger.getBoundingClientRect().width);
      }
      const gap = 6;
      const alwaysVisibleControlCount = 1 + Number(showLightApplyButton);
      const fixedWidth = resetWidth + applyWidth;
      const fitCandidates = (reserveOverflow: boolean) => {
        const actionCount = alwaysVisibleControlCount + Number(reserveOverflow);
        const outerGapCount = hasLightQueryKeyword ? 2 : 1;
        const available = width - keywordWidth - fixedWidth - (reserveOverflow ? overflowWidth : 0) -
          gap * (outerGapCount + Math.max(actionCount - 1, 0));
        const fitted: string[] = [];
        const showStatus = Boolean(statusScope && statusWidth > 0 && statusWidth <= available + 1);
        let used = showStatus ? statusWidth : 0;
        for (const field of lightQuickCandidates) {
          const fieldWidth = candidateWidths.get(field.key) ?? 0;
          const nextWidth = used + (fitted.length ? gap : 0) + fieldWidth;
          const requiredWidth = nextWidth + (showStatus && !fitted.length ? gap : 0);
          if (requiredWidth > available + 1) continue;
          fitted.push(field.key);
          used = requiredWidth;
        }
        return { fitted, showStatus };
      };

      let fit = fitCandidates(availableLightOverflowFields.length > 0);
      if (!availableLightOverflowFields.length && (
        fit.fitted.length < lightQuickCandidates.length || (statusScope && !fit.showStatus)
      )) {
        fit = fitCandidates(true);
      }
      if (openLightFilterKey && !fit.fitted.includes(openLightFilterKey)) {
        setOpenLightFilterKey(undefined);
        setFilterSearch('');
        setPendingFilterFocus({ fieldKey: openLightFilterKey, placement: 'advanced' });
        setFilterOpen(true);
      }
      setVisibleLightFilterKeys((current) => current.join('\u0000') === fit.fitted.join('\u0000') ? current : fit.fitted);
      setVisibleLightStatusScope((current) => current === fit.showStatus ? current : fit.showStatus);
    };

    syncVisibleFields();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(syncVisibleFields);
    observer?.observe(bar);
    observer?.observe(measure);
    return () => observer?.disconnect();
  }, [
    availableLightOverflowFields.length,
    hasLightQueryKeyword,
    lightCandidateSignature,
    lightFieldMeasureKey,
    lightFilterPresentation,
    lightQuickCandidates,
    openLightFilterKey,
    showLightApplyButton,
    statusScope,
  ]);

  const filterButton = shouldShowDrawer ? (
    <Tooltip
      placement="bottom"
      autoAdjustOverflow
      title={!lightFilterPresentation && viewportWidth >= 576 ? filterDrawerActionLabel : undefined}
    >
      <span
        className="sxw-list-schema-workbench__filter-action-slot"
        data-has-badge={activeDrawerFilterCount > 0 ? 'true' : undefined}
      >
        <Badge count={activeDrawerFilterCount || undefined} size="small" overflowCount={99} offset={[0, 10]}>
          <Button
            aria-label={`${lightFilterPresentation ? '筛选' : filterDrawerActionLabel}${activeDrawerFilterCount ? `，已应用 ${activeDrawerFilterCount} 项` : ''}`}
            className="sxw-list-schema-workbench__filter-trigger"
            disabled={!queryInteractionsEnabled}
            icon={<FilterOutlined aria-hidden="true" />}
            onClick={() => { setFilterSearch(''); setFilterOpen(true); }}
            shape={lightFilterPresentation ? 'default' : 'circle'}
            type="text"
          />
        </Badge>
      </span>
    </Tooltip>
  ) : null;
  const filteredDrawerFields = drawerFields.filter((field) => {
    if (!filterSearch.trim()) return true;
    return `${field.filter?.label ?? field.title} ${field.key} ${field.filter?.groupKey ?? ''}`.toLocaleLowerCase().includes(filterSearch.trim().toLocaleLowerCase());
  });
  const filterGroups = schema.query?.groups ?? [];
  const groupId = (key: string) => `${queryFieldId}-group-${domIdPart(key)}`;
  const filterBreakpoint = viewportWidth < 576 ? 'xs' : viewportWidth < 768 ? 'sm' : viewportWidth < 992 ? 'md' : viewportWidth < 1200 ? 'lg' : viewportWidth < 1600 ? 'xl' : 'xxl';
  const filterGridColumns = schema.query?.columns?.breakpoints?.[filterBreakpoint] ??
    (viewportWidth < 768 ? 1 : schema.query?.columns?.default ?? 2);
  const configuredDrawerWidth = schema.query?.drawerWidth;
  const filterDrawerWidth = typeof configuredDrawerWidth === 'number' && Number.isInteger(configuredDrawerWidth) && configuredDrawerWidth > 0
    ? configuredDrawerWidth
    : 720;

  const getFilterElement = (field: FilterableRuntimeField<Row, FilterValues, SchemaKey>, placement: 'quick' | 'advanced') => {
    const path = getFilterPath(field);
    const label = field.filter?.label ?? field.title;
    const id = `${queryFieldId}-${placement}-${domIdPart(field.key)}`;
    const labelTargetId = field.filter?.control === 'dateRange' ? `${id}-start` : id;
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
              htmlFor={labelTargetId}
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
                fixedContext={isRequestMode(propsRef.current) ? propsRef.current.fixedContext ?? {} : {}}
                dependencyPaths={Object.fromEntries((field.filter?.dependencies ?? []).map((dependency) => {
                  const dependencyField = fieldsByKey.get(dependency);
                  return [String(dependency), dependencyField ? getFilterPath(dependencyField) : [String(dependency)]];
                }))}
                renderers={propsRef.current.renderers?.filters}
                capabilities={runtime.capabilities}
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

  const getLightFilterElement = (field: FilterableRuntimeField<Row, FilterValues, SchemaKey>) => {
    const path = getFilterPath(field);
    const label = field.filter?.label ?? field.title;
    const panelId = `${queryFieldId}-light-panel-${domIdPart(field.key)}`;
    return (
      <Form.Item key={`light:${field.key}`} noStyle shouldUpdate>
        {(formInstance: FormInstance<FilterValues>) => {
          const values = formInstance.getFieldsValue(true) as Readonly<FilterValues>;
          const draftValue = getPathValue(values, path);
          const appliedValue = getPathValue(query.applied.values, path);
          const hasAppliedValue = hasFilterValue(appliedValue);
          const selectionCount = hasAppliedValue
            ? lightFilterSelectionCount(appliedValue, field)
            : undefined;
          const formattedAppliedValue = hasAppliedValue && selectionCount === undefined
            ? valueLabel(appliedValue, field)
            : undefined;
          const appliedLabel = hasAppliedValue
            ? lightFilterAppliedLabel(label, appliedValue, field)
            : label;
          const dirty = stableSerialize(draftValue) !== stableSerialize(appliedValue);
          const open = openLightFilterKey === field.key;
          const closeAndReturnFocus = () => {
            setOpenLightFilterKey(undefined);
            window.requestAnimationFrame(() => lightTriggerRefs.current.get(field.key)?.focus());
          };
          const cancel = () => {
            restoreFilterValues(queryRef.current.applied.values);
            closeAndReturnFocus();
          };
          const apply = async () => {
            await submitFilterValues(undefined, 'quick');
            if (form.getFieldsError().some((item) => item.errors.length > 0)) return;
            closeAndReturnFocus();
          };
          return (
            <Popover
              autoAdjustOverflow
              open={open}
              placement="bottomLeft"
              trigger="click"
              content={(
                <div
                  id={panelId}
                  className="sxw-list-schema-workbench__light-filter-panel"
                  role="group"
                  aria-label={`筛选${label}`}
                  onKeyDown={(event) => {
                    if (event.key !== 'Escape') return;
                    event.preventDefault();
                    closeAndReturnFocus();
                  }}
                >
                  {getFilterElement(field, 'quick')}
                  <div className="sxw-list-schema-workbench__light-filter-panel-actions">
                    <Button size="small" onClick={cancel}>取消</Button>
                    <Button size="small" type="primary" disabled={!queryInteractionsEnabled} onClick={() => void apply()}>应用</Button>
                  </div>
                </div>
              )}
              onOpenChange={(nextOpen) => setOpenLightFilterKey((current) => nextOpen ? field.key : current === field.key ? undefined : current)}
            >
              <span className="sxw-list-schema-workbench__light-filter-item">
                <Button
                  ref={(node) => {
                    if (node) lightTriggerRefs.current.set(field.key, node);
                    else lightTriggerRefs.current.delete(field.key);
                  }}
                  aria-controls={panelId}
                  aria-expanded={open}
                  aria-label={`${appliedLabel}${dirty ? '，有未应用修改' : ''}`}
                  className="sxw-list-schema-workbench__light-filter-trigger"
                  data-active={hasAppliedValue ? 'true' : undefined}
                  data-dirty={dirty ? 'true' : undefined}
                  disabled={!queryInteractionsEnabled}
                  size="middle"
                  title={appliedLabel}
                  type="text"
                >
                  <span className="sxw-list-schema-workbench__light-filter-trigger-label">
                    <span className="sxw-list-schema-workbench__light-filter-trigger-name">{label}</span>
                    {hasAppliedValue ? (
                      selectionCount !== undefined ? (
                        <span className="sxw-list-schema-workbench__light-filter-trigger-count" aria-hidden="true">{selectionCount}</span>
                      ) : (
                        <>
                          <span className="sxw-list-schema-workbench__light-filter-trigger-separator" aria-hidden="true">:</span>
                          <span className="sxw-list-schema-workbench__light-filter-trigger-value">{formattedAppliedValue}</span>
                        </>
                      )
                    ) : null}
                  </span>
                  <DownOutlined className="sxw-list-schema-workbench__light-filter-trigger-arrow" aria-hidden="true" />
                </Button>
                {hasAppliedValue ? (
                  <Button
                    aria-label={`清除${label}筛选`}
                    className="sxw-list-schema-workbench__light-filter-clear"
                    disabled={!queryInteractionsEnabled}
                    icon={<CloseCircleFilled aria-hidden="true" />}
                    size="small"
                    title={`清除${label}筛选`}
                    type="text"
                    onClick={async (event) => {
                      event.stopPropagation();
                      setOpenLightFilterKey(undefined);
                      form.setFieldValue(path as any, undefined);
                      await submitFilterValues(undefined, 'quick');
                    }}
                  />
                ) : null}
              </span>
            </Popover>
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

  useEffect(() => {
    if (!pendingFilterFocus) return undefined;
    if (lightFilterPresentation && pendingFilterFocus.placement === 'quick' && openLightFilterKey !== pendingFilterFocus.fieldKey) {
      setOpenLightFilterKey(pendingFilterFocus.fieldKey);
      return undefined;
    }
    const frame = window.requestAnimationFrame(() => {
      const id = `${queryFieldId}-${pendingFilterFocus.placement}-${domIdPart(pendingFilterFocus.fieldKey)}`;
      const control = document.getElementById(id) ?? document.getElementById(`${id}-start`);
      if (control) {
        control.focus();
        control.scrollIntoView({ block: 'center' });
        setPendingFilterFocus(undefined);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [filterOpen, filterSearch, lightFilterPresentation, openLightFilterKey, pendingFilterFocus, queryFieldId]);

  const focusFilterGroup = (groupKey: string) => {
    const group = document.getElementById(groupId(groupKey));
    group?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      const firstControl = group?.querySelector<HTMLElement>('input:not([disabled]), textarea:not([disabled]), button:not([disabled]), [role="combobox"], [tabindex]:not([tabindex="-1"])');
      (firstControl ?? group)?.focus();
    }, 0);
  };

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
      error={viewError ?? (props.viewController.error == null ? undefined : getRequestErrorMessage(props.viewController.error))}
      onRetry={props.viewController.onRetry ? () => { setViewError(undefined); props.viewController?.onRetry?.(); } : undefined}
      trailingActions={lightFilterPresentation ? undefined : filterButton}
      onChange={handleViewChange}
      onSave={activeViewRecord?.scope === 'personal' ? () => handleViewMutation('save') : undefined}
      onSaveAs={(name) => handleViewMutation('save-as', { name })}
      onRename={props.viewController.onRename ? (viewId, name) => handleViewMutation('rename', { viewId, name }) : undefined}
      onDelete={props.viewController.onDelete ? (viewId) => handleViewMutation('delete', { viewId }) : undefined}
      onSetDefault={props.viewController.onSetDefault ? (viewId) => handleViewMutation('set-default', { viewId }) : undefined}
      onReorder={props.viewController.onReorder ? (ids) => props.viewController!.onReorder!(ids) : undefined}
      onActionError={(error) => setViewError(error instanceof Error ? error.message : '视图操作未完成，请重试。')}
    />
  ) : null;

  const actionAvailabilityFor = (actionKey: ActionKey) =>
    resolveActionAvailability(props.actionAvailability?.[actionKey], runtime.capabilities);
  const availableAction = (actionKey: ActionKey) => actionAvailabilityFor(actionKey).visible;
  const actionDisabled = (actionKey: ActionKey) => actionAvailabilityFor(actionKey).disabled;
  const actionReason = (actionKey: ActionKey) => actionAvailabilityFor(actionKey).disabledReason;
  const actionLabel = (actionKey: ActionKey, fallback: string) =>
    props.actionAvailability?.[actionKey]?.label?.({ capabilities: runtime.capabilities }) ?? fallback;
  const iconNode = (iconKey?: string) => iconKey
    ? props.renderers?.icons?.[iconKey] ?? (iconKey === 'plus' ? <PlusOutlined aria-hidden="true" /> : undefined)
    : undefined;

  const renderToolbarAction = (
    action: NonNullable<ListSchema<Row, FilterValues, Summary, any, any, any, ActionKey>['toolbar']>['primary'],
    primary = false,
  ) => {
    if (!action || !availableAction(action.actionKey) || !props.onToolbarAction) return null;
    const label = actionLabel(action.actionKey, action.label);
    const disabledReason = actionDisabled(action.actionKey) ? actionReason(action.actionKey) : undefined;
    const actionIcon = iconNode(action.iconKey);
    const iconOnly = !primary && !action.danger && action.labelMode === 'icon-only' && Boolean(actionIcon);
    const button = iconOnly ? (
      <HeaderActionButton
        aria-label={label}
        aria-hidden={disabledReason ? true : undefined}
        icon={<span aria-hidden="true">{actionIcon}</span>}
        style={listActionIconStyle}
        disabled={actionDisabled(action.actionKey) || (actionBusy && busyActionKey !== action.actionKey)}
        loading={busyActionKey === action.actionKey}
        onClick={() => void runToolbarAction(action.actionKey)}
      />
    ) : (
      <Button
        type={primary && !action.danger ? 'primary' : 'default'}
        icon={primary && actionIcon ? <span aria-hidden="true">{actionIcon}</span> : undefined}
        aria-hidden={disabledReason ? true : undefined}
        danger={action.danger}
        disabled={actionDisabled(action.actionKey) || (actionBusy && busyActionKey !== action.actionKey)}
        loading={busyActionKey === action.actionKey}
        onClick={() => void runToolbarAction(action.actionKey)}
      >
        {label}
      </Button>
    );
    return (
      <Tooltip key={action.key} title={disabledReason ?? (iconOnly ? label : undefined)}>
        <span
          role={disabledReason ? 'button' : undefined}
          aria-disabled={disabledReason ? true : undefined}
          aria-label={disabledReason ? `${label}，暂不可用：${disabledReason}` : undefined}
          tabIndex={disabledReason ? 0 : undefined}
        >
          {button}
        </span>
      </Tooltip>
    );
  };

  const selectionState = getSelectionState();
  const visibleBatchActions = (schema.selection?.batchActions ?? []).filter((action) => availableAction(action.actionKey) && Boolean(props.onBatchAction));
  const visibleSecondaryActions = (schema.toolbar?.secondary ?? []).filter((action) => availableAction(action.actionKey) && Boolean(props.onToolbarAction));
  const visibleOverflowActions = (schema.toolbar?.overflow ?? []).filter((action) => availableAction(action.actionKey) && Boolean(props.onToolbarAction));
  const hasSelectionActions = Boolean(schema.selection && props.selectionController && selectionState.selectedRowKeys.length);

  const awaitingFirstResult = requestMode &&
    schema.states?.loading?.deferHeaderUntilFirstResult === true &&
    runtime.loadedQueryKey === undefined;
  const toolbarControls: ReactNode[] = [];
  if (schema.toolbar?.controls?.includes('refresh') && canRefresh) toolbarControls.push(
    <Tooltip key="refresh" title="刷新列表"><HeaderActionButton aria-label="刷新列表" icon={<ReloadOutlined aria-hidden="true" />} style={listActionIconStyle} disabled={actionBusy} loading={runtime.loading} onClick={() => void handleRefresh()} /></Tooltip>,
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
      <HeaderActionButton aria-label="表格密度" icon={<ColumnHeightOutlined aria-hidden="true" />} style={listActionIconStyle} />
    </Dropdown>,
  );
  if (schema.toolbar?.controls?.includes('columnSettings') || schema.table.columnSettings) toolbarControls.push(
    <Tooltip key="columns" title="列设置"><HeaderActionButton aria-label="列设置" icon={<SettingOutlined aria-hidden="true" />} style={listActionIconStyle} disabled={awaitingFirstResult} onClick={() => setColumnSettingsOpen(true)} /></Tooltip>,
  );
  if (schema.toolbar?.controls?.includes('fullscreen')) toolbarControls.push(
    <Tooltip key="fullscreen" title={fullscreen ? '退出全屏' : '全屏显示列表'}><HeaderActionButton aria-label={fullscreen ? '退出全屏' : '全屏显示列表'} icon={fullscreen ? <FullscreenExitOutlined aria-hidden="true" /> : <FullscreenOutlined aria-hidden="true" />} style={listActionIconStyle} onClick={() => {
      const element = rootRef.current;
      if (!element) return;
      const fullscreenRequest = !document.fullscreenElement
        ? element.requestFullscreen?.()
        : document.fullscreenElement === element
          ? document.exitFullscreen?.()
          : undefined;
      void fullscreenRequest?.catch(() => setNotice({ type: 'error', message: '无法切换列表全屏状态。' }));
    }} /></Tooltip>,
  );

  const keywordSchema = schema.query?.keyword;
  const keywordPlacement = hasSavedViews ? 'toolbar' : keywordSchema?.placement ?? 'query';
  const keywordSize = keywordSchema?.size ?? (lightFilterPresentation ? 'adaptive' : 'standard');
  const keywordSearch = keywordSchema ? (
    <div className={[
      'sxw-list-schema-workbench__keyword',
      keywordPlacement === 'toolbar' ? 'sxw-list-schema-workbench__keyword--toolbar' : '',
      `sxw-list-schema-workbench__keyword--${keywordSize}`,
    ].filter(Boolean).join(' ')}>
      <ListKeywordSearch
        ariaLabel={keywordSchema.ariaLabel}
        placeholder={keywordSchema.placeholder}
        size={lightFilterPresentation ? 'middle' : undefined}
        value={keywordDraft}
        mode="expanded"
        hasCommittedQuery={Boolean(query.applied.keyword)}
        disabled={!queryInteractionsEnabled}
        onChange={(event) => setKeywordDraft(event.target.value)}
        onSearch={(value, event) => {
          if (event && 'nativeEvent' in event && (event.nativeEvent as KeyboardEvent).isComposing) return;
          if (lightFilterPresentation) submitLightQuery(value);
          else submitKeyword(value);
        }}
      />
    </div>
  ) : null;
  const lightApplyButton = showLightApplyButton ? (
    <Button
      aria-label="查询筛选条件"
      disabled={!queryInteractionsEnabled}
      size="small"
      type="primary"
      onClick={() => void submitFilterValues(undefined, 'quick')}
    >查询</Button>
  ) : null;
  const lightResetButton = lightFilterPresentation ? (
    <Tooltip title="重置筛选">
      <HeaderActionButton
        aria-label="重置筛选"
        className="sxw-list-schema-workbench__light-reset"
        icon={<ClearOutlined aria-hidden="true" />}
        style={listActionIconStyle}
        disabled={!queryInteractionsEnabled}
        onClick={() => {
          setOpenLightFilterKey(undefined);
          void resetQuery();
        }}
      />
    </Tooltip>
  ) : null;
  const lightQueryBar = lightFilterPresentation && schema.query ? (
    <ListQuickFilterBar
      ref={lightFilterBarRef}
      schema={schema.query}
      keyword={keywordSearch ? <div ref={lightKeywordRef} className="sxw-list-schema-workbench__light-keyword-slot">{keywordSearch}</div> : null}
      filters={(
        <>
        {statusScope && visibleLightStatusScope ? (
          <div className="sxw-list-schema-workbench__light-status-scope">
            <StatusTabs
              ariaLabel={statusScope.ariaLabel}
              items={statusTabItems.map((item, index) => ({ key: String(index), label: item.label, count: item.count, disabled: item.disabled }))}
              value={optionKey(statusTabItems, currentStatusScopeValue)}
              onChange={(index) => onScopeChange(statusScope.key, statusTabItems[Number(index)]?.value)}
              size="small"
            />
          </div>
        ) : null}
        {quickFields.map((field) => getLightFilterElement(field))}
        </>
      )}
      actions={(
        <>
        {filterButton}
        {lightApplyButton}
        {lightResetButton}
        </>
      )}
      measurement={(
        <div ref={lightFilterMeasureRef} className="sxw-list-schema-workbench__light-measure" aria-hidden="true">
        {statusScope ? (
          <div ref={lightStatusMeasureRef} data-light-status-scope="true" className="sxw-list-schema-workbench__light-status-scope">
            <StatusTabs
              ariaLabel={statusScope.ariaLabel}
              items={statusTabItems.map((item, index) => ({ key: String(index), label: item.label, count: item.count, disabled: item.disabled }))}
              value={optionKey(statusTabItems, currentStatusScopeValue)}
              onChange={() => {}}
              size="small"
            />
          </div>
        ) : null}
        {lightQuickCandidates.map((field) => {
          const value = getPathValue(query.applied.values, getFilterPath(field));
          const label = field.filter?.label ?? field.title;
          const hasValue = hasFilterValue(value);
          const selectionCount = hasValue
            ? lightFilterSelectionCount(value, field)
            : undefined;
          return (
            <span
              key={field.key}
              data-light-filter-key={field.key}
              className="sxw-list-schema-workbench__light-filter-item"
            >
              <Button className="sxw-list-schema-workbench__light-filter-trigger" size="middle" tabIndex={-1} type="text">
                <span className="sxw-list-schema-workbench__light-filter-trigger-label">
                  <span className="sxw-list-schema-workbench__light-filter-trigger-name">{label}</span>
                  {hasValue ? (
                      selectionCount !== undefined ? (
                        <span className="sxw-list-schema-workbench__light-filter-trigger-count">
                          {selectionCount}
                        </span>
                      ) : (
                        <>
                          <span className="sxw-list-schema-workbench__light-filter-trigger-separator" aria-hidden="true">:</span>
                          <span className="sxw-list-schema-workbench__light-filter-trigger-value">{valueLabel(value, field)}</span>
                        </>
                      )
                  ) : null}
                </span>
                <DownOutlined className="sxw-list-schema-workbench__light-filter-trigger-arrow" aria-hidden="true" />
              </Button>
              {hasValue ? <Button className="sxw-list-schema-workbench__light-filter-clear" icon={<CloseCircleFilled aria-hidden="true" />} size="small" tabIndex={-1} type="text" /> : null}
            </span>
          );
        })}
        <span className="sxw-list-schema-workbench__filter-action-slot" data-has-badge="true">
          <Badge count={activeDrawerFilterCount || undefined} size="small" overflowCount={99} offset={[0, 10]}>
            <Button
              ref={lightOverflowMeasureRef}
              className="sxw-list-schema-workbench__filter-trigger"
              icon={<FilterOutlined aria-hidden="true" />}
              tabIndex={-1}
              type="text"
            />
          </Badge>
        </span>
        {lightApplyButton ? <Button ref={lightApplyMeasureRef} size="small" tabIndex={-1}>查询</Button> : null}
        <HeaderActionButton
          ref={lightResetMeasureRef}
          aria-label="重置筛选"
          className="sxw-list-schema-workbench__light-reset"
          icon={<ClearOutlined aria-hidden="true" />}
          style={listActionIconStyle}
          tabIndex={-1}
        />
        </div>
      )}
    />
  ) : null;
  const shouldRenderFilterBar = Boolean(
    schema.query && (
      lightFilterPresentation || formScopeFields.length > 0 || (!hasSavedViews && (
        (keywordSchema && keywordPlacement === 'query') || quickFields.length > 0 || shouldShowDrawer
      ))
    ),
  );

  const renderExportAction = () => {
    const exportSchema = schema.toolbar?.export;
    if (!exportSchema || !availableAction(exportSchema.actionKey) || !props.onExport) return null;

    const exportLabel = actionLabel(exportSchema.actionKey, exportSchema.label ?? '导出');
    const exportDisabledReason = actionDisabled(exportSchema.actionKey)
      ? actionReason(exportSchema.actionKey)
      : undefined;
    const exportIconOnly = exportSchema.labelMode !== 'visible';
    const exportDisabled = actionDisabled(exportSchema.actionKey) || actionBusy || (
      exportSchema.scope === 'selected-rows' && !selectionState.selectedRowKeys.length
    );
    const exportButton = exportIconOnly ? (
      <HeaderActionButton
        aria-label={exportLabel}
        aria-hidden={exportDisabledReason ? true : undefined}
        icon={<span aria-hidden="true">{iconNode(exportSchema.iconKey) ?? <DownloadOutlined />}</span>}
        style={listActionIconStyle}
        disabled={exportDisabled}
        loading={busyActionKey === exportSchema.actionKey}
        onClick={() => void runExport()}
      />
    ) : (
      <Button
        aria-hidden={exportDisabledReason ? true : undefined}
        icon={iconNode(exportSchema.iconKey) ?? <DownloadOutlined aria-hidden="true" />}
        disabled={exportDisabled}
        loading={busyActionKey === exportSchema.actionKey}
        onClick={() => void runExport()}
      >
        {exportLabel}
      </Button>
    );

    return (
      <Tooltip title={exportDisabledReason ?? (exportIconOnly ? exportLabel : undefined)}>
        <span
          role={exportDisabledReason ? 'button' : undefined}
          aria-disabled={exportDisabledReason ? true : undefined}
          aria-label={exportDisabledReason
            ? `${exportLabel}，暂不可用：${exportDisabledReason}`
            : undefined}
          tabIndex={exportDisabledReason ? 0 : undefined}
        >
          {exportButton}
        </span>
      </Tooltip>
    );
  };

  const toolbarActions = (
    <Space size={6} wrap className="sxw-list-schema-workbench__actions">
      {props.toolbarLeadingContent ?? null}
      {schema.toolbar?.primary ? renderToolbarAction(schema.toolbar.primary, true) : null}
      {visibleSecondaryActions.map((action) => renderToolbarAction(action))}
      {visibleOverflowActions.length ? (
        <Dropdown
          trigger={['click']}
          menu={{
            items: visibleOverflowActions.map((action) => ({
              key: action.actionKey,
              label: actionLabel(action.actionKey, action.label),
              icon: iconNode(action.iconKey),
              danger: action.danger,
              disabled: actionDisabled(action.actionKey) || actionBusy,
              title: actionDisabled(action.actionKey) ? actionReason(action.actionKey) : undefined,
            })),
            onClick: ({ key }) => void runToolbarAction(key as ActionKey),
          }}
        >
          <Tooltip title="更多操作">
            <HeaderActionButton
              aria-label="更多操作"
              icon={<MoreOutlined aria-hidden="true" />}
              style={listActionIconStyle}
              disabled={actionBusy}
            />
          </Tooltip>
        </Dropdown>
      ) : null}
      {renderExportAction()}
      {toolbarControls}
    </Space>
  );

  const facet = schema.scopes?.facet;
  const flatFacet = facet ? flattenFacet(facet.items) : [];
  const facetValue = facet ? query.applied.scopes[facet.key] ?? facet.defaultValue : undefined;
  const facetTreeData = facet ? filterFacetTreeData(facet.items, facet.searchable ? facetSearch : '') : [];
  const facetSelectedKeys = facet && facet.selection === 'multiple'
    ? flatFacet.filter((item) => Array.isArray(facetValue) && facetValue.some((value) => Object.is(value, item.value))).map((item) => item.key)
    : flatFacet.filter((item) => Object.is(item.value, facetValue)).map((item) => item.key);

  const renderFacet = facet ? (
    <div className="sxw-list-schema-workbench__facet-content">
      {facet.searchable ? (
        <ListKeywordSearch
          ariaLabel={`搜索${facet.ariaLabel}`}
          placeholder={`搜索${facet.label}`}
          size="small"
          value={facetSearch}
          onChange={(event) => setFacetSearch(event.target.value)}
          onSearch={(value) => setFacetSearch(value)}
        />
      ) : null}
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

  const appliedFiltersSummary = activeFilters.length || query.applied.keyword ? (
    <div className="sxw-list-schema-workbench__applied">
      {query.applied.keyword ? <Tag closable={{ 'aria-label': `移除关键词：${query.applied.keyword}` }} onClose={(event) => { event.preventDefault(); submitKeyword(''); }}>关键词：{query.applied.keyword}</Tag> : null}
      {activeFilters.filter(({ field }) => {
        const fieldIsVisible = lightFilterPresentation
          ? stableVisibleLightKeys.has(field.key)
          : selectedQuickKeys.has(field.key);
        return field.filter?.clearable !== false || !fieldIsVisible;
      }).map(({ field, value }) => {
        const clearable = field.filter?.clearable !== false;
        return (
          <Tag
            key={field.key}
            closable={clearable ? { 'aria-label': `移除筛选：${field.filter?.label ?? field.title}：${valueLabel(value, field)}` } : false}
            onClose={clearable ? (event) => {
              event.preventDefault();
              const nextValues = withoutFilterValue(queryRef.current.applied.values, getFilterPath(field)) as FilterValues;
              const next: ListRequestParams<FilterValues> = { ...queryRef.current, applied: { ...queryRef.current.applied, values: nextValues }, pagination: resetPagination(queryRef.current.pagination) };
              form.setFieldValue(getFilterPath(field) as any, undefined);
              void commitQuery(next, 'filter');
            } : undefined}
          >
            {field.filter?.label ?? field.title}：{valueLabel(value, field)}
          </Tag>
        );
      })}
      {activeFilters.some(({ field }) => field.filter?.clearable !== false) || query.applied.keyword ? (
        <Button type="link" size="small" onClick={() => void resetQuery('allQuery', true)}>
          {activeFilters.some(({ field }) => field.filter?.clearable === false) ? '清空其他筛选' : '清空全部'}
        </Button>
      ) : null}
    </div>
  ) : null;

  const listToolbar = (
    <div className="sxw-list-schema-workbench__toolbar">
      {(!formFilterPresentation && primaryScope) || (!lightFilterPresentation && !formFilterPresentation && statusScope) || (facet && (facetCompact || facet.placement === 'drawer')) ? (
        <div className="sxw-list-schema-workbench__scope-row">
          {!formFilterPresentation && primaryScope ? (
            <StatusTabs
              ariaLabel={primaryScope.ariaLabel}
              items={scopeTabItems.map((item, index) => ({ key: String(index), label: item.label, count: item.count, disabled: item.disabled }))}
              value={optionKey(scopeTabItems, scopeValue(primaryScope.key, primaryScope.defaultValue ?? scopeTabItems[0]?.value))}
              onChange={(index) => onScopeChange(primaryScope.key, scopeTabItems[Number(index)]?.value)}
              size="small"
            />
          ) : null}
          {!lightFilterPresentation && !formFilterPresentation && statusScope ? (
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
      {schema.query && shouldRenderFilterBar && !lightFilterPresentation ? (
        <ListFilterBar
          schema={schema.query}
          scopeFields={formScopeFields}
          fields={quickFields}
          renderField={(field) => getFilterElement(field, 'quick')}
          keyword={keywordPlacement === 'query' ? keywordSearch : null}
          landmark={keywordPlacement === 'toolbar' || !schema.query.keyword}
          actions={(!hasSavedViews && filterButton) || quickFields.length > 0 || (!shouldShowDrawer && (queryFields.length > 0 || (keywordSchema && keywordPlacement === 'query'))) ? (
            <Space size={4} wrap className="sxw-list-schema-workbench__filter-actions">
              {!hasSavedViews ? filterButton : null}
              {quickFields.length > 0 || (!shouldShowDrawer && (queryFields.length > 0 || (keywordSchema && keywordPlacement === 'query'))) ? (
                <>
                  {schema.query.applyMode !== 'change' ? <Button type="primary" aria-label={schema.query.applyMode === 'submit' ? '查询' : '应用'} disabled={!queryInteractionsEnabled} onClick={() => void submitFilterValues(undefined, 'quick')}>{schema.query.applyMode === 'submit' ? '查询' : '应用'}</Button> : null}
                  <Button aria-label="重置" disabled={!queryInteractionsEnabled} onClick={() => void resetQuery()}>重置</Button>
                </>
              ) : null}
            </Space>
          ) : null}
        />
      ) : null}
      {!lightFilterPresentation && !shouldShowDrawer && keywordPlacement === 'query' ? appliedFiltersSummary : null}
      <div className="sxw-list-schema-workbench__result-toolbar">
        <div className="sxw-list-schema-workbench__result-heading">
          {lightQueryBar}
          {!lightFilterPresentation && keywordPlacement === 'toolbar' ? keywordSearch : null}
          {hasSelectionActions ? (
          <Space size={8} wrap>
            <Typography.Text role="status" aria-live="polite">已选 {selectionState.selectedRowKeys.length} 项</Typography.Text>
            {visibleBatchActions.map((action) => (
              <Tooltip key={action.key} title={actionDisabled(action.actionKey) ? actionReason(action.actionKey) : undefined}>
                <span>
                  <Button
                    danger={action.danger}
                    disabled={actionDisabled(action.actionKey) || actionBusy || batchPreparationLoading}
                    loading={batchPreparationLoading || busyActionKey === action.actionKey}
                    icon={iconNode(action.iconKey)}
                    onClick={() => void beginBatchAction(action)}
                  >
                    {action.label}
                  </Button>
                </span>
              </Tooltip>
            ))}
            {lastBatchResult?.action.retryFailures && lastBatchResult.items.some((item) => item.outcome === 'failed' && item.retryable) && availableAction(lastBatchResult.action.actionKey) ? (
              <Tooltip title={actionDisabled(lastBatchResult.action.actionKey) ? actionReason(lastBatchResult.action.actionKey) : undefined}>
                <span>
                  <Button
                    disabled={actionDisabled(lastBatchResult.action.actionKey) || actionBusy || batchPreparationLoading || Boolean(pendingBatch)}
                    loading={busyActionKey === lastBatchResult.action.actionKey || batchPreparationLoading}
                    onClick={retryFailedBatchAction}
                  >重试失败项</Button>
                </span>
              </Tooltip>
            ) : null}
            <Button type="link" onClick={() => props.selectionController?.onChange({ selectedRowKeys: [], selectedRows: [], selectedRowsCoverage: 'all-selected' }, 'clear')}>清除选择</Button>
          </Space>
        ) : null}
        </div>
        {toolbarActions}
      </div>
      {!lightFilterPresentation && !shouldShowDrawer && keywordPlacement === 'toolbar' ? appliedFiltersSummary : null}
    </div>
  );

  const resultSummary = runtime.summary ?? (!requestMode && 'summary' in props ? props.summary : undefined);
  const resultError = requestMode ? runtime.error : ('error' in props ? props.error : undefined);
  const resultLoading = requestMode
    ? runtime.loading || (awaitingFirstResult && !resultError)
    : ('loading' in props ? Boolean(props.loading) : false);
  const resultTotal = requestMode ? runtime.total : ('total' in props ? props.total ?? resultData.length : resultData.length);
  const resultQueryIsStale = requestMode && runtime.loadedQueryKey !== undefined && runtime.loadedQueryKey !== stableSerialize(query);
  const currentQueryWasLoaded = !requestMode || runtime.loadedQueryKey === stableSerialize(query);
  const shouldShowEmpty = currentQueryWasLoaded && !resultLoading && !resultError;
  const staleResultLabel = schema.states?.staleResult?.label ?? '下面显示的是上一次成功查询的结果。';
  const defaultScopes = allowedScopeValues(schema);
  const nonDefaultScopeApplied = Object.entries(query.applied.scopes).some(([key, value]) => stableSerialize(value) !== stableSerialize(defaultScopes[key]));
  const appliedQueryActive = Boolean(query.applied.keyword || valuesAreApplied(query.applied.values as Record<string, unknown>) || nonDefaultScopeApplied);
  const emptyKind: EmptyStateSchema['kind'] = requestMode && resultData.length === 0 && runtime.emptyKind === 'not-configured'
    ? 'not-configured'
    : appliedQueryActive ? 'no-match' : 'no-data';
  const emptySchema = schema.states?.empty?.[emptyKind] ?? schema.states?.empty?.['filtered-or-empty'] ?? {
    kind: emptyKind,
    title: emptyKind === 'not-configured' ? '尚未配置' : appliedQueryActive ? '没有符合条件的记录' : '暂无数据',
  };
  const selection = props.selectionController;
  const rowSelection: TableProps<Row>['rowSelection'] = schema.selection && selection ? {
    type: schema.selection.type === 'radio' ? 'radio' : 'checkbox',
    selectedRowKeys: selection.selectedRowKeys as Key[],
    preserveSelectedRowKeys: schema.selection.preserveAcrossPages !== false,
    columnWidth: schema.selection.columnWidth,
    getCheckboxProps: (record) => {
      const state = selection.getRowState?.(getOriginalRow(record));
      return { disabled: state ? !state.selectable : false, title: state?.reason };
    },
    onChange: (selectedRowKeys, selectedRows, info) => {
      const previous = getSelectionState();
      const pageKeys = new Set(resultData.map((row) => getRowKey(schema, row)));
      const selectedKeySet = new Set(selectedRowKeys);
      const spansPages = selectedRowKeys.some((key) => !pageKeys.has(key));
      const coverage = selection.selectedRowsCoverage ?? (spansPages ? 'keys-only' : 'current-page-only');
      const rowsByKey = new Map<Key, Row>();
      if (coverage === 'all-selected') {
        for (const row of previous.selectedRows ?? []) {
          const key = getRowKey(schema, row);
          if (selectedKeySet.has(key) && !pageKeys.has(key)) rowsByKey.set(key, row);
        }
      }
      if (coverage !== 'keys-only') {
        for (const row of selectedRows.map(getOriginalRow)) {
          const key = getRowKey(schema, row);
          if (selectedKeySet.has(key)) rowsByKey.set(key, row);
        }
      }
      const nextRows = coverage === 'keys-only' ? undefined : [...rowsByKey.values()];
      const reason = info.type === 'all'
        ? 'all-visible'
        : info.type === 'none'
          ? 'clear'
          : info.type === 'multiple'
            ? 'page'
            : 'row';
      selection.onChange({ selectedRowKeys, selectedRows: nextRows, selectedRowsCoverage: coverage }, reason);
    },
  } : undefined;

  const currentPageRows = resultData;
  const summaryFields = (schema.table.summary?.currentPage?.fields ?? []).filter(
    (field) => isCapabilityVisible(field.visibleWhen, runtime.capabilities),
  );
  const summaryValues = summaryFields.map((field) => {
    const values = currentPageRows.map((row) => getPathValue(row, field.valueKey));
    let value: unknown;
    if (field.aggregate === 'count') value = values.filter((item) => !isMissingCellValue(item)).length;
    else {
      const numbers = values.map(parseFiniteNumber).filter((number): number is number => number !== undefined);
      if (!numbers.length) value = undefined;
      else if (field.aggregate === 'sum') value = numbers.reduce((sum, number) => sum + number, 0);
      else if (field.aggregate === 'min') value = Math.min(...numbers);
      else value = Math.max(...numbers);
    }
    return { ...field, value };
  });
  const resultSummaryFields = (schema.table.summary?.result?.fields ?? []).filter(
    (field) => isCapabilityVisible(field.visibleWhen, runtime.capabilities),
  );
  const renderedSummary = schema.table.summary?.rendererKey ? props.renderers?.summaries?.[schema.table.summary.rendererKey]?.({ rows: currentPageRows, result: resultSummary as Summary | undefined, capabilities: runtime.capabilities }) : null;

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
        if (current !== currentPagination.current) clearSelectionForPageChange();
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
      <Button disabled={cursorPage <= 1 || resultLoading || Boolean(runtime.error) || (runtime.previousCursor === undefined && cursorHistory.length === 0)} onClick={() => {
        const current = queryRef.current;
        if (current.pagination.mode !== 'cursor') return;
        const hasHistoryCursor = cursorHistory.length > 0;
        const cursor = runtime.previousCursor !== undefined
          ? runtime.previousCursor
          : cursorHistory[cursorHistory.length - 1];
        if (runtime.previousCursor === undefined && !hasHistoryCursor) return;
        void commitQuery(
          { ...current, pagination: { mode: 'cursor', cursor, direction: 'previous', pageSize: current.pagination.pageSize } },
          'pagination',
          undefined,
          { kind: 'previous' },
        );
      }}>上一页</Button>
      <Typography.Text>第 {cursorPage} 页</Typography.Text>
      <Button disabled={!runtime.nextCursor || resultLoading || Boolean(runtime.error)} onClick={() => {
        const cursor = runtime.nextCursor;
        if (!cursor) return;
        const current = queryRef.current;
        if (current.pagination.mode !== 'cursor') return;
        const currentCursor = current.pagination.cursor;
        const pageSize = current.pagination.pageSize;
        void commitQuery(
          { ...current, pagination: { mode: 'cursor', cursor, direction: 'next', pageSize } },
          'pagination',
          undefined,
          { kind: 'next', historyCursor: currentCursor },
        );
      }}>下一页</Button>
      {schema.pagination?.showSizeChanger !== false ? (
        <Segmented
          aria-label="每页记录数"
          value={query.pagination.pageSize}
          options={pageSizeOptions.map((value) => ({ label: `${value} 条`, value }))}
          onChange={(value) => handlePageSizeChange(Number(value))}
        />
      ) : null}
    </Space>
  ) : null;
  const renderPagination = (position: 'top' | 'bottom') => {
    const configured = schema.pagination?.position ?? 'bottom';
    if (!paginationEnabled || !(configured === 'both' || configured === position)) return null;
    return <div className={`sxw-list-schema-workbench__pagination sxw-list-schema-workbench__pagination--${position}`}>{query.pagination.mode === 'cursor' ? cursorPagination : offsetPagination}</div>;
  };

  const rowClickActionKey = schema.table.rowClickActionKey;
  const rowClickAvailability = rowClickActionKey ? actionAvailabilityFor(rowClickActionKey) : undefined;
  const rowClickCanRender = Boolean(rowClickActionKey && props.onRowAction && rowClickAvailability?.visible);
  const rowClickDisabled = Boolean(rowClickAvailability?.disabled || actionBusy);
  const rowClickDisabledReason = actionBusy
    ? '列表操作处理中。'
    : rowClickAvailability?.disabled
      ? rowClickAvailability.disabledReason ?? '此操作当前不可用。'
      : undefined;
  const onRow: TableProps<Row>['onRow'] = rowClickCanRender || schema.table.rowTone ? (row, index) => {
    const sourceRow = getOriginalRow(row);
    const tone = schema.table.rowTone?.(sourceRow, index ?? 0);
    const presentation: ReturnType<NonNullable<TableProps<Row>['onRow']>> & {
      'data-sxw-row-tone': typeof tone | 'default';
    } = { 'data-sxw-row-tone': tone ?? 'default' };
    if (!rowClickCanRender) return presentation;

    return {
      ...presentation,
      tabIndex: 0,
      'aria-disabled': rowClickDisabled || undefined,
      'aria-description': rowClickDisabledReason ? `此行操作暂不可用：${rowClickDisabledReason}` : '按 Enter 或空格键执行行操作。',
      title: rowClickDisabledReason,
      onClick: (event) => {
        const target = event.target as HTMLElement;
        const interactive = target.closest('a,button,input,textarea,select,[role="button"],[role="menuitem"],[role="combobox"],[role="checkbox"],[role="radio"],[role="switch"],[role="link"],[role="slider"],[contenteditable="true"],[tabindex]:not([tabindex="-1"])');
        if ((interactive && interactive !== event.currentTarget) || rowClickDisabled) return;
        void runRowAction(rowClickActionKey!, sourceRow, true);
      },
      onKeyDown: (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        const target = event.target as HTMLElement;
        const interactive = target.closest('a,button,input,textarea,select,[role="button"],[role="menuitem"],[role="combobox"],[role="checkbox"],[role="radio"],[role="switch"],[role="link"],[role="slider"],[contenteditable="true"],[tabindex]:not([tabindex="-1"])');
        if (interactive && interactive !== event.currentTarget) return;
        event.preventDefault();
        if (!rowClickDisabled) void runRowAction(rowClickActionKey!, sourceRow, true);
      },
      'data-sxw-row-action': 'true',
    };
  } : undefined;

  const tableExpandable: TableProps<Row>['expandable'] = schema.table.expandable || schema.table.defaultExpandAllRows ? {
    defaultExpandAllRows: schema.table.defaultExpandAllRows,
    ...(schema.table.expandable ? {
      rowExpandable: schema.table.expandable.rowExpandable
        ? (row: Row) => schema.table.expandable?.rowExpandable?.(getOriginalRow(row)) ?? false
        : undefined,
      expandedRowRender: (row: Row, index: number) => {
        const sourceRow = getOriginalRow(row);
        const rendererKey = schema.table.expandable?.rendererKey;
        if (rendererKey) return props.renderers?.expandedRows?.[rendererKey]?.({ row: sourceRow, index, capabilities: runtime.capabilities }) ?? null;
        const path = schema.table.expandable?.childrenField;
        const children = path ? getPathValue(sourceRow, String(path)) : undefined;
        return Array.isArray(children) ? <pre>{JSON.stringify(children, null, 2)}</pre> : null;
      },
    } : {}),
  } : undefined;
  const tableExpansionKey = !schema.table.defaultExpandAllRows
    ? 'tree-expansion-disabled'
    : treeExpansionInitialized ? 'tree-expanded-ready' : 'tree-expanded-pending';

  const emptyActionAvailability = emptySchema.actionKey ? actionAvailabilityFor(emptySchema.actionKey) : undefined;
  const emptyActionDisabledReason = emptyActionAvailability?.disabled ? emptyActionAvailability.disabledReason ?? '此操作当前不可用。' : undefined;
  const emptyAction = emptySchema.actionKey && emptySchema.actionLabel?.trim() && props.onAction && emptyActionAvailability?.visible === true ? (
    emptyActionDisabledReason ? (
      <Tooltip title={emptyActionDisabledReason}>
        <span role="button" aria-disabled="true" aria-label={`${emptySchema.actionLabel}，暂不可用：${emptyActionDisabledReason}`} tabIndex={0}>
          <Button aria-hidden="true" type="primary" disabled onClick={() => void runGenericAction(emptySchema.actionKey!)}>
            {emptySchema.actionLabel}
          </Button>
        </span>
      </Tooltip>
    ) : (
      <Button type="primary" onClick={() => void runGenericAction(emptySchema.actionKey!)}>
        {emptySchema.actionLabel}
      </Button>
    )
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
  const customEmptyRenderer = emptySchema.kind === 'custom' && emptySchema.rendererKey
    ? props.renderers?.emptyStates?.[emptySchema.rendererKey]
    : undefined;
  const customEmptyContent = customEmptyRenderer?.({ ...emptySchema, actionKey: undefined, actionLabel: undefined });
  const emptyContent = customEmptyRenderer && customEmptyContent !== undefined && customEmptyContent !== null
    ? <Space orientation="vertical" size={8} className="sxw-list-schema-workbench__custom-empty">{customEmptyContent}{emptyAction}</Space>
    : defaultEmptyContent;
  const accessibleEmptyContent = emptySchema.kind === 'no-match' || emptySchema.kind === 'not-configured'
    ? <div role="status" aria-live="polite">{emptyContent}</div>
    : emptyContent;
  const configuredRowKey = schema.rowKey;
  const tableRowKey = typeof configuredRowKey === 'function'
    ? (row: Row) => configuredRowKey(getOriginalRow(row))
    : configuredRowKey;
  const waitsForWidth = schema.table.virtual && scrollX === undefined && schema.table.resizableColumns;
  const waitsForHeight = schema.table.virtual && scrollY === undefined && schema.height === 'fill';
  const tableDiagnostics: ListSchemaDiagnostic[] = [];
  if (schema.table.virtual) {
    const isScrollDimension = (value: number | string | undefined) =>
      typeof value === 'number' && Number.isFinite(value) && value > 0;
    if (!isScrollDimension(scrollX) && !waitsForWidth) {
      tableDiagnostics.push({ severity: 'error', code: 'virtual-table-invalid-scroll-x', path: 'table.scroll.x', message: '虚拟表格需要大于 0 的数字滚动宽度，或可计算的可调整列宽。' });
    }
    if (!isScrollDimension(scrollY) && !waitsForHeight) {
      tableDiagnostics.push({ severity: 'error', code: 'virtual-table-invalid-scroll-y', path: 'table.scroll.y', message: '虚拟表格需要大于 0 的数字滚动高度，或可测量的 fill 容器。' });
    }
  }
  if (schema.table.expandable && hasTreeRowsInData) {
    tableDiagnostics.push({ severity: 'error', code: 'tree-with-expanded-row-detail', path: 'table.expandable', message: '不能在同一表格同时展开树形子行与详情；请保留一种展开方式。' });
  }
  const runtimeDiagnostics = [...tableDiagnostics];
  if (
    schema.table.virtual &&
    hasTreeRowsInData &&
    !diagnostics.some((issue) => issue.code === 'unverified-virtual-table-combination')
  ) {
    runtimeDiagnostics.push({
      severity: 'warning',
      code: 'unverified-virtual-table-combination',
      path: 'table.virtual',
      message: '当前数据包含树形行；虚拟列表与树形行的组合尚未完成交叉验收。',
    });
  }
  const visibleDiagnostics = runtimeDiagnostics.length ? [...diagnostics, ...runtimeDiagnostics] : diagnostics;
  const diagnosticsKey = stableSerialize(visibleDiagnostics);
  const lastReportedDiagnosticsRef = useRef<{ key: string; callback: typeof props.onSchemaDiagnostic } | undefined>(undefined);
  useEffect(() => {
    const callback = props.onSchemaDiagnostic;
    if (!callback) return;
    const last = lastReportedDiagnosticsRef.current;
    if (last?.key === diagnosticsKey && last.callback === callback) return;
    lastReportedDiagnosticsRef.current = { key: diagnosticsKey, callback };
    callback(visibleDiagnostics);
  }, [diagnosticsKey, props.onSchemaDiagnostic, visibleDiagnostics]);
  const schemaErrors = visibleDiagnostics.filter((issue) => issue.severity === 'error');
  const schemaWarnings = visibleDiagnostics.filter((issue) => issue.severity === 'warning');
  const refreshActionKey = resultQueryIsStale ? schema.states?.staleResult?.refreshActionKey : undefined;
  const retryActionKey = refreshActionKey ?? schema.states?.requestError?.retryActionKey;
  const pendingCursorRetry = Boolean(pendingCursorPageRequestRef.current);
  const retryActionAvailability = retryActionKey ? actionAvailabilityFor(retryActionKey) : undefined;
  const pendingBatchAvailability = pendingBatch ? actionAvailabilityFor(pendingBatch.action.actionKey) : undefined;
  const canRenderStateAction = pendingCursorRetry
    ? canRefresh
    : retryActionKey
      ? retryActionAvailability?.visible === true
      : canRefresh;
  const canRunStateAction = pendingCursorRetry
    ? canRefresh
    : retryActionKey
      ? hasActionHandler && retryActionAvailability?.visible === true && !retryActionAvailability.disabled
      : canRefresh;
  const stateActionDisabledReason = retryActionAvailability?.disabled
    ? retryActionAvailability.disabledReason ?? '此操作当前不可用。'
    : retryActionKey && !hasActionHandler ? '此重试操作尚未接入。' : undefined;
  const runStateRefresh = () => {
    if (pendingCursorRetry) {
      void handleRefresh();
      return;
    }
    if (retryActionKey) {
      if (canRunStateAction) void runGenericAction(retryActionKey);
      return;
    }
    if (canRefresh) void handleRefresh();
  };
  const requestError = resultError ? (
    <Alert
      className="sxw-list-schema-workbench__request-error"
      type="error"
      showIcon
      role="alert"
      title={schema.states?.requestError?.title ?? '列表加载失败'}
      description={(
        <Space orientation="vertical" size={2}>
          <Typography.Text>{getRequestErrorMessage(resultError)}</Typography.Text>
          {resultQueryIsStale ? <Typography.Text type="secondary">{staleResultLabel}</Typography.Text> : null}
        </Space>
      )}
      action={canRenderStateAction ? (
        stateActionDisabledReason ? (
          <Tooltip title={stateActionDisabledReason}>
            <span role="button" aria-disabled="true" aria-label={`${schema.states?.requestError?.retryLabel ?? '重试'}，暂不可用：${stateActionDisabledReason}`} tabIndex={0}>
              <Button aria-hidden="true" size="small" disabled={!canRunStateAction} aria-label={schema.states?.requestError?.retryLabel ?? '重试'} onClick={runStateRefresh}>
                {schema.states?.requestError?.retryLabel ?? '重试'}
              </Button>
            </span>
          </Tooltip>
        ) : (
          <Button size="small" disabled={!canRunStateAction} aria-label={schema.states?.requestError?.retryLabel ?? '重试'} onClick={runStateRefresh}>
            {schema.states?.requestError?.retryLabel ?? '重试'}
          </Button>
        )
      ) : undefined}
    />
  ) : null;
  const batchResultSummary = lastBatchResult ? {
    succeeded: lastBatchResult.items.filter((item) => item.outcome === 'succeeded').length,
    failed: lastBatchResult.items.filter((item) => item.outcome === 'failed').length,
    skipped: lastBatchResult.items.filter((item) => item.outcome === 'skipped').length,
  } : undefined;

  const tableNode = tableDiagnostics.length ? null : waitsForWidth || waitsForHeight ? (
    <div className={FILL_TABLE_CLASSES.root} role="status" aria-busy="true">
      正在测量表格尺寸；若持续等待，请检查容器高度与可见列。
    </div>
  ) : (
    <>
      <div
        ref={tableWrapRef}
        className="sxw-list-schema-workbench__table-wrap"
      >
        <Table<Row>
          key={tableExpansionKey}
          rowKey={tableRowKey as any}
          columns={finalColumns}
          dataSource={tableData as Row[]}
          loading={resultLoading ? { spinning: true, delay: schema.states?.loading?.delayMs ?? 150, description: schema.states?.loading?.label } : false}
          size={effectiveDensity === 'compact' ? 'small' : effectiveDensity === 'comfortable' ? 'large' : 'middle'}
          rowSelection={rowSelection}
          pagination={false}
          onChange={handleTableChange}
          onRow={onRow as any}
          components={schema.table.resizableColumns ? resizable.components : undefined}
          scroll={{ ...schema.table.scroll, x: scrollX, y: scrollY }}
          sticky={schema.table.stickyHeader}
          virtual={schema.table.virtual}
          bordered={schema.table.bordered ?? true}
          showHeader={awaitingFirstResult ? false : schema.table.showHeader}
          tableLayout={schema.table.tableLayout}
          childrenColumnName={effectiveChildrenColumnName}
          expandable={tableExpandable}
          locale={{ emptyText: shouldShowEmpty ? accessibleEmptyContent : null }}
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
        <div className="sxw-list-schema-workbench__summary" role="group" aria-label="列表汇总">
          {summaryValues.length ? <Typography.Text type="secondary">{schema.table.summary?.currentPage?.label ?? (query.pagination.mode === 'none' ? '结果合计' : '当前页合计')}</Typography.Text> : null}
          {summaryValues.map((item) => (
            <span key={item.key}>
              <Typography.Text type="secondary">{item.label}：</Typography.Text>
              {item.value === undefined
                ? item.formatOptions?.emptyText ?? '—'
                : formatCellValue(item.value, currentPageRows[0] ?? ({} as Row), item.format, item.formatOptions)}
            </span>
          ))}
          {resultSummaryFields.length && schema.table.summary?.result?.label ? <Typography.Text type="secondary">{schema.table.summary.result.label}</Typography.Text> : null}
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
      {awaitingFirstResult || tableDiagnostics.length || waitsForWidth || waitsForHeight ? null : renderPagination('bottom')}
    </>
  );

  useImperativeHandle(props.ref, () => ({
    refresh: handleRefresh,
    submitQuery: submitFilterValues,
    resetQuery,
    getAppliedQuery: () => queryRef.current,
    clearSelection: () => propsRef.current.selectionController?.onChange({ selectedRowKeys: [], selectedRows: [], selectedRowsCoverage: 'all-selected' }, 'clear'),
    focusFilter: (fieldKey) => {
      const field = queryFields.find((item) => item.key === fieldKey);
      if (!field || field.filter?.visibleWhen?.(form.getFieldsValue(true) as Readonly<FilterValues>) === false) return;
      if (quickFields.some((item) => item.key === fieldKey)) {
        setPendingFilterFocus({ fieldKey, placement: 'quick' });
        return;
      }
      if (!advancedFields.some((item) => item.key === fieldKey) && !drawerFields.some((item) => item.key === fieldKey)) return;
      setFilterSearch('');
      setFilterOpen(true);
      setPendingFilterFocus({ fieldKey, placement: 'advanced' });
    },
  }), [advancedFields, drawerFields, form, handleRefresh, quickFields, queryFieldId, queryFields, resetQuery, submitFilterValues]);

  return (
    <Form form={form} initialValues={query.applied.values as FilterValues} component={false} layout="vertical" onValuesChange={onFilterValuesChange} onFinish={(values) => void submitFilterValues(values as FilterValues)}>
      <ListScreenContainer
        as={props.as ?? 'section'}
        frame={schema.layout === 'embedded' ? 'none' : 'inherit'}
        inlineInset={schema.layout !== 'embedded'}
        fill={schema.height === 'fill'}
        toolbar={listToolbar}
        style={schema.layout === 'embedded' ? { backgroundColor: 'transparent' } : undefined}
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
            {schemaErrors.length ? <Alert type="error" showIcon role="alert" title="列表配置存在问题" description={schemaErrors.map((issue) => `${issue.path}：${issue.message}`).join('；')} /> : null}
            {schemaWarnings.length ? <Alert type="warning" showIcon role="status" title="列表配置提醒" description={schemaWarnings.map((issue) => `${issue.path}：${issue.message}`).join('；')} /> : null}
            {requestError}
            {notice ? <Alert type={notice.type} role={notice.type === 'error' ? 'alert' : 'status'} aria-live={notice.type === 'error' ? 'assertive' : 'polite'} showIcon closable onClose={() => setNotice(undefined)} title={notice.message} /> : null}
            {lastBatchResult && batchResultSummary ? (
              <details className="sxw-list-schema-workbench__batch-result" aria-label="批量操作逐项结果">
                <summary>
                  {lastBatchResult.action.label}：成功 {batchResultSummary.succeeded} 项，失败 {batchResultSummary.failed} 项，跳过 {batchResultSummary.skipped} 项（查看逐项结果）
                </summary>
                <ul>
                  {lastBatchResult.items.map((item) => {
                    const preparationItem = lastBatchResult.preparation?.items?.find((candidate) => Object.is(candidate.rowKey, item.rowKey));
                    const outcomeLabel = item.outcome === 'succeeded' ? '成功' : item.outcome === 'failed' ? '失败' : '跳过';
                    const outcomeTone = item.outcome === 'succeeded' ? 'success' : item.outcome === 'failed' ? 'error' : 'default';
                    return (
                      <li key={String(item.rowKey)}>
                        <Tag color={outcomeTone}>{outcomeLabel}</Tag>
                        <Typography.Text>{preparationItem?.label ?? String(item.rowKey)}</Typography.Text>
                        {item.message ? <Typography.Text type="secondary">{item.message}</Typography.Text> : null}
                      </li>
                    );
                  })}
                </ul>
              </details>
            ) : null}
            {awaitingFirstResult || tableDiagnostics.length || waitsForWidth || waitsForHeight ? null : renderPagination('top')}
            <div className="sxw-list-schema-workbench__table-region">{tableNode}</div>
          </div>
        </div>
      </ListScreenContainer>

      {shouldShowDrawer ? (
        <Drawer
          title={<Space><span>{filterDrawerActionLabel}</span>{activeDrawerFilterCount ? <Tag color="blue">已应用 {activeDrawerFilterCount} 项</Tag> : null}</Space>}
          size={`min(${filterDrawerWidth}px, 100dvw)`}
          className="sxw-list-schema-workbench__filter-drawer"
          open={filterOpen}
          forceRender
          onClose={closeFilterDrawer}
          destroyOnHidden={false}
          footer={<div className="sxw-list-schema-workbench__drawer-footer"><Space><Button disabled={!queryInteractionsEnabled} onClick={async () => {
            await resetQuery();
            if (statusScope) setStatusScopeDraft(queryRef.current.applied.scopes[statusScope.key] ?? statusScopeDefaultValue);
          }}>重置</Button><Button onClick={closeFilterDrawer}>取消</Button><Button type="primary" loading={resultLoading} disabled={!queryInteractionsEnabled} onClick={() => void submitFilterValues(undefined, 'advanced', undefined, statusScopeInDrawer ? statusScopeDraft ?? currentStatusScopeValue : undefined)}>{lightFilterPresentation ? '应用' : '查询'}</Button></Space></div>}
        >
          <div className="sxw-list-schema-workbench__drawer-content">
            {appliedFiltersSummary}
            {statusScopeInDrawer && statusScope ? (
              <div className="sxw-list-schema-workbench__drawer-status-scope" role="group" aria-label={statusScope.ariaLabel}>
                <Typography.Text strong>状态</Typography.Text>
                <StatusTabs
                  ariaLabel={statusScope.ariaLabel}
                  items={statusTabItems.map((item, index) => ({ key: String(index), label: item.label, count: item.count, disabled: item.disabled || !queryInteractionsEnabled }))}
                  value={optionKey(statusTabItems, statusScopeDraft ?? currentStatusScopeValue)}
                  onChange={(index) => setStatusScopeDraft(statusTabItems[Number(index)]?.value)}
                  size="middle"
                />
              </div>
            ) : null}
            {useFilterSearch ? (
              <div className="sxw-list-schema-workbench__filter-search">
                <ListKeywordSearch
                  ariaLabel={
                    typeof schema.query?.searchable === 'object'
                      ? schema.query.searchable.ariaLabel ?? '搜索筛选字段'
                      : '搜索筛选字段'
                  }
                  placeholder={
                    typeof schema.query?.searchable === 'object'
                      ? schema.query.searchable.placeholder ?? '搜索字段名称'
                      : '搜索字段名称'
                  }
                  value={filterSearch}
                  onChange={(event) => setFilterSearch(event.target.value)}
                  onSearch={(value) => setFilterSearch(value)}
                />
              </div>
            ) : null}
            {filterGroups.length > 0 ? <Segmented aria-label="跳转到筛选分组" options={advancedGroupedFields.flatMap((group) => group.label ? [{ label: group.label, value: group.key }] : [])} onChange={(value) => focusFilterGroup(String(value))} /> : null}
            {advancedGroupedFields.length ? advancedGroupedFields.map((group) => (
              <section key={group.key} id={group.label ? groupId(group.key) : undefined} tabIndex={-1} className="sxw-list-schema-workbench__filter-group" aria-label={group.label}>
                {group.label ? <Typography.Title level={5}>{group.label}</Typography.Title> : null}
                <div className="sxw-list-schema-workbench__filter-grid" style={{ gridTemplateColumns: `repeat(${filterGridColumns}, minmax(0, 1fr))` }}>
                  {group.fields.map((field) => getFilterElement(field, 'advanced'))}
                </div>
              </section>
            )) : statusScopeInDrawer ? null : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="没有匹配的筛选字段" />}
          </div>
        </Drawer>
      ) : null}

      {facet && (facetCompact || facet.placement === 'drawer') ? <Drawer title={facet.label} placement="left" size={300} open={facetOpen} onClose={() => setFacetOpen(false)}>{renderFacet}</Drawer> : null}

      {schema.table.columnSettings || schema.toolbar?.controls?.includes('columnSettings') ? (
        <ColumnSettingsDrawer
          open={columnSettingsOpen}
          columns={fieldsForColumnSettings}
          orderable={schema.table.columnState?.orderable ?? false}
          onClose={() => setColumnSettingsOpen(false)}
          onColumnsChange={handleColumnsChange}
          onReset={!props.preferences || props.preferences.onReset || activeViewOwnsColumns || activeViewOwnsDensity ? () => void resetColumnPreferences() : undefined}
          resetLabel={activeViewOwnsColumns || activeViewOwnsDensity ? '恢复当前视图默认' : '恢复列与密度默认'}
        />
      ) : null}

      <Modal
        title={pendingBatch?.preparation?.title ?? '确认批量操作'}
        open={Boolean(pendingBatch)}
        onCancel={() => { setPendingBatch(undefined); setPendingBatchError(undefined); }}
        confirmLoading={actionBusy}
        onOk={() => pendingBatch && void executeBatchAction(pendingBatch.action, pendingBatch.context)}
        okButtonProps={{
          disabled: !pendingBatch || pendingBatchAvailability?.visible !== true || Boolean(pendingBatchAvailability?.disabled),
        }}
        okText="确认执行"
        cancelText="取消"
      >
        {pendingBatch ? <div className="sxw-list-schema-workbench__batch-preparation">
          {pendingBatchError ? <Alert type="warning" showIcon role="alert" title={pendingBatchError} /> : null}
          {pendingBatch.preparation?.description ? <Typography.Paragraph>{pendingBatch.preparation.description}</Typography.Paragraph> : null}
          <Typography.Text>共影响 {pendingBatch.preparation?.affectedCount ?? pendingBatch.selection.selectedRowKeys.length} 项。</Typography.Text>
          {pendingBatch.preparation?.items?.length ? <div className="sxw-list-schema-workbench__batch-items">{pendingBatch.preparation.items.map((item) => <div key={String(item.rowKey)}><Tag color={item.status === 'ready' ? 'success' : item.status === 'blocked' ? 'error' : 'default'}>{item.status === 'ready' ? '可执行' : item.status === 'blocked' ? '受阻' : '跳过'}</Tag><Typography.Text>{item.label}</Typography.Text>{item.reason ? <Typography.Text type="secondary">{item.reason}</Typography.Text> : null}{item.details?.map((detail) => <Typography.Text key={detail.label} type="secondary">{detail.label}：{detail.value}</Typography.Text>)}</div>)}</div> : null}
        </div> : null}
      </Modal>
    </Form>
  );
}

function getRowKey<Row extends object, Values extends object, Summary>(schema: ListSchema<Row, Values, Summary, any, any, any>, row: Row): Key {
  return typeof schema.rowKey === 'function' ? schema.rowKey(row) : getPathValue(row, String(schema.rowKey)) as Key;
}
