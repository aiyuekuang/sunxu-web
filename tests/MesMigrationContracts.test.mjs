import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const read = (path) =>
  readFileSync(join(process.cwd(), path), 'utf8');

function section(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.ok(start >= 0, `missing section start: ${startMarker}`);
  const end = source.indexOf(endMarker, start + startMarker.length);
  assert.ok(end > start, `missing section end: ${endMarker}`);
  return source.slice(start, end);
}

function assertOrdered(source, markers) {
  let previousIndex = -1;
  for (const marker of markers) {
    const index = source.indexOf(marker);
    assert.ok(index > previousIndex, `expected ${marker} after preceding marker`);
    previousIndex = index;
  }
}

test('account import keeps full-sheet validation and row-level correction feedback', () => {
  const source = section(
    read('src/business/domains/accounting/AccountingImportComponents.tsx'),
    'export function AccountImportModal',
    'export function OpeningBalanceImportModal',
  );

  assert.match(source, /submitText: '导入并校验'/);
  assert.match(source, /row\.status === 'error'/);
  assert.match(source, /问题说明/);
  assert.match(source, /未导入任何科目/);
  assert.match(source, /capabilities\.importAccounts/);
});

test('opening balance import stays a precheck flow and reports row validation issues', () => {
  const file = read('src/business/domains/accounting/AccountingImportComponents.tsx');
  const start = file.indexOf('export function OpeningBalanceImportModal');
  assert.ok(start >= 0, 'missing opening balance import modal');
  const source = file.slice(start);

  assert.match(source, /导入并预检/);
  assert.match(source, /导入只生成预检批次，不会直接改科目余额/);
  assert.match(source, /capabilities\.importOpeningBalances/);
  assert.match(source, /onImported\(detail\)/);
});

test('inventory results keep direction and pending-cost filters in one table', () => {
  const file = read('src/business/domains/accounting/AccountingInventoryComponents.tsx');
  const source = section(
    file,
    'export function InventoryResultTable',
    'export function InventoryStockSummaryTable',
  );
  const query = section(
    file,
    'function getResultFilterQuery',
    'function toValueEnum',
  );

  assert.match(source, /Segmented/);
  assert.match(source, /label: '入库'/);
  assert.match(source, /label: '出库'/);
  assert.match(source, /待成本结果/);
  assert.match(query, /direction: 'receipt'/);
  assert.match(query, /direction: 'issue'/);
  assert.match(query, /status: 'pending_cost'/);
});

test('inventory opening balance edits preserve the selected material and warehouse', () => {
  const source = section(
    read('src/business/domains/accounting/AccountingInventoryComponents.tsx'),
    'export function InventoryOpeningBalancePanel',
    'export function InventoryResultTable',
  );

  assert.match(source, /disabled: Boolean\(editingRecord\)/);
  assert.match(source, /capabilities\.requestMaterialOptions/);
  assert.match(source, /capabilities\.requestWarehouseOptions/);
  assert.match(source, /capabilities\.saveOpeningBalance/);
});

test('narrative summary filters use the shared schema-driven ledger query', () => {
  const source = section(
    read('src/business/domains/accounting/AccountingLedgerComponents.tsx'),
    'export function NarrativeSummaryTable',
    'export function TrialBalanceButton',
  );

  assert.match(source, /ListSchema</);
  assert.match(source, /mode: 'hybrid'/);
  assert.match(source, /keyword: \{ placeholder:/);
  assert.match(source, /initialQuery=\{\{ values: filterValues, keyword: filters\.keyword \}\}/);
  assert.match(source, /onQueryChange\(\{/);
  assert.match(source, /source !== 'filter' && source !== 'reset'/);
  assert.match(source, /capabilities\.requestRows/);
  assert.doesNotMatch(source, /onSubmit=/);
  assert.doesNotMatch(source, /key: 'summaryKeyword'/);
});

test('purchase accrual preview preserves selection totals and confirmation safeguards', () => {
  const file = read('src/business/domains/accounting/PurchaseAccrualComponents.tsx');
  const start = file.indexOf('export function PurchaseAccrualPreviewDrawer');
  assert.ok(start >= 0, 'missing purchase accrual preview drawer');
  const source = file.slice(start);

  assert.match(source, /closable=\{!confirming\}/);
  assert.match(source, /keyboard=\{!confirming\}/);
  assert.match(source, /mask=\{\{ closable: !confirming \}\}/);
  assert.match(source, /footer=\{/);
  assert.match(source, /已选 \{selectedLineIds\.length\} 行，金额/);
  assert.match(source, /确认暂估/);
  assert.match(source, /<strong>合计<\/strong>/);
  assert.doesNotMatch(source, /当前页合计/);
});

test('purchase accrual detail uses shared status and resizable-table components', () => {
  const file = read('src/business/domains/accounting/PurchaseAccrualComponents.tsx');
  const source = section(
    file,
    'export function PurchaseAccrualDetailDrawer',
    'export function PurchaseAccrualPreviewDrawer',
  );

  assert.match(file, /ResizableTable as Table/);
  assert.match(source, /<Table</);
  assert.match(source, /StatusDisplay/);
  assert.match(source, /capabilities\.reverseRun/);
  assert.match(source, /capabilities\.onOpenPurchaseReceipt/);
});

test('requisition form preserves draft, submit, duplicate-submit, and failure recovery behavior', () => {
  const source = read('src/business/domains/procurement/RequisitionFormModal.tsx');

  assert.match(source, /<Dropdown\.Button/);
  assert.match(source, /保存并提交审批/);
  assert.match(source, /仅保存草稿/);
  assert.match(source, /if \(submittingRef\.current\) return false/);
  assert.match(source, /capabilities\.submit\(\{ id: result\.id \}\)/);
  assert.match(source, /capabilities\.onOpenCreated\?\.\(result\.id\)/);
  assert.match(source, /onSuccess\?\.\(submittedResult\)/);
});

test('BOM expansion and conversion preserve material-first line columns', () => {
  const bom = section(
    read('src/business/domains/procurement/BomExpansionCreateModal.tsx'),
    'const previewColumns',
    "title: '来源'",
  );
  const conversion = section(
    read('src/business/domains/procurement/ConvertToOrderDrawer.tsx'),
    'dataSource={remainingItems}',
    "title: '行号'",
  );
  const titles = [
    "title: '物料名称'",
    "title: '物料编码'",
    "title: '规格'",
    "title: '单位'",
    "title: '需求数量'",
  ];

  assertOrdered(bom, titles);
  assertOrdered(conversion, titles);
});

test('package management and sales conversion preserve material-first columns', () => {
  const packageManager = read('src/business/domains/inventory/PackageSpecManager.tsx');
  const conversion = section(
    read('src/business/domains/sales/ConvertToProductionDrawer.tsx'),
    'columns={[',
    "title: '订单图纸'",
  );

  assertOrdered(packageManager, [
    "title: '物料名称'",
    "title: '物料编码'",
  ]);
  assertOrdered(conversion, [
    "title: '物料名称'",
    "title: '物料编码'",
  ]);
});

test('quotation drawer keeps host success callback and shared custom-field section', () => {
  const source = read('src/business/domains/sales/QuotationFormDrawer.tsx');

  assert.match(source, /capabilitiesRef\.current\.createQuotation\(payload\)/);
  assert.match(source, /onSuccess\?\.\(quotation\)/);
  assert.match(source, /CustomFieldFormSection/);
  assert.doesNotMatch(source, /document-form-section-title">自定义字段/);
});

test('sales order and return ledgers leave list rendering to the schema workbench', () => {
  const sales = read('src/business/domains/sales/index.ts');
  const workbench = read('src/components/listSchema/ProTableSun.tsx');

  assert.doesNotMatch(sales, /SalesDetailLedgerComponents|SaleOrderDetailLedger|SaleReturnDetailLedger/);
  assert.throws(
    () => read('src/business/domains/sales/SalesDetailLedgerComponents.tsx'),
    { code: 'ENOENT' },
  );
  assert.doesNotMatch(workbench, /saleOrder|saleReturn|销售订单|销售退货/);
});

test('sales-order shipping delegates the gated action to the host editor', () => {
  const source = read('src/business/domains/sales/SaleOrderShipActionModal.tsx');

  assert.match(source, /capabilities\.renderDeliveryEditor\(\{/);
  assert.match(source, /open: open && Boolean\(order\?\.id\)/);
  assert.match(source, /saleOrderId: order\?\.id \?\? undefined/);
  assert.match(source, /onClose,/);
  assert.match(source, /onSuccess,/);
  assert.doesNotMatch(source, /saleDeliveryControllerShip|<Form/);
});
