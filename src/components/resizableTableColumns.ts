type ResizableHookColumn = Record<string, unknown>;

export const RESIZABLE_TABLE_SPACER_COLUMN_KEY = '__sxw_table_spacer__';

type TableScrollX = number | string | true | undefined;

/**
 * Use the current column widths for a resizable table's scroll extent.
 * An initial max-content or numeric extent otherwise remains in force after
 * a resize and can distribute the removed width to another column.
 */
export function resolveScrollX(current: TableScrollX, tableWidth: number | undefined): TableScrollX {
  if (!tableWidth || !Number.isFinite(tableWidth)) return current;
  if (current === undefined || current === true || current === 'max-content' || typeof current === 'number') {
    return tableWidth;
  }
  return current;
}

/** The resize hook uses dataIndex as its cache key. List fields use key as their identity. */
export function withResizableColumnKeys(columns: ResizableHookColumn[]): ResizableHookColumn[] {
  return columns.map((column) => {
    const children = getChildColumns(column);
    if (children) return { ...column, children: withResizableColumnKeys(children) };
    const key = column.key;
    return typeof key === 'string' || typeof key === 'number'
      ? { ...column, dataIndex: String(key) }
      : column;
  });
}

/** Exclude render callbacks so ordinary data refreshes do not reset a resize. */
export function getResizableColumnLayoutKey(columns: ResizableHookColumn[]): string {
  const describe = (items: ResizableHookColumn[]): unknown[] => items.map((column) => {
    const children = getChildColumns(column);
    return [
      column.key, column.width, column.fixed, column.resizable,
      column.minConstraints, column.maxConstraints,
      children ? describe(children) : undefined,
    ];
  });
  return JSON.stringify(describe(columns));
}

function isRecord(value: unknown): value is ResizableHookColumn {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function getChildColumns(column: ResizableHookColumn) {
  return Array.isArray(column.children)
    ? column.children.filter(isRecord)
    : undefined;
}

function isSpacerColumn(column: ResizableHookColumn) {
  return (
    column.dataIndex === RESIZABLE_TABLE_SPACER_COLUMN_KEY ||
    column.key === RESIZABLE_TABLE_SPACER_COLUMN_KEY
  );
}

function hasWidth(column: ResizableHookColumn) {
  return column.width !== undefined && column.width !== null;
}

function hasVisibleFlexHookColumn(columns: ResizableHookColumn[] | undefined) {
  let found = false;
  const visit = (items: ResizableHookColumn[] | undefined) => {
    if (found) return;
    items?.forEach((column) => {
      if (found) return;
      const children = getChildColumns(column);
      if (children !== undefined) {
        visit(children);
        return;
      }
      const hidden = column.hideInTable === true || column.hidden === true;
      if (!hidden && !hasWidth(column)) found = true;
    });
  };
  visit(columns);
  return found;
}

function hasSpacerColumn(columns: ResizableHookColumn[] | undefined): boolean {
  return Boolean(
    columns?.some((column) => {
      const children = getChildColumns(column);
      return isSpacerColumn(column) || hasSpacerColumn(children);
    }),
  );
}

/**
 * The resize hook needs a visible leaf without a width so the table can adapt
 * to its container. Add an internal spacer only when the supplied columns have
 * no adaptive leaf, preserving resize handles and saved widths on business columns.
 */
export function ensureVisibleFlexHookColumn(
  columns: ResizableHookColumn[] | undefined,
) {
  if (!columns || hasVisibleFlexHookColumn(columns) || hasSpacerColumn(columns)) {
    return columns;
  }

  const spacerColumn: ResizableHookColumn = {
    title: '',
    key: RESIZABLE_TABLE_SPACER_COLUMN_KEY,
    dataIndex: RESIZABLE_TABLE_SPACER_COLUMN_KEY,
    search: false,
    hideInSetting: true,
    resizable: false,
    render: () => null,
  };
  const firstTrailingFixedRightIndex = columns.findIndex(
    (column) => column.fixed === 'right',
  );
  if (firstTrailingFixedRightIndex < 0) {
    return [...columns, spacerColumn];
  }
  return [
    ...columns.slice(0, firstTrailingFixedRightIndex),
    spacerColumn,
    ...columns.slice(firstTrailingFixedRightIndex),
  ];
}
