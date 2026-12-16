import {
  ExclamationCircleOutlined,
  LoadingOutlined,
  MoreOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { Alert, Button, Dropdown, Modal, Typography, type MenuProps } from 'antd';
import { useEffect, useRef, useState, type ReactNode } from 'react';

type StandardRowActionKind = 'view' | 'edit' | 'delete';

export type RowActionConfirmation = {
  title: ReactNode;
  description?: ReactNode;
  okText?: string;
  cancelText?: string;
  danger?: boolean;
};

export type RowActionItem = {
  key: string;
  onClick?: () => unknown | Promise<unknown>;
  confirm?: RowActionConfirmation;
  danger?: boolean;
  dividerBefore?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  icon?: ReactNode;
  /** Groups overflow actions under a named menu heading. */
  group?: string;
  children?: readonly RowActionItem[];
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

type RowActionSource =
  | { actions: readonly RowActionItem[]; loadActions?: never; loadKey?: never; missingLabel?: never }
  | {
      actions?: never;
      loadActions: (signal: AbortSignal) => Promise<readonly RowActionItem[] | null>;
      /** Identity of the record whose actions are loaded. */
      loadKey: string;
      missingLabel?: string;
    };

export type RowActionsProps = RowActionSource & {
  ariaLabel?: string;
  className?: string;
  overflowLabel?: string;
  onActionError?: (error: unknown) => void;
};

type LoadResult =
  | { status: 'loading' | 'error' | 'missing' }
  | { status: 'ready'; actions: readonly RowActionItem[] };

function actionLabel(action: RowActionItem): ReactNode {
  return action.kind ? standardLabels[action.kind] : action.label;
}

const actionErrorText = (error: unknown) =>
  error instanceof Error && error.message ? error.message : '操作未完成，请重试。';

// Leave room for the popup offset and the viewport edge on either side of the trigger.
const popupClearance = 16;

function getMenuAvailableHeight(trigger: HTMLElement): number | null {
  const rect = trigger.getBoundingClientRect();
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop ?? 0;
  const bottom = top + (viewport?.height ?? window.innerHeight);
  if (rect.bottom <= top || rect.top >= bottom) return null;
  return Math.max(1, Math.floor(Math.max(rect.top - top, bottom - rect.bottom) - popupClearance));
}

/**
 * @sunxu-layer composite
 * @sunxu-page list
 * @sunxu-reason Renders one row-action menu for supplied or on-demand action definitions.
 */
export function RowActions({
  actions,
  loadActions,
  loadKey,
  missingLabel = '未找到记录',
  ariaLabel = '更多操作',
  className,
  overflowLabel = '更多操作',
  onActionError,
}: RowActionsProps) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<LoadResult>({ status: 'loading' });
  const [confirmedAction, setConfirmedAction] = useState<RowActionItem>();
  const [confirming, setConfirming] = useState(false);
  const [actionError, setActionError] = useState<string>();
  const [menuMaxHeight, setMenuMaxHeight] = useState<number>();
  const triggerRef = useRef<HTMLButtonElement | HTMLAnchorElement>(null);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setOpen(false);
    setResult({ status: 'loading' });
    setConfirmedAction(undefined);
    setActionError(undefined);
    return () => requestRef.current?.abort();
  }, [loadKey]);

  useEffect(() => {
    if (!open) return;
    const updateMenuHeight = () => {
      const height = triggerRef.current ? getMenuAvailableHeight(triggerRef.current) : null;
      if (height === null) {
        setOpen(false);
        requestRef.current?.abort();
      } else {
        setMenuMaxHeight(height);
      }
    };
    updateMenuHeight();
    window.addEventListener('resize', updateMenuHeight);
    window.addEventListener('scroll', updateMenuHeight, true);
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', updateMenuHeight);
    viewport?.addEventListener('scroll', updateMenuHeight);
    return () => {
      window.removeEventListener('resize', updateMenuHeight);
      window.removeEventListener('scroll', updateMenuHeight, true);
      viewport?.removeEventListener('resize', updateMenuHeight);
      viewport?.removeEventListener('scroll', updateMenuHeight);
    };
  }, [open]);

  const fetchActions = async () => {
    if (!loadActions) return;
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setResult({ status: 'loading' });
    try {
      const next = await loadActions(controller.signal);
      if (!controller.signal.aborted) {
        setResult(next === null ? { status: 'missing' } : { status: 'ready', actions: next });
      }
    } catch {
      if (!controller.signal.aborted) setResult({ status: 'error' });
    }
  };

  const closeMenu = () => {
    setOpen(false);
    requestRef.current?.abort();
  };

  const reportActionError = (error: unknown) => {
    if (onActionError) onActionError(error);
    else setActionError(actionErrorText(error));
  };

  const selectAction = (action: RowActionItem) => {
    closeMenu();
    setActionError(undefined);
    if (action.confirm) {
      setConfirmedAction(action);
    } else {
      try {
        void Promise.resolve(action.onClick?.()).catch(reportActionError);
      } catch (error) {
        reportActionError(error);
      }
    }
  };

  const activeActions = actions ?? (result.status === 'ready' ? result.actions : []);
  if (!loadActions && activeActions.length === 0) return null;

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
    onClick: action.children?.length ? undefined : () => selectAction(action),
    children: action.children?.map(toMenuItem),
  });

  const actionGroups = new Map<string, RowActionItem[]>();
  for (const action of activeActions) {
    const group = action.group ?? '';
    const groupActions = actionGroups.get(group);
    if (groupActions) groupActions.push(action);
    else actionGroups.set(group, [action]);
  }
  const menuItems: NonNullable<MenuProps['items']> = [];
  if (actionError && !confirmedAction) {
    menuItems.push({ key: '__action-error', label: actionError, danger: true, disabled: true });
  }
  if (loadActions && result.status === 'loading') {
    menuItems.push({
      key: '__loading',
      label: '正在加载可用操作…',
      icon: <LoadingOutlined aria-hidden="true" spin />,
      disabled: true,
    });
  } else if (loadActions && result.status === 'error') {
    menuItems.push({
      key: '__retry',
      label: '加载失败，点击重试',
      icon: <ReloadOutlined aria-hidden="true" />,
      onClick: () => void fetchActions(),
    });
  } else if (loadActions && result.status === 'missing') {
    menuItems.push({
      key: '__missing',
      label: missingLabel,
      icon: <ExclamationCircleOutlined aria-hidden="true" />,
      disabled: true,
    });
  } else if (activeActions.length === 0) {
    menuItems.push({ key: '__empty', label: '暂无可用操作', disabled: true });
  } else {
    for (const [group, groupedActions] of actionGroups) {
      const items = groupedActions.flatMap((action, index) => {
        const item = toMenuItem(action);
        return index > 0 && (action.dividerBefore || (isDanger(action) && !isDanger(groupedActions[index - 1])))
          ? [{ type: 'divider' as const }, item]
          : [item];
      });
      menuItems.push(...(group
        ? [{ type: 'group' as const, key: `group:${group}`, label: group, children: items }]
        : items));
    }
  }
  const confirmation = confirmedAction?.confirm;

  return (
    <span
      className={['sxw-row-actions', className].filter(Boolean).join(' ')}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <Dropdown
        menu={{ items: menuItems, onClick: ({ domEvent }) => domEvent.stopPropagation() }}
        trigger={['click']}
        placement="bottomRight"
        getPopupContainer={() => document.body}
        styles={{ menu: { maxHeight: menuMaxHeight, overflowY: 'auto' } }}
        open={open}
        onOpenChange={(nextOpen, { source }) => {
          if (source === 'menu') return;
          if (nextOpen) {
            const height = triggerRef.current ? getMenuAvailableHeight(triggerRef.current) : null;
            if (height === null) return;
            setMenuMaxHeight(height);
            setOpen(true);
            void fetchActions();
          } else {
            closeMenu();
          }
        }}
      >
        <Button
          ref={triggerRef}
          aria-label={ariaLabel}
          title={overflowLabel}
          icon={<MoreOutlined aria-hidden="true" />}
          size="small"
          type="text"
        />
      </Dropdown>
      {confirmation ? (
        <Modal
          open
          title={confirmation.title}
          okText={confirmation.okText ?? '确认'}
          cancelText={confirmation.cancelText ?? '取消'}
          okButtonProps={{ danger: confirmation.danger ?? (confirmedAction && isDanger(confirmedAction)) }}
          confirmLoading={confirming}
          onCancel={() => {
            if (!confirming) setConfirmedAction(undefined);
          }}
          onOk={async () => {
            if (confirming) return;
            setConfirming(true);
            setActionError(undefined);
            try {
              await confirmedAction?.onClick?.();
              setConfirmedAction(undefined);
            } catch (error) {
              onActionError?.(error);
              setActionError(actionErrorText(error));
            } finally {
              setConfirming(false);
            }
          }}
        >
          {actionError ? <Alert type="error" title={actionError} showIcon /> : null}
          {confirmation.description}
        </Modal>
      ) : null}
    </span>
  );
}
