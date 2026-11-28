export type BatchSelectionSnapshot<Row, Key> = {
  selectedRowKeys: readonly Key[];
  selectedRows?: readonly Row[];
  selectedRowsCoverage: 'all-selected' | 'current-page-only' | 'keys-only';
};

export type BatchResultSnapshot<Action, Item, Preparation> = {
  action: Action;
  items: readonly Item[];
  preparation?: Preparation;
};

export type NormalizedTreeRows<Row extends object> = {
  data: readonly Row[];
  sourceRows: WeakMap<object, Row>;
};

/**
 * Ant Design treats every truthy children value, including [], as tree data.
 * Remove empty child arrays from table-only row copies while preserving source rows
 * for host callbacks and renderers.
 */
export function normalizeTreeRows<Row extends object>(
  rows: readonly Row[],
  childrenColumnName: string,
): NormalizedTreeRows<Row> {
  const sourceRows = new WeakMap<object, Row>();

  const normalize = (records: readonly Row[]): readonly Row[] => {
    let changed = false;
    const normalized = records.map((row) => {
      const children = Reflect.get(row, childrenColumnName);
      if (!Array.isArray(children)) return row;

      const nextChildren = normalize(children as readonly Row[]);
      if (!nextChildren.length) {
        const nextRow = { ...row } as Record<string, unknown>;
        delete nextRow[childrenColumnName];
        sourceRows.set(nextRow, row);
        changed = true;
        return nextRow as Row;
      }

      if (nextChildren.some((child, index) => child !== children[index])) {
        const nextRow = { ...row, [childrenColumnName]: nextChildren } as Row;
        sourceRows.set(nextRow, row);
        changed = true;
        return nextRow;
      }
      return row;
    });

    return changed ? normalized : records;
  };

  return { data: normalize(rows), sourceRows };
}

export function getSourceRow<Row extends object>(
  row: Row,
  sourceRows: WeakMap<object, Row>,
): Row {
  return sourceRows.get(row) ?? row;
}

/**
 * Remove only keys completed by this attempt from the current controlled
 * selection. This keeps skipped and otherwise unattempted rows selected.
 */
export function reconcileBatchSelection<Row extends object, Key>(
  current: BatchSelectionSnapshot<Row, Key>,
  attempt: BatchSelectionSnapshot<Row, Key>,
  succeededKeys: readonly Key[],
  completed: boolean,
  getRowKey: (row: Row) => Key,
): BatchSelectionSnapshot<Row, Key> | undefined {
  const attemptedKeys = new Set(attempt.selectedRowKeys);
  const removedKeys = new Set(
    completed
      ? attempt.selectedRowKeys
      : succeededKeys.filter((key) => attemptedKeys.has(key)),
  );
  if (!removedKeys.size) return undefined;

  const selectedRowKeys = current.selectedRowKeys.filter((key) => !removedKeys.has(key));
  if (!selectedRowKeys.length) {
    return { selectedRowKeys: [], selectedRows: [], selectedRowsCoverage: 'all-selected' };
  }

  return {
    selectedRowKeys,
    selectedRows: current.selectedRowsCoverage === 'keys-only'
      ? undefined
      : (current.selectedRows ?? []).filter((row) => !removedKeys.has(getRowKey(row))),
    selectedRowsCoverage: current.selectedRowsCoverage === 'all-selected'
      ? 'keys-only'
      : current.selectedRowsCoverage,
  };
}

/** Keep retryable failures available after a safe rejection or thrown request. */
export function resolveBatchResultState<Action, Item, Preparation>(
  previous: BatchResultSnapshot<Action, Item, Preparation> | undefined,
  attempt: 'initial' | 'retry-failures',
  result: { status?: string } | void,
  partial: BatchResultSnapshot<Action, Item, Preparation> | undefined,
): BatchResultSnapshot<Action, Item, Preparation> | undefined {
  if (result?.status === 'partial') return partial;
  if (
    result?.status === 'completed' ||
    result?.status === 'processing' ||
    result === undefined ||
    attempt === 'initial'
  ) {
    return undefined;
  }
  return previous;
}
