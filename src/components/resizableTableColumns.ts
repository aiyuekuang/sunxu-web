type ResizableHookColumn = Record<string, unknown>;

export const RESIZABLE_TABLE_SPACER_COLUMN_KEY = '__sxw_table_spacer__';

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
