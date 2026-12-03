import type { BusinessInvoiceDetailLedgerFilters } from './business-invoice-detail-ledger-protable-types';
import type { BusinessInvoiceDetailQuery } from './business-invoice-detail-ledger-types';
import type { BusinessInvoiceMode } from './business-invoice-types';
import type { ListRequestParams } from '../../../components/listSchema.types';
import {
  BUSINESS_INVOICE_DETAIL_LEDGER_DEFAULT_SORT,
  createBusinessInvoiceDetailLedgerSortPolicy,
} from './business-invoice-detail-ledger-sort-policy';

/** Maps the canonical ProTableSun query into the invoice detail API request. */
export function buildBusinessInvoiceDetailLedgerQuery(
  mode: BusinessInvoiceMode,
  params: ListRequestParams<BusinessInvoiceDetailLedgerFilters>,
  options: {
    serverSortFields: readonly string[];
    canViewPrices: boolean;
    serverPriceVisible: boolean;
    includePagination?: boolean;
  },
): BusinessInvoiceDetailQuery {
  const filters = params.applied.values;
  const sortPolicy = createBusinessInvoiceDetailLedgerSortPolicy(options.serverSortFields);
  const currentSort = params.applied.sort[0];
  const requestedField = currentSort?.sortKey ?? currentSort?.fieldKey ??
    BUSINESS_INVOICE_DETAIL_LEDGER_DEFAULT_SORT.sortKey;
  const priceSortUnavailable = Boolean(
      sortPolicy.isPriceField(requestedField) &&
      !(options.canViewPrices && options.serverPriceVisible),
  );
  const validSort = sortPolicy.allowedFields.has(requestedField);
  const orderBy =
    !validSort || priceSortUnavailable
      ? BUSINESS_INVOICE_DETAIL_LEDGER_DEFAULT_SORT.sortKey
      : requestedField;
  const orderDir =
    !validSort || priceSortUnavailable
      ? 'DESC'
      : currentSort?.direction === 'ascend'
        ? 'ASC'
        : 'DESC';
  const query: BusinessInvoiceDetailQuery = {
    keyword: params.applied.keyword,
    orderBy,
    orderDir,
  };

  const status = filters.status;
  if (typeof status === 'string') query.status = status;
  else if (status?.length === 1) query.status = status[0];
  else if (status?.length) query.statuses = [...status];
  if (filters.category !== undefined) query.category = filters.category;
  if (filters.sourceMode !== undefined) query.sourceMode = filters.sourceMode;
  if (filters.matchStatus !== undefined) query.matchStatus = filters.matchStatus;
  if (filters.materialId !== undefined) query.materialId = filters.materialId;
  if (filters.itemCode !== undefined) query.itemCode = filters.itemCode;
  if (mode === 'purchase' && filters.supplierId !== undefined) {
    query.supplierId = filters.supplierId;
  }
  if (mode === 'sales' && filters.customerId !== undefined) {
    query.customerId = filters.customerId;
  }
  if (filters.dateRange) {
    query.startDate = filters.dateRange[0];
    query.endDate = filters.dateRange[1];
  }
  if (options.includePagination !== false && params.pagination.mode === 'offset') {
    query.page = params.pagination.current;
    query.pageSize = params.pagination.pageSize;
  }
  return query;
}
