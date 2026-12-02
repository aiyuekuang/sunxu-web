import type { ProColumns } from '@ant-design/pro-components';
import { App } from 'antd';
import React from 'react';
import { RowActions, type RowActionItem } from '../../components/RowActions';
import { useHostPermissionChecker } from '../providers/BusinessUiProvider';

/**
 * 统一操作列宽度。行操作一律收进三点菜单，列宽固定，不再随按钮数量伸缩。
 */
export const TABLE_ROW_ACTION_COLUMN_WIDTH = 48;

export const TABLE_ROW_ACTIONS = Symbol('sxw-table-row-actions');

/**
 * 结构化行操作定义。操作列通过它描述动作，由库统一渲染成三点菜单。
 *
 * `onClick` 使用闭包形态（调用方在 `actionsFn(record)` 时自行捕获行数据），
 * 与宿主既有 `createActionColumn` 调用习惯保持一致。
 */
export interface TableActionDef<T = Record<string, unknown>> {
  key: string;
  /** 按钮文字（菜单项标签）。 */
  label: string;
  /** 点击回调；confirm 类异步操作 resolve 即视为成功。standalone render 形态可省略。 */
  onClick?: () => unknown | Promise<unknown>;
  /** 设置后点击先弹确认框，确认后才执行 onClick。 */
  confirm?:
    | string
    | {
        title: string;
        content?: string;
        danger?: boolean;
        okText?: string;
        cancelText?: string;
      };
  /** 危险操作（红色菜单项）。 */
  danger?: boolean;
  /** 权限码；宿主权限结果（BusinessUiProvider）不含该权限时不渲染。 */
  permission?: string;
  /** 业务条件，false 时不渲染。 */
  visible?: boolean;
  /** 置灰禁用；配合 disabledReason 在菜单项下展示原因说明。 */
  disabled?: boolean;
  /** 禁用原因（tooltip + 菜单内灰字），仅 disabled 时生效。 */
  disabledReason?: string;
  /** 仅 confirm 类异步操作：成功后的提示文案。 */
  successMessage?: string;
  /** 仅 confirm 类异步操作：成功后的附加回调（如刷新列表）。 */
  onSuccess?: () => void;
  /**
   * 需要自定义交互时直接渲染。用于已有统一动作控件（如按详情动作加载的
   * “更多操作”）嵌入操作列，避免再套一层链接按钮或复制状态机判断。
   */
  render?: () => React.ReactNode;
  /**
   * 该操作本身已提供完整的行入口（自带三点菜单）。单独可见时直接使用其菜单，
   * 不再包裹公共 RowActions。
   */
  standalone?: boolean;
}

export type TableRowActionColumnMeta<T = Record<string, unknown>> = {
  [TABLE_ROW_ACTIONS]?: (record: T) => TableActionDef<T>[];
};

export function isTableActionVisible<T>(
  def: TableActionDef<T>,
  hasPermission?: (permission: string) => boolean,
): boolean {
  return (
    def.visible !== false &&
    (!def.permission || hasPermission?.(def.permission) === true)
  );
}

function isEditAction(def: TableActionDef) {
  return def.key === 'edit' || def.label === '编辑';
}

function resolveActionsFromColumns<T>(
  columns: ProColumns<T>[] | undefined,
  record: T,
  hasPermission?: (permission: string) => boolean,
): TableActionDef<T>[] {
  const actions: TableActionDef<T>[] = [];
  const visit = (items: ProColumns<T>[] | undefined) => {
    items?.forEach((item) => {
      const column = item as ProColumns<T> & TableRowActionColumnMeta<T>;
      const children = column.children as ProColumns<T>[] | undefined;
      if (children?.length) {
        visit(children);
      }

      const resolver = column[TABLE_ROW_ACTIONS];
      if (!resolver) return;
      actions.push(
        ...resolver(record).filter((def) =>
          isTableActionVisible(def, hasPermission),
        ),
      );
    });
  };

  visit(columns);
  return actions;
}

/**
 * 从列定义中解析行编辑动作（供宿主 actionIntentRoute 等能力消费）。
 */
export function resolveTableRowEditAction<T>(
  columns: ProColumns<T>[] | undefined,
  record: T,
  hasPermission?: (permission: string) => boolean,
) {
  return resolveActionsFromColumns(columns, record, hasPermission).find(
    isEditAction,
  );
}

function ActionColumnContent<T extends object>({
  defs,
}: {
  defs: TableActionDef<T>[];
}) {
  const hasPermission = useHostPermissionChecker();
  const { message } = App.useApp();
  const visibleDefs = defs.filter((def) =>
    isTableActionVisible(def, hasPermission),
  );
  const standalone =
    visibleDefs.length === 1 && visibleDefs[0].standalone && visibleDefs[0].render
      ? visibleDefs[0]
      : undefined;
  if (standalone?.render) {
    return (
      <span onClick={(event) => event.stopPropagation()}>
        {standalone.render()}
      </span>
    );
  }
  const actions: RowActionItem[] = visibleDefs.map((def) => {
    const confirm =
      typeof def.confirm === 'string' ? { title: def.confirm } : def.confirm;
    return {
      key: def.key,
      label: def.label,
      danger: def.danger,
      disabled: def.disabled,
      disabledReason: def.disabled ? def.disabledReason : undefined,
      confirm:
        confirm && {
          title: confirm.title,
          description: confirm.content,
          danger: confirm.danger ?? def.danger,
          okText: confirm.okText ?? def.label,
          cancelText: confirm.cancelText,
        },
      onClick: async () => {
        await def.onClick?.();
        if (confirm) {
          if (def.successMessage) message.success(def.successMessage);
          def.onSuccess?.();
        }
      },
    };
  });

  return <RowActions actions={actions} />;
}

/**
 * 创建统一的三点菜单操作列。
 *
 * 用结构化动作定义渲染共享行操作菜单；列宽固定为
 * {@link TABLE_ROW_ACTION_COLUMN_WIDTH}，固定在右侧。
 * 自包含的单个 standalone 操作可直接渲染。
 *
 * @example
 * createActionColumn<WorkOrderOperation>((record) => [
 *   { key: 'report', label: '报工', onClick: () => handleReport(record) },
 *   { key: 'remove', label: '删除', danger: true, confirm: '确认删除？', onClick: () => handleDelete(record.id) },
 * ])
 */
export function createActionColumn<T extends object = Record<string, unknown>>(
  actionsFn: (record: T) => TableActionDef<T>[],
  options?: {
    /** 是否固定到右侧，默认固定；嵌套表格或紧凑表格可关闭 */
    fixed?: 'right' | false;
  },
): {
  title: string;
  key: string;
  dataIndex: string;
  valueType: 'option';
  search: false;
  width: number;
  minConstraints: number;
  maxConstraints: number;
  resizable: false;
  align: 'center';
  fixed?: 'right';
  render: (_: unknown, record: T) => React.ReactNode;
} & TableRowActionColumnMeta<T> {
  const width = TABLE_ROW_ACTION_COLUMN_WIDTH;
  const fixed = options?.fixed === false ? undefined : (options?.fixed ?? 'right');

  const column: {
    title: string;
    key: string;
    dataIndex: string;
    valueType: 'option';
    search: false;
    width: number;
    minConstraints: number;
    maxConstraints: number;
    resizable: false;
    align: 'center';
    fixed?: 'right';
    render: (_: unknown, record: T) => React.ReactNode;
  } & TableRowActionColumnMeta<T> = {
    title: '',
    key: 'actions',
    dataIndex: '__actions',
    valueType: 'option',
    search: false,
    width,
    minConstraints: width,
    maxConstraints: width,
    resizable: false,
    align: 'center',
    ...(fixed ? { fixed } : {}),
    render: (_: unknown, record: T) => {
      const defs = actionsFn(record);
      return <ActionColumnContent defs={defs} />;
    },
  };

  // 标记必须可枚举：列在表格内部会被 `{ ...column }` 包装，不可枚举的符号会被丢掉，
  // 紧凑模式就会给已经自带三点菜单的动作列再套一层。
  Object.defineProperty(column, TABLE_ROW_ACTIONS, {
    value: actionsFn,
    enumerable: true,
  });

  return column;
}
