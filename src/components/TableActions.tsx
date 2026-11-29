import { MoreOutlined } from '@ant-design/icons';
import { Button, Dropdown, Space } from 'antd';
import type { ItemType } from 'antd/es/menu/interface';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { isInteractiveActionNode } from './tableActionNodes';
import { markCompleteRowActionMenu } from './rowActionMenuMarker';

interface TableActionsProps {
  /** Action nodes array (supports falsy values from conditional rendering). */
  actions: React.ReactNode[];
  /** Retained for compatibility; all list actions use the overflow menu. */
  max?: number;
}

const actionSpaceStyle: React.CSSProperties = {
  maxWidth: '100%',
  whiteSpace: 'nowrap',
};

const ACTION_TRIGGER_SELECTOR = [
  'button:not(:disabled)',
  'a:not([aria-disabled="true"])',
  'input:not(:disabled)',
  '[role="button"]:not([aria-disabled="true"])',
].join(',');

/**
 * @sunxu-layer composite
 * @sunxu-page list
 * @sunxu-reason Collects host-owned row controls in one accessible overflow menu while preserving their handlers and permissions.
 */
const TableActions: React.FC<TableActionsProps> = ({ actions, max = 3 }) => {
  const actionNodeRefs = useRef(new Map<React.Key, HTMLSpanElement>());
  const [open, setOpen] = useState(false);
  const validActions = useMemo(
    () =>
      actions.filter(
        (action): action is React.ReactElement =>
          React.isValidElement(action) && isInteractiveActionNode(action),
      ),
    [actions],
  );

  const setActionNodeRef = useCallback(
    (key: React.Key, node: HTMLSpanElement | null) => {
      if (node) actionNodeRefs.current.set(key, node);
      else actionNodeRefs.current.delete(key);
    },
    [],
  );

  const handleMenuItemClick = useCallback(
    (key: React.Key, domEvent: React.SyntheticEvent<HTMLElement>) => {
      setOpen(false);
      const target = domEvent.target;
      if (target instanceof Element && target.closest(ACTION_TRIGGER_SELECTOR)) {
        return;
      }

      actionNodeRefs.current
        .get(key)
        ?.querySelector<HTMLElement>(ACTION_TRIGGER_SELECTOR)
        ?.click();
    },
    [],
  );

  const handleActionClickCapture = useCallback(() => {
    setOpen(false);
  }, []);

  if (validActions.length === 0) return null;

  // `max` is compatibility-only: the shared list contract always uses a menu.
  void max;
  const menuItems: ItemType[] = validActions.map((action, index) => {
    const key = `action-${index}`;
    return {
      key,
      label: (
        <span
          ref={(node) => setActionNodeRef(key, node)}
          onClickCapture={handleActionClickCapture}
        >
          {action}
        </span>
      ),
      onClick: ({ domEvent }) => handleMenuItemClick(key, domEvent),
    };
  });

  return (
    <Space
      size={4}
      style={actionSpaceStyle}
      onClick={(event) => event.stopPropagation()}
    >
      <Dropdown
        menu={{ items: menuItems }}
        trigger={['click']}
        open={open}
        onOpenChange={setOpen}
      >
        <Button
          type="link"
          size="small"
          aria-label="更多操作"
          title="更多操作"
          icon={<MoreOutlined />}
        />
      </Dropdown>
    </Space>
  );
};

markCompleteRowActionMenu(TableActions);

export default TableActions;
