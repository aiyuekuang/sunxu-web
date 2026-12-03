import type {
  BusinessInvoiceDetailLedgerFilters,
  BusinessInvoiceDetailLedgerSavedViewCodec,
  BusinessInvoiceDetailLedgerSavedViewConfig,
} from './business-invoice-detail-ledger-protable-types';
import {
  BUSINESS_INVOICE_DETAIL_LEDGER_SAVED_VIEW_SCHEMA_VERSION,
} from './business-invoice-detail-ledger-protable-types';
import type {
  BusinessInvoiceMatchStatus,
  BusinessInvoiceSourceMode,
} from './business-invoice-detail-ledger-types';
import type {
  BusinessInvoiceCategory,
  BusinessInvoiceMode,
  BusinessInvoiceStatus,
} from './business-invoice-types';
import type { ListSort, SavedViewSnapshot } from '../../../components/listSchema.types';
import {
  BUSINESS_INVOICE_DETAIL_LEDGER_DEFAULT_SORT,
  createBusinessInvoiceDetailLedgerSortPolicy,
} from './business-invoice-detail-ledger-sort-policy';

const STATUS_VALUES = new Set<BusinessInvoiceStatus>(['draft', 'confirmed', 'cancelled']);
const CATEGORY_VALUES = new Set<BusinessInvoiceCategory>(['blue', 'red']);
const SOURCE_MODE_VALUES = new Set<BusinessInvoiceSourceMode>([
  'standard',
  'opening_unmatched',
  'pre_invoice',
]);
const MATCH_STATUS_VALUES = new Set<BusinessInvoiceMatchStatus>([
  'not_applicable',
  'unmatched',
  'partial_matched',
  'matched',
]);
const NATIVE_FIXED_VALUES = new Set(['start', 'end', false]);

type InvoiceSnapshot = SavedViewSnapshot<BusinessInvoiceDetailLedgerFilters>;
type NativeColumn = NonNullable<InvoiceSnapshot['columns']>[number];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function readText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim();
  return normalized || undefined;
}

function readEnum<Value extends string>(
  value: unknown,
  allowedValues: ReadonlySet<Value>,
): Value | undefined {
  const normalized = readText(value);
  return normalized && allowedValues.has(normalized as Value)
    ? normalized as Value
    : undefined;
}

function readStatus(value: unknown): BusinessInvoiceDetailLedgerFilters['status'] {
  if (Array.isArray(value)) {
    const values = [...new Set(value
      .map((item) => readEnum(item, STATUS_VALUES))
      .filter((item): item is BusinessInvoiceStatus => item !== undefined))];
    return values.length > 0 ? values : undefined;
  }
  return readEnum(value, STATUS_VALUES);
}

function readDate(value: unknown): string | undefined {
  const normalized = readText(value);
  if (!normalized || !/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return undefined;
  const timestamp = Date.parse(`${normalized}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === normalized
    ? normalized
    : undefined;
}

function readDateRange(value: unknown): readonly [string, string] | undefined {
  if (!Array.isArray(value) || value.length !== 2) return undefined;
  const start = readDate(value[0]);
  const end = readDate(value[1]);
  return start !== undefined && end !== undefined ? [start, end] : undefined;
}

function readFilters(
  value: unknown,
  mode: BusinessInvoiceMode,
): BusinessInvoiceDetailLedgerFilters | undefined {
  if (!isRecord(value)) return undefined;
  const filters: BusinessInvoiceDetailLedgerFilters = {};
  const status = readStatus(value.status ?? value.statuses);
  if (status !== undefined) filters.status = status;

  const partnerKey = mode === 'purchase' ? 'supplierId' : 'customerId';
  const partnerId = readText(value[partnerKey]);
  if (partnerId !== undefined) filters[partnerKey] = partnerId;

  const category = readEnum(value.category, CATEGORY_VALUES);
  if (category !== undefined) filters.category = category;
  const sourceMode = readEnum(value.sourceMode, SOURCE_MODE_VALUES);
  if (sourceMode !== undefined) filters.sourceMode = sourceMode;
  const matchStatus = readEnum(value.matchStatus, MATCH_STATUS_VALUES);
  if (matchStatus !== undefined) filters.matchStatus = matchStatus;
  for (const key of ['materialId', 'itemCode'] as const) {
    const filterValue = readText(value[key]);
    if (filterValue !== undefined) filters[key] = filterValue;
  }

  const dateRange = readDateRange(value.dateRange);
  if (dateRange !== undefined) filters.dateRange = dateRange;
  return Object.keys(filters).length > 0 ? filters : undefined;
}

function fallbackSort(): ListSort[] {
  return [{ ...BUSINESS_INVOICE_DETAIL_LEDGER_DEFAULT_SORT }];
}

function readSort(
  field: unknown,
  direction: unknown,
  allowedFields: ReadonlySet<string>,
): ListSort[] {
  const fieldKey = readText(field);
  if (
    !fieldKey ||
    !allowedFields.has(fieldKey) ||
    (direction !== 'ascend' && direction !== 'descend')
  ) {
    return fallbackSort();
  }
  return [{ fieldKey, sortKey: fieldKey, direction }];
}

function readNativeSort(value: unknown, allowedFields: ReadonlySet<string>): ListSort[] {
  if (!Array.isArray(value) || value.length === 0 || !isRecord(value[0])) {
    return fallbackSort();
  }
  const sort = value[0];
  const fieldKey = readText(sort.fieldKey);
  if (sort.sortKey !== undefined && sort.sortKey !== fieldKey) return fallbackSort();
  const normalized = readSort(fieldKey, sort.direction, allowedFields);
  if (
    typeof sort.priority === 'number' &&
    Number.isInteger(sort.priority) &&
    sort.priority >= 1 &&
    sort.priority <= 100
  ) {
    normalized[0].priority = sort.priority;
  }
  return normalized;
}

function readColumnState(
  fieldKey: unknown,
  rawState: Record<string, unknown>,
): NativeColumn | undefined {
  const normalizedFieldKey = readText(fieldKey);
  if (!normalizedFieldKey) return undefined;
  const column: {
    fieldKey: string;
    visible?: boolean;
    order?: number;
    width?: number;
    fixed?: 'start' | 'end' | false;
  } = { fieldKey: normalizedFieldKey };

  if (typeof rawState.visible === 'boolean') column.visible = rawState.visible;
  if (typeof rawState.order === 'number' && Number.isInteger(rawState.order) && rawState.order >= 0) {
    column.order = rawState.order;
  }
  if (
    typeof rawState.width === 'number' &&
    Number.isInteger(rawState.width) &&
    rawState.width >= 48 &&
    rawState.width <= 800
  ) {
    column.width = rawState.width;
  }
  if (NATIVE_FIXED_VALUES.has(rawState.fixed as string | boolean)) {
    column.fixed = rawState.fixed as NativeColumn['fixed'];
  }
  return column;
}

function readNativeColumns(value: unknown): NativeColumn[] {
  if (!Array.isArray(value)) return [];
  const columns: NativeColumn[] = [];
  const seen = new Set<string>();
  for (const rawColumn of value) {
    if (!isRecord(rawColumn)) continue;
    const column = readColumnState(rawColumn.fieldKey, rawColumn);
    if (!column || seen.has(column.fieldKey)) continue;
    seen.add(column.fieldKey);
    columns.push(column);
  }
  return columns;
}

function readSnapshotColumns(columns: InvoiceSnapshot['columns']): NativeColumn[] {
  const result: NativeColumn[] = [];
  const seen = new Set<string>();
  for (const rawColumn of columns ?? []) {
    const column = readColumnState(rawColumn.fieldKey, {
      visible: rawColumn.visible,
      order: rawColumn.order,
      width: rawColumn.width,
      fixed: rawColumn.fixed,
    });
    if (!column || seen.has(column.fieldKey)) continue;
    seen.add(column.fieldKey);
    result.push(column);
  }
  return result;
}

function emptySnapshot(): InvoiceSnapshot {
  return {
    schemaVersion: BUSINESS_INVOICE_DETAIL_LEDGER_SAVED_VIEW_SCHEMA_VERSION,
    filters: {},
    sort: fallbackSort(),
    columns: [],
  };
}

/** Reads and writes the existing resource as a native v2 ProTableSun snapshot. */
export function createBusinessInvoiceDetailLedgerSavedViewCodec(
  input: { mode: BusinessInvoiceMode; serverSortFields: readonly string[] },
): BusinessInvoiceDetailLedgerSavedViewCodec<BusinessInvoiceDetailLedgerSavedViewConfig> {
  const sortPolicy = createBusinessInvoiceDetailLedgerSortPolicy(input.serverSortFields);
  const allowedFields = sortPolicy.allowedFields;

  return {
    mode: input.mode,
    schemaVersion: BUSINESS_INVOICE_DETAIL_LEDGER_SAVED_VIEW_SCHEMA_VERSION,
    serverSortFields: [...allowedFields],
    fromConfig(config) {
      if (
        !isRecord(config) ||
        config.schemaVersion !== BUSINESS_INVOICE_DETAIL_LEDGER_SAVED_VIEW_SCHEMA_VERSION
      ) {
        return emptySnapshot();
      }

      const snapshot = emptySnapshot();
      const filters = readFilters(config.filters, input.mode);
      if (filters) snapshot.filters = filters;
      snapshot.sort = readNativeSort(config.sort, allowedFields);
      snapshot.columns = readNativeColumns(config.columns);
      return snapshot;
    },
    toConfig(snapshot) {
      const values = snapshot.filters ?? {};
      const filters: BusinessInvoiceDetailLedgerFilters = {};
      const status = readStatus(values.status);
      if (status !== undefined) filters.status = status;

      const partnerKey = input.mode === 'purchase' ? 'supplierId' : 'customerId';
      const partnerId = readText(values[partnerKey]);
      if (partnerId !== undefined) filters[partnerKey] = partnerId;
      const category = readEnum(values.category, CATEGORY_VALUES);
      if (category !== undefined) filters.category = category;
      const sourceMode = readEnum(values.sourceMode, SOURCE_MODE_VALUES);
      if (sourceMode !== undefined) filters.sourceMode = sourceMode;
      const matchStatus = readEnum(values.matchStatus, MATCH_STATUS_VALUES);
      if (matchStatus !== undefined) filters.matchStatus = matchStatus;
      for (const key of ['materialId', 'itemCode'] as const) {
        const filterValue = readText(values[key]);
        if (filterValue !== undefined) filters[key] = filterValue;
      }
      const dateRange = readDateRange(values.dateRange);
      if (dateRange !== undefined) filters.dateRange = dateRange;

      return {
        schemaVersion: BUSINESS_INVOICE_DETAIL_LEDGER_SAVED_VIEW_SCHEMA_VERSION,
        filters,
        sort: readNativeSort(snapshot.sort, allowedFields),
        columns: readSnapshotColumns(snapshot.columns),
      } satisfies BusinessInvoiceDetailLedgerSavedViewConfig;
    },
  };
}
