import assert from 'node:assert/strict';
import { test } from 'node:test';

const { createDocumentDetailLedgerListAdapter } = await import(
  '../src/business/domains/documents/document-detail-ledger-list.ts'
);

const schema = {
  id: 'receipt-ledger',
  schemaVersion: 1,
  rowKey: 'id',
  fields: [],
  table: { ariaLabel: '明细台账' },
};

const applied = {
  values: { status: 'completed' },
  keyword: 'RK-2026',
  fixedContext: { documentId: 'doc-1' },
  scopes: { warehouseId: 'warehouse-1' },
  sort: [{ fieldKey: 'receiptDate', sortKey: 'receipt_date', direction: 'descend' }],
};

test('adapter binds one schema, renderers, native view and selection controllers', () => {
  const renderers = { cells: { receiptNo: () => 'RK-1' } };
  const viewController = { items: [], onApply() {}, onSave() {} };
  const selectionController = { selectedRowKeys: [], onChange() {} };
  const adapter = createDocumentDetailLedgerListAdapter({
    schema,
    buildQuery: (params) => params,
    requestList: async () => ({ list: [], total: 0 }),
    renderers,
    viewController,
    selectionController,
  });

  assert.strictEqual(adapter.schema, schema);
  assert.strictEqual(adapter.renderers, renderers);
  assert.strictEqual(adapter.viewController, viewController);
  assert.strictEqual(adapter.selectionController, selectionController);
  assert.equal(typeof adapter.request, 'function');
  assert.equal(typeof adapter.buildExportQuery, 'function');
});

test('adapter maps list results and preserves summary and pagination metadata', async () => {
  const summary = { itemCount: 3 };
  const adapter = createDocumentDetailLedgerListAdapter({
    schema,
    buildQuery: (params) => params,
    requestList: async () => ({
      list: [{ id: 'receipt-1', returns: [{ id: 'return-1' }] }],
      total: 1,
      summary,
      priceVisible: true,
      nextCursor: 'next-1',
    }),
    mapRows: (rows) => rows.flatMap((row) => [row, ...row.returns]),
  });

  const result = await adapter.request(
    { applied, pagination: { mode: 'offset', current: 2, pageSize: 20 } },
    { signal: new AbortController().signal, reason: 'filter' },
  );

  assert.deepEqual(result.data.map((row) => row.id), ['receipt-1', 'return-1']);
  assert.equal(result.total, 1);
  assert.strictEqual(result.summary, summary);
  assert.equal(result.nextCursor, 'next-1');
  assert.equal('priceVisible' in result, false);
});

test('adapter forwards AbortSignal and request reason so hosts can cancel stale work', async () => {
  const controller = new AbortController();
  let receivedContext;
  const adapter = createDocumentDetailLedgerListAdapter({
    schema,
    buildQuery: (params) => params,
    requestList: (_query, context) => {
      receivedContext = context;
      return new Promise((_resolve, reject) => {
        if (context.signal.aborted) {
          reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
          return;
        }
        context.signal.addEventListener(
          'abort',
          () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
          { once: true },
        );
      });
    },
  });

  const pending = adapter.request(
    { applied, pagination: { mode: 'offset', current: 1, pageSize: 20 } },
    { signal: controller.signal, reason: 'filter' },
  );
  assert.strictEqual(receivedContext.signal, controller.signal);
  assert.equal(receivedContext.reason, 'filter');
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});

test('cancelled responses do not run host response side effects', async () => {
  const controller = new AbortController();
  let resolveRequest;
  let responseCount = 0;
  const adapter = createDocumentDetailLedgerListAdapter({
    schema,
    buildQuery: (params) => params,
    requestList: () => new Promise((resolve) => { resolveRequest = resolve; }),
    onResponse: () => { responseCount += 1; },
  });

  const pending = adapter.request(
    { applied, pagination: { mode: 'offset', current: 1, pageSize: 20 } },
    { signal: controller.signal, reason: 'refresh' },
  );
  controller.abort();
  resolveRequest({ list: [{ id: 'late' }], total: 1, priceVisible: true });
  await pending;
  assert.equal(responseCount, 0);
});

test('current-query export reuses the applied query without page pagination', () => {
  const adapter = createDocumentDetailLedgerListAdapter({
    schema,
    buildQuery: (params) => params,
    requestList: async () => ({ list: [], total: 0 }),
  });

  const query = adapter.buildExportQuery(applied);
  assert.deepEqual(query.applied, applied);
  assert.deepEqual(query.pagination, { mode: 'none' });
  assert.equal('current' in query.pagination, false);
  assert.equal('pageSize' in query.pagination, false);
});
