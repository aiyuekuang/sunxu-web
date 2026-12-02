import type { ProTableProps } from '@ant-design/pro-components';
import React from 'react';
import {
  createActionColumn,
  type TableActionDef,
} from '../../table/actionColumn';
import type { LocalSortableColumn } from '../../table/tableHelpers';
import { ResizableProTable, type ResizableProTableProps } from '../shared/ResizableTable';

const renderEmptyToolbar = () => [];

export interface DetailTableProps<T extends object>
  extends Omit<ResizableProTableProps<T, Record<string, unknown>>, 'search' | 'columns'> {
  columns?: LocalSortableColumn<T>[];
  remoteFn?: (params: { page: number; pageSize: number }) => Promise<{ list?: T[]; total?: number }>;
  remoteParams?: Record<string, unknown>;
  /**
   * 结构化行操作：传入后自动在列尾追加统一的三点菜单操作列
   * （固定右侧、固定列宽），行内不再手写按钮组。
   */
  rowActions?: (record: T) => TableActionDef<T>[];
}

function hasFixedColumn<T extends object>(columns?: LocalSortableColumn<T>[]): boolean {
  return columns?.some((column) => Boolean(column.fixed)) ?? false;
}

function mergeClassName(...names: Array<string | undefined>): string {
  return names.filter(Boolean).join(' ');
}

function disableImplicitSorting<T extends object>(
  columns?: LocalSortableColumn<T>[],
): LocalSortableColumn<T>[] | undefined {
  return columns?.map((column) => {
    if (Array.isArray(column.children)) {
      return {
        ...column,
        children: disableImplicitSorting(
          column.children as LocalSortableColumn<T>[],
        ),
      };
    }
    return column.sorter === undefined
      ? { ...column, sorter: false }
      : column;
  });
}

/**
 * @sunxu-layer business
 * @sunxu-domain documents
 * @sunxu-reason Preserves host detail-table defaults and optional server pagination on top of the shared resizable table.
 */
export function DetailTable<T extends Record<string, unknown>>({
  remoteFn,
  remoteParams,
  columns,
  rowActions,
  scroll,
  toolBarRender = renderEmptyToolbar,
  size = 'small',
  pagination = false,
  options = { reload: false, density: false, fullScreen: false, setting: true },
  ...rest
}: DetailTableProps<T>) {
  const { className, ...tableProps } = rest;
  const baseColumns = remoteFn ? disableImplicitSorting(columns) : columns;
  const tableColumns = rowActions
    ? [
        ...(baseColumns ?? []),
        createActionColumn<T>(rowActions),
      ]
    : baseColumns;
  const request: ProTableProps<T, Record<string, unknown>>['request'] = remoteFn
    ? async (params) => {
        const result = await remoteFn({
          page: params.current ?? 1,
          pageSize: params.pageSize ?? 10,
          ...remoteParams,
        } as { page: number; pageSize: number });
        return { data: result.list ?? [], total: result.total ?? 0, success: true };
      }
    : undefined;
  const tableScroll = scroll ?? (hasFixedColumn(columns) ? { x: 'max-content' } : undefined);

  return (
    <ResizableProTable<T>
      className={mergeClassName('sxw-detail-table', className)}
      search={false}
      columns={tableColumns}
      fitContainerHeight={false}
      toolBarRender={toolBarRender}
      size={size}
      pagination={remoteFn ? { pageSize: 10 } : pagination}
      showRowIndex={false}
      options={options}
      request={request}
      scroll={tableScroll}
      {...tableProps}
    />
  );
}
