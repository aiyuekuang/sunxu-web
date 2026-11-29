import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  getSourceRow,
  normalizeTreeRows,
  reconcileBatchSelection,
  resolveBatchResultState,
} from '../src/components/listSchema/tableIntegrationHelpers.ts';

type Row = { id: string; children?: Row[] };
const leaf: Row = { id: 'leaf', children: [] };
const nestedLeaf: Row = { id: 'nested-leaf', children: [] };
const parent: Row = { id: 'parent', children: [nestedLeaf] };
const source = [leaf, parent];
const normalized = normalizeTreeRows(source, 'children');

assert.equal(leaf.children?.length, 0, 'normalization must not mutate host rows');
assert.equal('children' in normalized.data[0], false, 'empty root children are omitted for AntD');
assert.equal(Boolean(Reflect.get(normalized.data[0], 'children')), false, 'AntD truthiness sees the empty leaf as non-tree');
assert.equal(Boolean(Reflect.get(normalized.data[1], 'children')), true, 'non-empty tree parents stay tree rows');
assert.equal('children' in normalized.data[1].children![0], false, 'nested empty children are omitted recursively');
assert.equal(getSourceRow(normalized.data[0], normalized.sourceRows), leaf, 'host callbacks recover the original row');
assert.equal(getSourceRow(normalized.data[1], normalized.sourceRows), parent, 'cloned tree parents map to the original');
assert.equal(getSourceRow(normalized.data[1].children![0], normalized.sourceRows), nestedLeaf, 'cloned nested leaves map to the original');

const rows = [{ id: 'A' }, { id: 'B' }, { id: 'C' }];
const allSelected = {
  selectedRowKeys: ['A', 'B', 'C'],
  selectedRows: rows,
  selectedRowsCoverage: 'current-page-only' as const,
};
const afterInitialPartial = reconcileBatchSelection(
  allSelected,
  allSelected,
  ['A'],
  false,
  (row) => row.id,
);
assert.deepEqual(afterInitialPartial?.selectedRowKeys, ['B', 'C'], 'failed and skipped keys stay selected');

const retryAttempt = {
  selectedRowKeys: ['B'],
  selectedRows: [rows[1]],
  selectedRowsCoverage: 'keys-only' as const,
};
const afterRetryCompleted = reconcileBatchSelection(
  afterInitialPartial!,
  retryAttempt,
  [],
  true,
  (row) => row.id,
);
assert.deepEqual(afterRetryCompleted?.selectedRowKeys, ['C'], 'retry completion removes only attempted keys');

const afterRetryPartial = reconcileBatchSelection(
  afterInitialPartial!,
  retryAttempt,
  ['B'],
  false,
  (row) => row.id,
);
assert.deepEqual(afterRetryPartial?.selectedRowKeys, ['C'], 'retry success removes B while preserving skipped C');
assert.equal(
  reconcileBatchSelection(afterInitialPartial!, retryAttempt, ['C'], false, (row) => row.id),
  undefined,
  'a result cannot clear a key outside the current attempt',
);

const previous = {
  action: { retryFailures: true },
  items: [{ rowKey: 'B', outcome: 'failed', retryable: true }],
};
assert.equal(
  resolveBatchResultState(previous, 'retry-failures', { status: 'rejected' }, undefined),
  previous,
  'safe retry rejection retains retry metadata',
);
const nextPartial = { action: previous.action, items: [{ rowKey: 'B', outcome: 'failed', retryable: true }] };
assert.equal(
  resolveBatchResultState(previous, 'retry-failures', { status: 'partial' }, nextPartial),
  nextPartial,
  'a new partial response replaces retry metadata',
);
assert.equal(resolveBatchResultState(previous, 'retry-failures', { status: 'completed' }, undefined), undefined);
assert.equal(resolveBatchResultState(previous, 'retry-failures', { status: 'processing' }, undefined), undefined);

const workbench = await readFile(new URL('../src/components/listSchema/ProTableSun.tsx', import.meta.url), 'utf8');
assert.match(workbench, /normalizeTreeRows\(resultData, effectiveChildrenColumnName\)/);
assert.match(workbench, /if \(schema\.table\.expandable && hasTreeRowsInData\)/);
assert.match(workbench, /dataSource=\{tableData as Row\[\]\}/);
assert.match(workbench, /rowKey=\{tableRowKey as any\}/);
assert.match(workbench, /if \(context\.attempt === 'initial'\) setLastBatchResult\(undefined\)/);

const catalog = await readFile(new URL('../examples/catalog/ProTableSunPage.tsx', import.meta.url), 'utf8');
assert.match(catalog, /preparation: 'required', retryFailures: true/);
assert.match(catalog, /onPrepareBatchAction=\{async/);
assert.match(catalog, /opaqueToken: \{ actionKey, attempt: context\.attempt, selectedRowKeys \}/);

console.log('List integration proof passed: empty tree normalization, source-row preservation, skipped-key retention, retry-state recovery, and required preflight wiring.');
