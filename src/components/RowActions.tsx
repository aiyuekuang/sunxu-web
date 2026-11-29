import { MoreOutlined } from '@ant-design/icons';
import { Button, Dropdown, Space, Typography, type MenuProps } from 'antd';
import type { ReactNode } from 'react';
import { markCompleteRowActionMenu } from './rowActionMenuMarker';

type StandardRowActionKind = 'view' | 'edit' | 'delete';

/** @deprecated Retained for compatibility; all actions render in the overflow menu. */
export type RowActionPlacement = 'inline' | 'overflow' | 'auto';

export type RowActionItem = {
  key: string;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  icon?: ReactNode;
  /** @deprecated Row actions always render in the overflow menu. */
  placement?: RowActionPlacement;
  /** @deprecated Row actions no longer use inline priority. */
  priority?: number;
  /** Groups overflow actions under a named menu heading. */
  group?: string;
  /** Child items render as a menu group. */
  children?: RowActionItem[];
} & (
  | { kind: StandardRowActionKind; label?: never }
  | { kind?: never; label: ReactNode }
);

const standardLabels: Record<StandardRowActionKind, string> = {
  view: '查看',
  edit: '编辑',
  delete: '删除',
};

const isDanger = (action: RowActionItem) => action.danger ?? action.kind === 'delete';

export type RowActionsProps = {
  actions: readonly RowActionItem[];
  /** Accessible name for the overflow trigger; defaults to “更多操作”. */
  ariaLabel?: string;
  className?: string;
  /** @deprecated All row actions render in the overflow menu. */
  maxInline?: number;
  overflowLabel?: string;
};

function actionLabel(action: RowActionItem): ReactNode {
  return action.kind ? standardLabels[action.kind] : action.label;
}

/**
 * @sunxu-layer composite
 * @sunxu-page list
 * @sunxu-reason Presents all row actions in one overflow menu while action meaning and authorization remain host-owned.
 *
 * Legacy placement and priority fields remain accepted for source compatibility but do not change presentation.
 */
export function RowActions({
  actions,
  ariaLabel = '更多操作',
  className,
  maxInline,
  overflowLabel = '更多操作',
}: RowActionsProps) {
  const validActions = actions.filter(Boolean);
  if (validActions.length === 0) return null;
  void maxInline;
  const toMenuItem = (action: RowActionItem): NonNullable<MenuProps['items']>[number] => ({
    key: action.key,
    label: action.disabled && action.disabledReason ? (
      <span>
        <span>{actionLabel(action)}</span>
        <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>{action.disabledReason}</Typography.Text>
      </span>
    ) : actionLabel(action),
    icon: action.icon,
    danger: isDanger(action),
    disabled: action.disabled,
    title: action.disabledReason,
    onClick: action.children?.length ? undefined : action.onClick,
    children: action.children?.filter(Boolean).map(toMenuItem),
  });
  const groupedOverflow = new Map<string, RowActionItem[]>();
  for (const action of validActions) {
    const groupKey = action.group ?? '';
    groupedOverflow.set(groupKey, [...(groupedOverflow.get(groupKey) ?? []), action]);
  }
  const menuItems: MenuProps['items'] = [];
  for (const [group, groupedActions] of groupedOverflow) {
    const items = groupedActions.flatMap((action, index) => {
      const item = toMenuItem(action);
      return isDanger(action) && index > 0 ? [{ type: 'divider' as const }, item] : [item];
    });
    menuItems.push(...(group
      ? [{ type: 'group' as const, key: `group:${group}`, label: group, children: items }]
      : items));
  }

  return (
    <Space className={['sxw-row-actions', className].filter(Boolean).join(' ')} size={4} wrap>
      <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="bottomRight">
        <Button
          aria-label={ariaLabel}
          title={overflowLabel}
          icon={<MoreOutlined aria-hidden="true" />}
          size="small"
          type="text"
        />
      </Dropdown>
    </Space>
  );
}

markCompleteRowActionMenu(RowActions);
