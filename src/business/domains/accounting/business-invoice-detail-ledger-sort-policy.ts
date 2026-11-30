import type { ListSort } from '../../../components/listSchema.types';
import type { BusinessInvoiceDetailRow } from './business-invoice-detail-ledger-types';

export const BUSINESS_INVOICE_DETAIL_LEDGER_DEFAULT_SORT = {
  fieldKey: 'invoiceDate',
  sortKey: 'invoiceDate',
  direction: 'descend',
} satisfies ListSort;

const KNOWN_SERVER_SORT_FIELD_VALUES = [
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
] as const satisfies readonly (keyof BusinessInvoiceDetailRow)[];
const KNOWN_SERVER_SORT_FIELDS = new Set<string>(KNOWN_SERVER_SORT_FIELD_VALUES);

const PRICE_SORT_FIELD_VALUES = [
  'unitPrice',
  'amountWithoutTax',
  'taxRate',
  'taxAmount',
  'totalAmount',
] as const satisfies readonly (typeof KNOWN_SERVER_SORT_FIELD_VALUES[number])[];
const PRICE_SORT_FIELDS = new Set<string>(PRICE_SORT_FIELD_VALUES);

export function createBusinessInvoiceDetailLedgerSortPolicy(
  serverSortFields: readonly string[],
) {
  const allowedFields = new Set(
    serverSortFields.filter((field) => KNOWN_SERVER_SORT_FIELDS.has(field)),
  );
  allowedFields.add(BUSINESS_INVOICE_DETAIL_LEDGER_DEFAULT_SORT.sortKey);

  return {
    allowedFields,
    isPriceField: (field: string) => PRICE_SORT_FIELDS.has(field),
  };
}
