import { MoreOutlined } from '@ant-design/icons';
import { Button, Dropdown, Space, Tooltip, Typography, type MenuProps } from 'antd';
import type { ReactNode } from 'react';

type StandardRowActionKind = 'view' | 'edit' | 'delete';

export type RowActionPlacement = 'inline' | 'overflow' | 'auto';

export type RowActionItem = {
  key: string;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  icon?: ReactNode;
  /** Direct users default to the overflow menu; schema workbenches pass `auto`. */
  placement?: RowActionPlacement;
  /** Higher values stay inline first when `placement` is `auto`. */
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
  /** Maximum number of automatic actions shown inline; explicit inline actions are not counted. */
  maxInline?: number;
  overflowLabel?: string;
};

function actionLabel(action: RowActionItem): ReactNode {
  return action.kind ? standardLabels[action.kind] : action.label;
}

/**
 * @sunxu-layer composite
 * @sunxu-page list
 * @sunxu-reason Presents stable row actions inline or in an overflow menu while action meaning and authorization remain host-owned.
 *
 * Direct use defaults to an overflow menu because this component cannot infer task frequency. List schemas can opt into `auto`,
 * where safe high-priority actions stay inline and lower-priority or dangerous actions move into the menu.
 */
export function RowActions({
  actions,
  ariaLabel = '更多操作',
  className,
  maxInline = 2,
  overflowLabel = '更多操作',
}: RowActionsProps) {
  const validActions = actions.filter(Boolean);
  if (validActions.length === 0) return null;

  const automatic = validActions
    .map((action, index) => ({ action, index }))
    .filter(({ action }) => (action.placement ?? 'overflow') === 'auto')
    .sort((left, right) => {
      const priority = (item: RowActionItem) =>
        item.priority ?? (isDanger(item) ? Number.NEGATIVE_INFINITY : 0);
      return priority(right.action) - priority(left.action) || left.index - right.index;
    });
  const inlineKeys = new Set(
    validActions
      .filter((action) => action.placement === 'inline')
      .map((action) => action.key),
  );
  for (const { action } of automatic.slice(0, Math.max(0, maxInline))) {
    inlineKeys.add(action.key);
  }

  const inlineActions = validActions.filter((action) => inlineKeys.has(action.key));
  const overflowActions = validActions.filter((action) => !inlineKeys.has(action.key));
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
  for (const action of overflowActions) {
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
      {inlineActions.map((action) => {
        const button = (
          <Button
            key={action.key}
            aria-hidden={action.disabled && action.disabledReason ? true : undefined}
            danger={isDanger(action)}
            disabled={action.disabled}
            icon={action.icon}
            onClick={action.onClick}
            size="small"
            type="link"
          >
            {actionLabel(action)}
          </Button>
        );
        return action.disabled && action.disabledReason ? (
          <Tooltip key={action.key} title={action.disabledReason}>
            <span
              role="button"
              aria-disabled="true"
              aria-label={`${typeof actionLabel(action) === 'string' || typeof actionLabel(action) === 'number' ? String(actionLabel(action)) : action.key}，暂不可用：${action.disabledReason}`}
              tabIndex={0}
            >
              {button}
            </span>
          </Tooltip>
        ) : (
          button
        );
      })}
      {overflowActions.length > 0 ? (
        <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="bottomRight">
          <Button
            aria-label={ariaLabel}
            title={overflowLabel}
            icon={<MoreOutlined aria-hidden="true" />}
            size="small"
            type="text"
          />
        </Dropdown>
      ) : null}
    </Space>
  );
}
