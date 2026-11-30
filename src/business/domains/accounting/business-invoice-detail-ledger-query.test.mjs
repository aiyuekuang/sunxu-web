import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBusinessInvoiceDetailLedgerQuery } from './business-invoice-detail-ledger-query.ts';

const serverSortFields = [
  'documentNo',
  'invoiceNo',
  'invoiceDate',
  'quantity',
  'totalAmount',
];

const params = {
  applied: {
    values: {
      supplierId: 'supplier-1',
      customerId: 'customer-2',
      statuses: ['draft', 'confirmed'],
      category: 'red',
      materialId: 'material-1',
      dateRange: ['2026-11-01', '2026-11-30'],
    },
    keyword: '铝材',
    fixedContext: {},
    scopes: {},
    sort: [{ fieldKey: 'totalAmount', sortKey: 'totalAmount', direction: 'ascend' }],
  },
  pagination: { mode: 'offset', current: 3, pageSize: 50 },
};

test('invoice query maps canonical filters to the selected partner and API fields', () => {
  assert.deepEqual(
    buildBusinessInvoiceDetailLedgerQuery('purchase', params, {
      serverSortFields,
      canViewPrices: true,
      serverPriceVisible: true,
    }),
    {
      keyword: '铝材',
      orderBy: 'totalAmount',
      orderDir: 'ASC',
      statuses: ['draft', 'confirmed'],
      category: 'red',
      materialId: 'material-1',
      supplierId: 'supplier-1',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      page: 3,
      pageSize: 50,
    },
  );
  assert.deepEqual(
    buildBusinessInvoiceDetailLedgerQuery('sales', params, {
      serverSortFields,
      canViewPrices: true,
      serverPriceVisible: true,
      includePagination: false,
    }),
    {
      keyword: '铝材',
      orderBy: 'totalAmount',
      orderDir: 'ASC',
      statuses: ['draft', 'confirmed'],
      category: 'red',
      materialId: 'material-1',
      customerId: 'customer-2',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    },
  );
});

test('invoice query uses the business default sort when unsupported or hidden price sort is requested', () => {
  for (const options of [
    { serverSortFields, canViewPrices: false, serverPriceVisible: true },
    { serverSortFields: ['invoiceDate'], canViewPrices: true, serverPriceVisible: true },
  ]) {
    assert.deepEqual(
      buildBusinessInvoiceDetailLedgerQuery('purchase', params, options),
      {
        keyword: '铝材',
        orderBy: 'invoiceDate',
        orderDir: 'DESC',
        statuses: ['draft', 'confirmed'],
        category: 'red',
        materialId: 'material-1',
        supplierId: 'supplier-1',
        startDate: '2026-11-01',
        endDate: '2026-11-30',
        page: 3,
        pageSize: 50,
      },
    );
  }
});
