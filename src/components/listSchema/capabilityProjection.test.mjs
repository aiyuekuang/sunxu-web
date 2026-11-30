import assert from 'node:assert/strict';
import test from 'node:test';
import {
  capabilityProjectedColumnsEqual,
  projectCapabilitySnapshot,
  resolveCapabilitySort,
} from './capabilityProjection.ts';

const schema = {
  fields: [
    {
      key: 'invoiceDate',
      table: { sortable: 'remote' },
    },
    {
      key: 'invoiceNo',
      table: { sortable: 'remote' },
    },
    {
      key: 'totalAmount',
      table: {
        sortable: 'remote',
        visibleWhen: ({ capabilities }) => capabilities?.priceVisible === true,
      },
    },
  ],
  table: {
    sortMode: 'multiple',
    defaultSort: [
      { fieldKey: 'invoiceDate', sortKey: 'invoiceDate', direction: 'descend' },
    ],
  },
};

test('capability projection keeps allowed hidden-column preferences and removes restricted state', () => {
  const current = [
    { fieldKey: 'invoiceDate', visible: false, order: 0, width: 200, fixed: 'start' },
    { fieldKey: 'invoiceNo', visible: true, order: 1, width: 260 },
    { fieldKey: 'totalAmount', visible: false, order: 2, width: 180 },
  ];
  const restoredResolved = [
    { fieldKey: 'invoiceDate', visible: false, order: 0, width: 200, fixed: 'start' },
    { fieldKey: 'invoiceNo', visible: true, order: 1, width: 260 },
    { fieldKey: 'totalAmount', visible: true, order: 2, width: 180 },
  ];

  assert.equal(
    capabilityProjectedColumnsEqual(
      schema,
      current,
      restoredResolved,
      { priceVisible: false },
    ),
    true,
    'a denied amount column must not keep a newly saved view dirty',
  );

  const projected = projectCapabilitySnapshot(
    schema,
    {
      schemaVersion: 'invoice-v2',
      columns: current,
      sort: [{ fieldKey: 'totalAmount', sortKey: 'totalAmount', direction: 'ascend' }],
    },
    { priceVisible: false },
  );
  assert.deepEqual(projected.columns, current.slice(0, 2));
  assert.deepEqual(projected.sort, schema.table.defaultSort);

  assert.equal(
    capabilityProjectedColumnsEqual(
      schema,
      current,
      [
        { ...restoredResolved[0], visible: true },
        restoredResolved[1],
        restoredResolved[2],
      ],
      { priceVisible: false },
    ),
    false,
    'an allowed column manually hidden by the user must remain part of dirty comparison',
  );
});

test('saved price sorting waits for capability and only restores when the response allows it', () => {
  const requested = [
    { fieldKey: 'totalAmount', sortKey: 'totalAmount', direction: 'ascend' },
  ];

  const unknown = resolveCapabilitySort(schema, requested, false);
  assert.deepEqual(unknown.sort, schema.table.defaultSort);
  assert.deepEqual(unknown.pendingSort, requested);

  const allowed = resolveCapabilitySort(
    schema,
    unknown.pendingSort,
    true,
    { priceVisible: true },
  );
  assert.deepEqual(allowed.sort, requested);
  assert.equal(allowed.pendingSort, undefined);

  const denied = resolveCapabilitySort(
    schema,
    unknown.pendingSort,
    true,
    { priceVisible: false },
  );
  assert.deepEqual(denied.sort, schema.table.defaultSort);
  assert.equal(denied.pendingSort, undefined);
});
