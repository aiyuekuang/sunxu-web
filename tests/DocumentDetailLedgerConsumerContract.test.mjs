import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('purchase receipt consumes one ProTableSun schema and native document-ledger contracts', async () => {
  const consumer = await read(
    'src/business/domains/procurement/PurchaseReceiptDetailLedger.tsx',
  );
  const hook = await read(
    'src/business/domains/procurement/usePurchaseReceiptDetailLedgerProTable.tsx',
  );
  const documentsBarrel = await read('src/business/domains/documents/index.ts');
  const procurementBarrel = await read('src/business/domains/procurement/index.ts');
  const businessBarrel = await read('src/business/index.ts');

  const hookStart = hook.indexOf(
    'export function usePurchaseReceiptDetailLedgerProTable',
  );
  assert.ok(hookStart >= 0);
  assert.doesNotMatch(hook, /ProTableSun|<Table/);
  assert.match(hook, /schema: adapter\.schema/);
  assert.match(hook, /request: adapter\.request/);
  assert.match(hook, /optionSources: c\.optionSources/);
  assert.match(hook, /viewController: c\.viewController/);
  assert.match(hook, /selectionController: adapter\.selectionController/);
  assert.match(hook, /lifecycleNode: c\.renderLifecycle/);
  assert.match(consumer, /usePurchaseReceiptDetailLedgerProTable\(props\)/);
  assert.match(consumer, /import \{ ProTableSun \} from .*ProTableSun/);
  assert.match(hook, /createDocumentDetailLedgerListAdapter/);
  assert.match(hook, /dynamicFieldSets: c\.dynamicFieldSets/);
  assert.match(hook, /summary: \{ rendererKey: 'purchase-receipt-summary' \}/);
  assert.match(hook, /mode: 'system-and-personal'/);
  assert.match(hook, /preserveAcrossPages: true/);
  assert.match(hook, /retention: 'clear-with-notice'/);
  assert.match(hook, /selectedRowsCoverage !== 'all-selected'/);
  assert.match(hook, /scope !== 'current-query'/);
  assert.match(hook, /adapter\.buildExportQuery\(context\.applied\)/);
  assert.match(hook, /requestList: c\.requestList/);
  assert.doesNotMatch(hook, /DocumentDetailLedgerTable|ProColumns|rowSelection=/);
  assert.match(consumer, /schema=\{ledger\.schema\}/);
  assert.match(consumer, /request=\{ledger\.request\}/);
  assert.match(documentsBarrel, /export \* from '\.\/document-detail-ledger-list'/);
  assert.match(procurementBarrel, /export \* from '\.\/PurchaseReceiptDetailLedger'/);
  assert.match(businessBarrel, /export \* from '\.\/domains\/documents\/document-detail-ledger-list'/);
  assert.match(businessBarrel, /export \* from '\.\/domains\/procurement\/PurchaseReceiptDetailLedger'/);
});
