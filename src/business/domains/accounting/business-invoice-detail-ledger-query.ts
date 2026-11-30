import type { BusinessInvoiceDetailLedgerFilters } from './business-invoice-detail-ledger-protable-types';
import type { BusinessInvoiceDetailQuery } from './business-invoice-detail-ledger-types';
import type { BusinessInvoiceMode } from './business-invoice-types';
import type { ListRequestParams } from '../../../components/listSchema.types';

const DEFAULT_SORT = { field: 'invoiceDate', order: 'descend' as const };
const KNOWN_SERVER_SORT_FIELDS = new Set([
  'itemName',
  'itemCode',
  'quantity',
  'unitPrice',
  'amountWithoutTax',
  'taxRate',
  'taxAmount',
  'totalAmount',
  'documentNo',
  'invoiceNo',
  'invoiceDate',
  'createdAt',
  'updatedAt',
]);
const PRICE_SORT_FIELDS = new Set([
  'unitPrice',
  'amountWithoutTax',
  'taxRate',
  'taxAmount',
  'totalAmount',
]);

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
  const allowedSortFields = new Set(
    options.serverSortFields.filter((field) => KNOWN_SERVER_SORT_FIELDS.has(field)),
  );
  allowedSortFields.add(DEFAULT_SORT.field);
  const currentSort = params.applied.sort[0];
  const requestedField = currentSort?.sortKey ?? currentSort?.fieldKey;
  const priceSortUnavailable = Boolean(
    requestedField &&
      PRICE_SORT_FIELDS.has(requestedField) &&
      !(options.canViewPrices && options.serverPriceVisible),
  );
  const validSort = Boolean(requestedField && allowedSortFields.has(requestedField));
  const orderBy =
    !validSort || priceSortUnavailable
      ? DEFAULT_SORT.field
      : requestedField!;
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

  if (filters.statuses?.length) query.statuses = [...filters.statuses];
  if (filters.category !== undefined) query.category = filters.category;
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
