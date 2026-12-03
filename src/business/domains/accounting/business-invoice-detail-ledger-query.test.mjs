import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let vite;
let createBusinessInvoiceDetailLedgerSavedViewCodec;
let buildBusinessInvoiceDetailLedgerQuery;

before(async () => {
  vite = await createServer({
    configFile: 'vite.lib.config.ts',
    server: { middlewareMode: true },
    appType: 'custom',
  });
  ({ createBusinessInvoiceDetailLedgerSavedViewCodec } = await vite.ssrLoadModule(
    '/src/business/domains/accounting/business-invoice-detail-ledger-protable-codec.ts',
  ));
  ({ buildBusinessInvoiceDetailLedgerQuery } = await vite.ssrLoadModule(
    '/src/business/domains/accounting/business-invoice-detail-ledger-query.ts',
  ));
});

after(async () => {
  await vite?.close();
});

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
      status: ['draft', 'confirmed'],
      category: 'red',
      sourceMode: 'opening_unmatched',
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
      sourceMode: 'opening_unmatched',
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
      sourceMode: 'opening_unmatched',
      materialId: 'material-1',
      customerId: 'customer-2',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    },
  );
});

test('invoice saved-view codec round-trips the purchase native v2 snapshot', () => {
  const codec = createBusinessInvoiceDetailLedgerSavedViewCodec({
    mode: 'purchase',
    serverSortFields,
  });
  const config = {
    schemaVersion: 'business-invoice-detail-ledger-v2',
    filters: {
      supplierId: 'supplier-1',
      status: ['draft', 'confirmed'],
      category: 'red',
      sourceMode: 'opening_unmatched',
      matchStatus: 'matched',
      materialId: 'material-1',
      itemCode: 'AL-01',
      dateRange: ['2026-11-01', '2026-11-30'],
    },
    sort: [{ fieldKey: 'invoiceNo', direction: 'ascend' }],
    columns: [
      { fieldKey: 'documentNo', visible: true, order: 0, fixed: 'start' },
      { fieldKey: 'totalAmount', visible: false, order: 3, fixed: 'end' },
    ],
  };

  const snapshot = codec.fromConfig(config);

  assert.equal(snapshot.schemaVersion, codec.schemaVersion);
  assert.deepEqual(snapshot.filters, {
    supplierId: 'supplier-1',
    status: ['draft', 'confirmed'],
    category: 'red',
    sourceMode: 'opening_unmatched',
    matchStatus: 'matched',
    materialId: 'material-1',
    itemCode: 'AL-01',
    dateRange: ['2026-11-01', '2026-11-30'],
  });
  assert.deepEqual(snapshot.columns, [
    { fieldKey: 'documentNo', visible: true, order: 0, fixed: 'start' },
    { fieldKey: 'totalAmount', visible: false, order: 3, fixed: 'end' },
  ]);
  assert.deepEqual(codec.toConfig(snapshot), {
    ...config,
    sort: [{ fieldKey: 'invoiceNo', sortKey: 'invoiceNo', direction: 'ascend' }],
  });
});

test('invoice saved-view codec resets missing or mismatched schema versions to native v2 defaults', () => {
  const codec = createBusinessInvoiceDetailLedgerSavedViewCodec({
    mode: 'purchase',
    serverSortFields,
  });

  const expectedDefaults = {
    schemaVersion: 'business-invoice-detail-ledger-v2',
    filters: {},
    sort: [{ fieldKey: 'invoiceDate', sortKey: 'invoiceDate', direction: 'descend' }],
    columns: [],
  };
  const oldConfig = {
    filters: { supplierId: 'supplier-1', status: 'confirmed' },
    sort: { field: 'invoiceNo', order: 'ascend' },
    columns: { invoiceNo: { show: false } },
  };

  assert.deepEqual(codec.fromConfig(oldConfig), expectedDefaults);
  assert.deepEqual(codec.fromConfig({
    ...oldConfig,
    schemaVersion: 'business-invoice-detail-ledger-v1',
  }), expectedDefaults);
  assert.deepEqual(codec.toConfig(codec.fromConfig({})), expectedDefaults);
});

test('invoice saved-view codec preserves native column width and explicit fixed clearing', () => {
  const codec = createBusinessInvoiceDetailLedgerSavedViewCodec({
    mode: 'sales',
    serverSortFields,
  });
  const nativeConfig = {
    schemaVersion: 'business-invoice-detail-ledger-v2',
    filters: { customerId: 'customer-1', status: 'confirmed' },
    sort: [{ fieldKey: 'invoiceDate', direction: 'descend' }],
    columns: [{ fieldKey: 'invoiceNo', visible: false, order: 1, width: 220, fixed: false }],
  };

  const snapshot = codec.fromConfig(nativeConfig);
  assert.deepEqual(snapshot.filters, { customerId: 'customer-1', status: 'confirmed' });
  assert.deepEqual(codec.fromConfig({
    ...nativeConfig,
    filters: { ...nativeConfig.filters, sourceMode: 'unsupported' },
  }).filters, { customerId: 'customer-1', status: 'confirmed' });
  assert.deepEqual(snapshot.columns, nativeConfig.columns);
  assert.deepEqual(codec.toConfig(snapshot), {
    ...nativeConfig,
    sort: [{ fieldKey: 'invoiceDate', sortKey: 'invoiceDate', direction: 'descend' }],
  });
});

test('invoice saved-view codec retains dynamic columns and excludes invalid widths', () => {
  const codec = createBusinessInvoiceDetailLedgerSavedViewCodec({
    mode: 'purchase',
    serverSortFields,
  });
  const snapshot = codec.fromConfig({
    schemaVersion: 'business-invoice-detail-ledger-v2',
    columns: [
      { fieldKey: 'line-custom-batch_no', visible: false, order: 4, width: 220, fixed: false },
      { fieldKey: 'invoiceNo', width: 220.5 },
    ],
  });

  assert.deepEqual(snapshot.columns, [
    { fieldKey: 'line-custom-batch_no', visible: false, order: 4, width: 220, fixed: false },
    { fieldKey: 'invoiceNo' },
  ]);
  assert.deepEqual(codec.toConfig(snapshot).columns, snapshot.columns);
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
        sourceMode: 'opening_unmatched',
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
