import type {
  BusinessInvoiceDetailLedgerFilters,
  BusinessInvoiceDetailLedgerSavedViewConfig,
  BusinessInvoiceDetailLedgerSavedColumn,
  BusinessInvoiceDetailLedgerSavedViewCodec,
} from './business-invoice-detail-ledger-protable-types';
import type { BusinessInvoiceMatchStatus } from './business-invoice-detail-ledger-types';
import type {
  BusinessInvoiceCategory,
  BusinessInvoiceMode,
  BusinessInvoiceStatus,
} from './business-invoice-types';
import type { SavedViewSnapshot } from '../../../components/listSchema.types';
import {
  BUSINESS_INVOICE_DETAIL_LEDGER_DEFAULT_SORT,
  createBusinessInvoiceDetailLedgerSortPolicy,
} from './business-invoice-detail-ledger-sort-policy';

const SAVED_VIEW_SCHEMA_VERSION = 'business-invoice-detail-ledger-v1';
const STATUS_VALUES = new Set<BusinessInvoiceStatus>(['draft', 'confirmed', 'cancelled']);
const CATEGORY_VALUES = new Set<BusinessInvoiceCategory>(['blue', 'red']);
const MATCH_STATUS_VALUES = new Set<BusinessInvoiceMatchStatus>([
  'not_applicable',
  'unmatched',
  'partial_matched',
  'matched',
]);

type ConfigSort = { field: string; order: 'ascend' | 'descend' };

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

function readConfigStatus(
  filters: Record<string, unknown>,
): BusinessInvoiceDetailLedgerFilters['status'] {
  const statuses = readText(filters.statuses);
  if (statuses !== undefined) {
    const values = [...new Set(statuses.split(',')
      .map((value) => readEnum(value, STATUS_VALUES))
      .filter((value): value is BusinessInvoiceStatus => value !== undefined))];
    return values.length > 0 ? values : undefined;
  }
  return readEnum(filters.status, STATUS_VALUES);
}

function readConfigSort(
  value: unknown,
  allowedSortFields: ReadonlySet<string>,
): ConfigSort {
  const fallback = {
    field: BUSINESS_INVOICE_DETAIL_LEDGER_DEFAULT_SORT.sortKey,
    order: BUSINESS_INVOICE_DETAIL_LEDGER_DEFAULT_SORT.direction,
  };
  if (!isRecord(value)) return fallback;
  const field = readText(value.field);
  const order = value.order;
  if (
    !field ||
    !allowedSortFields.has(field) ||
    (order !== 'ascend' && order !== 'descend')
  ) {
    return fallback;
  }
  return { field, order };
}

function readConfigColumns(
  value: unknown,
): SavedViewSnapshot<BusinessInvoiceDetailLedgerFilters>['columns'] {
  if (!isRecord(value)) return [];
  const columns: NonNullable<
    SavedViewSnapshot<BusinessInvoiceDetailLedgerFilters>['columns']
  >[number][] = [];
  for (const [fieldKey, rawState] of Object.entries(value)) {
    if (!fieldKey.trim() || !isRecord(rawState)) continue;
    const column: {
      fieldKey: string;
      visible?: boolean;
      order?: number;
      fixed?: 'start' | 'end' | false;
    } = { fieldKey };
    if (typeof rawState.show === 'boolean') column.visible = rawState.show;
    if (
      typeof rawState.order === 'number' &&
      Number.isInteger(rawState.order) &&
      rawState.order >= 0
    ) {
      column.order = rawState.order;
    }
    if (rawState.fixed === 'left') column.fixed = 'start';
    else if (rawState.fixed === 'right') column.fixed = 'end';
    if (Object.keys(column).length > 1) columns.push(column);
  }
  return columns;
}

function readSnapshotColumns(
  columns: SavedViewSnapshot<BusinessInvoiceDetailLedgerFilters>['columns'],
): Record<string, BusinessInvoiceDetailLedgerSavedColumn> {
  const result: Record<string, BusinessInvoiceDetailLedgerSavedColumn> = {};
  for (const column of columns ?? []) {
    if (!column.fieldKey.trim()) continue;
    const state: BusinessInvoiceDetailLedgerSavedColumn = {};
    if (typeof column.visible === 'boolean') state.show = column.visible;
    if (
      typeof column.order === 'number' &&
      Number.isInteger(column.order) &&
      column.order >= 0
    ) {
      state.order = column.order;
    }
    if (column.fixed === 'start') state.fixed = 'left';
    else if (column.fixed === 'end') state.fixed = 'right';
    if (Object.keys(state).length > 0) result[column.fieldKey] = state;
  }
  return result;
}

function readStringFilter(value: unknown): string | undefined {
  return readText(value);
}

function readCategory(value: unknown): BusinessInvoiceCategory | undefined {
  return readEnum(value, CATEGORY_VALUES);
}

function readMatchStatus(value: unknown): BusinessInvoiceMatchStatus | undefined {
  return readEnum(value, MATCH_STATUS_VALUES);
}

function readDate(value: unknown): string | undefined {
  const normalized = readText(value);
  if (!normalized || !/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return undefined;
  const timestamp = Date.parse(`${normalized}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === normalized
    ? normalized
    : undefined;
}

/** Converts the established mode-specific view payload to and from ProTableSun snapshots. */
export function createBusinessInvoiceDetailLedgerSavedViewCodec(input: {
  mode: BusinessInvoiceMode;
  serverSortFields: readonly string[];
}): BusinessInvoiceDetailLedgerSavedViewCodec<BusinessInvoiceDetailLedgerSavedViewConfig> {
  const sortPolicy = createBusinessInvoiceDetailLedgerSortPolicy(input.serverSortFields);
  const { allowedFields } = sortPolicy;

  return {
    mode: input.mode,
    schemaVersion: SAVED_VIEW_SCHEMA_VERSION,
    serverSortFields: [...allowedFields],
    fromConfig(config) {
      const record = isRecord(config) ? config : {};
      const configFilters = isRecord(record.filters) ? record.filters : {};
      const filters: BusinessInvoiceDetailLedgerFilters = {};
      const status = readConfigStatus(configFilters);
      if (status !== undefined) filters.status = status;

      const partnerKey = input.mode === 'purchase' ? 'supplierId' : 'customerId';
      const partnerId = readStringFilter(configFilters[partnerKey]);
      if (partnerId !== undefined) filters[partnerKey] = partnerId;

      const category = readCategory(configFilters.category);
      if (category !== undefined) filters.category = category;
      const matchStatus = readMatchStatus(configFilters.matchStatus);
      if (matchStatus !== undefined) filters.matchStatus = matchStatus;
      const materialId = readStringFilter(configFilters.materialId);
      if (materialId !== undefined) filters.materialId = materialId;
      const itemCode = readStringFilter(configFilters.itemCode);
      if (itemCode !== undefined) filters.itemCode = itemCode;

      const startDate = readDate(configFilters.startDate);
      const endDate = readDate(configFilters.endDate);
      if (startDate !== undefined && endDate !== undefined) {
        filters.dateRange = [startDate, endDate];
      }

      const sort = readConfigSort(record.sort, allowedFields);
      return {
        schemaVersion: SAVED_VIEW_SCHEMA_VERSION,
        ...(Object.keys(filters).length > 0 ? { filters } : {}),
        sort: [{ fieldKey: sort.field, sortKey: sort.field, direction: sort.order }],
        columns: readConfigColumns(record.columns),
      };
    },
    toConfig(snapshot) {
      const filters: Record<string, string> = {};
      const values = snapshot.filters ?? {};
      const status = values.status;
      if (Array.isArray(status)) {
        const statuses = [...new Set(
          status.filter((value): value is BusinessInvoiceStatus =>
            STATUS_VALUES.has(value as BusinessInvoiceStatus),
          ),
        )];
        if (statuses.length === 1) filters.status = statuses[0];
        else if (statuses.length > 1) filters.statuses = statuses.join(',');
      } else {
        const singleStatus = readEnum(status, STATUS_VALUES);
        if (singleStatus !== undefined) filters.status = singleStatus;
      }

      const partnerKey = input.mode === 'purchase' ? 'supplierId' : 'customerId';
      const partnerId = readStringFilter(values[partnerKey]);
      if (partnerId !== undefined) filters[partnerKey] = partnerId;
      const category = readCategory(values.category);
      if (category !== undefined) filters.category = category;
      const matchStatus = readMatchStatus(values.matchStatus);
      if (matchStatus !== undefined) filters.matchStatus = matchStatus;
      for (const key of ['materialId', 'itemCode'] as const) {
        const value = readStringFilter(values[key]);
        if (value !== undefined) filters[key] = value;
      }
      const range = values.dateRange;
      if (range && range.length === 2) {
        const start = readDate(range[0]);
        const end = readDate(range[1]);
        if (start !== undefined && end !== undefined) {
          filters.startDate = start;
          filters.endDate = end;
        }
      }

      const requestedSort = snapshot.sort?.[0];
      const sortField = requestedSort?.sortKey ?? requestedSort?.fieldKey;
      const sort = readConfigSort(
        { field: sortField, order: requestedSort?.direction },
        allowedFields,
      );
      return {
        filters,
        sort,
        columns: readSnapshotColumns(snapshot.columns),
      };
    },
  };
}
