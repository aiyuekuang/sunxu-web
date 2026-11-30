import {
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  MoreOutlined,
  SaveOutlined,
  SortAscendingOutlined,
  StarOutlined,
  UpOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Dropdown,
  Form,
  Input,
  Modal,
  Space,
  Spin,
  Select,
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { MenuProps } from 'antd';
import type { KeyboardEvent, ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

export type SavedViewScope = 'system' | 'personal';

export type SavedViewItem = {
  id: string;
  name: string;
  scope: SavedViewScope;
  isDefault?: boolean;
};

export type SavedViewAction = () => void | boolean | Promise<void | boolean>;
export type SavedViewChangeAction = (
  viewId: string,
) => void | boolean | Promise<void | boolean>;

export type SavedViewBarProps = {
  views: readonly SavedViewItem[];
  activeViewId?: string;
  dirty?: boolean;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  maxVisible?: number;
  overflow?: 'menu' | 'select' | 'scroll';
  onChange: SavedViewChangeAction;
  onSave?: SavedViewAction;
  onSaveAs?: (name: string) => void | boolean | Promise<void | boolean>;
  onRename?: (
    viewId: string,
    name: string,
  ) => void | boolean | Promise<void | boolean>;
  onDelete?: SavedViewChangeAction;
  onSetDefault?: SavedViewChangeAction;
  onReorder?: (
    orderedViewIds: string[],
  ) => void | boolean | Promise<void | boolean>;
  trailingActions?: ReactNode;
  onActionError?: (error: unknown) => void;
};

type NameDialog =
  | { mode: 'save-as' }
  | { mode: 'rename'; view: SavedViewItem }
  | null;

function scrollSavedViewIntoViewport(
  container: HTMLDivElement,
  target: HTMLElement,
) {
  const containerRect = container.getBoundingClientRect();
  const visibleLeft = containerRect.left + container.clientLeft;
  const visibleRight = visibleLeft + container.clientWidth;
  const targetRect = target.getBoundingClientRect();

  if (targetRect.width >= container.clientWidth) {
    container.scrollBy({ left: targetRect.left - visibleLeft });
  } else if (targetRect.left < visibleLeft) {
    container.scrollBy({ left: targetRect.left - visibleLeft });
  } else if (targetRect.right > visibleRight) {
    container.scrollBy({ left: targetRect.right - visibleRight });
  }
}

/**
 * @sunxu-layer composite
 *
 * Controlled system/personal list view selector and manager. The host owns persistence,
 * filter/sort/column snapshots, authorization, and the API that applies a selected view.
 */
export function SavedViewBar({
  views,
  activeViewId,
  dirty = false,
  loading = false,
  error: externalError,
  onRetry,
  maxVisible = 5,
  overflow = 'menu',
  onChange,
  onSave,
  onSaveAs,
  onRename,
  onDelete,
  onSetDefault,
  onReorder,
  trailingActions,
  onActionError,
}: SavedViewBarProps) {
  const [pendingViewId, setPendingViewId] = useState<string>();
  const [switchDialogOpen, setSwitchDialogOpen] = useState(false);
  const [sortDialogOpen, setSortDialogOpen] = useState(false);
  const [orderedViewIds, setOrderedViewIds] = useState<string[]>([]);
  const [nameDialog, setNameDialog] = useState<NameDialog>(null);
  const [nameValue, setNameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SavedViewItem>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [scrollPosition, setScrollPosition] = useState<'only' | 'start' | 'middle' | 'end'>('only');
  const tabsRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const sortBaseViewIdsRef = useRef<string[]>([]);
  const scrollTabsRef = useRef<HTMLDivElement>(null);

  const activeView = views.find((view) => view.id === activeViewId);
  const visibleLimit = Math.max(1, Math.floor(maxVisible));
  const visibleViews = overflow === 'scroll'
    ? [...views]
    : views.length <= visibleLimit
    ? [...views]
    : (() => {
        const activeIndex = views.findIndex((view) => view.id === activeViewId);
        if (activeIndex < visibleLimit) return views.slice(0, visibleLimit);
        return [...views.slice(0, visibleLimit - 1), views[activeIndex]];
      })();
  const visibleViewIds = new Set(visibleViews.map((view) => view.id));
  const overflowViews = overflow === 'scroll'
    ? []
    : views.filter((view) => !visibleViewIds.has(view.id));
  const displayedError = externalError ?? error;
  const viewLayoutKey = JSON.stringify(views.map(({ id, name }) => [id, name]));

  const updateScrollPosition = useCallback(() => {
    const container = scrollTabsRef.current;
    if (!container) return;

    if (container.scrollWidth <= container.clientWidth + 1) {
      setScrollPosition((current) => current === 'only' ? current : 'only');
      return;
    }

    const firstView = container.firstElementChild?.getBoundingClientRect();
    const lastView = container.lastElementChild?.getBoundingClientRect();
    if (!firstView || !lastView) return;

    const containerRect = container.getBoundingClientRect();
    const visibleLeft = containerRect.left + container.clientLeft;
    const visibleRight = visibleLeft + container.clientWidth;
    const isRtl = window.getComputedStyle(container).direction === 'rtl';
    const atStart = isRtl
      ? firstView.right <= visibleRight + 1
      : firstView.left >= visibleLeft - 1;
    const atEnd = isRtl
      ? lastView.left >= visibleLeft - 1
      : lastView.right <= visibleRight + 1;
    const nextPosition = atStart ? 'start' : atEnd ? 'end' : 'middle';
    setScrollPosition((current) => current === nextPosition ? current : nextPosition);
  }, []);

  useEffect(() => {
    const scrollToActiveTab = () => {
      if (overflow === 'scroll') {
        const container = scrollTabsRef.current;
        const activeTab = container?.querySelector<HTMLElement>(
          '[aria-pressed="true"]',
        );
        if (container && activeTab) scrollSavedViewIntoViewport(container, activeTab);
        updateScrollPosition();
        return;
      }

      const activeTab = tabsRef.current?.querySelector<HTMLElement>(
        '[role="tab"][aria-selected="true"]',
      );
      activeTab?.scrollIntoView({
        block: 'nearest',
        inline: window.matchMedia('(max-width: 768px)').matches
          ? 'start'
          : 'nearest',
      });
    };
    scrollToActiveTab();
    window.addEventListener('resize', scrollToActiveTab);
    const resizeObserver =
      overflow === 'scroll' && scrollTabsRef.current && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            scrollToActiveTab();
            updateScrollPosition();
          })
        : undefined;
    if (scrollTabsRef.current) resizeObserver?.observe(scrollTabsRef.current);
    return () => {
      window.removeEventListener('resize', scrollToActiveTab);
      resizeObserver?.disconnect();
    };
  }, [activeViewId, overflow, viewLayoutKey, updateScrollPosition]);

  const handleScrollTabsKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement) || !target.hasAttribute('aria-pressed')) {
      return;
    }

    const buttons = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('button[aria-pressed]'),
    );
    const currentIndex = buttons.indexOf(target);
    if (currentIndex < 0 || buttons.length < 2) return;

    let nextIndex: number;
    if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = buttons.length - 1;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const visualStep = event.key === 'ArrowRight' ? 1 : -1;
      const step =
        window.getComputedStyle(event.currentTarget).direction === 'rtl'
          ? -visualStep
          : visualStep;
      nextIndex = Math.max(0, Math.min(buttons.length - 1, currentIndex + step));
    } else {
      return;
    }

    event.preventDefault();
    const nextButton = buttons[nextIndex];
    nextButton?.focus();
    if (nextButton && scrollTabsRef.current) {
      scrollSavedViewIntoViewport(scrollTabsRef.current, nextButton);
    }
  };

  const runAction = async (
    action: () => void | boolean | Promise<void | boolean>,
  ) => {
    if (busyRef.current || loading) return false;
    busyRef.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const result = await action();
      return result !== false;
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : '操作未完成，请检查后重试。');
      onActionError?.(caught);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const requestChange = (nextViewId: string) => {
    if (nextViewId === activeViewId || loading || busy) return;
    if (dirty) {
      setPendingViewId(nextViewId);
      setSwitchDialogOpen(true);
      return;
    }
    void runAction(() => onChange(nextViewId));
  };

  const discardAndSwitch = async () => {
    if (!pendingViewId) return;
    const succeeded = await runAction(() => onChange(pendingViewId));
    if (succeeded) {
      setSwitchDialogOpen(false);
      setPendingViewId(undefined);
    }
  };

  const saveAndSwitch = async () => {
    if (!pendingViewId || !onSave) return;
    const saved = await runAction(onSave);
    if (!saved) return;
    const switched = await runAction(() => onChange(pendingViewId));
    if (switched) {
      setSwitchDialogOpen(false);
      setPendingViewId(undefined);
    }
  };

  const openNameDialog = (dialog: Exclude<NameDialog, null>) => {
    setNameValue(dialog.mode === 'rename' ? dialog.view.name : '');
    setNameDialog(dialog);
    setError(undefined);
  };

  const submitNameDialog = async () => {
    const normalizedName = nameValue.trim();
    if (!normalizedName || !nameDialog) return;
    const action =
      nameDialog.mode === 'save-as'
        ? () => onSaveAs?.(normalizedName)
        : () => onRename?.(nameDialog.view.id, normalizedName);
    const succeeded = await runAction(action);
    if (succeeded) setNameDialog(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !onDelete) return;
    const succeeded = await runAction(() => onDelete(deleteTarget.id));
    if (succeeded) setDeleteTarget(undefined);
  };

  const openSortDialog = () => {
    const currentViewIds = views.map((view) => view.id);
    sortBaseViewIdsRef.current = currentViewIds;
    setOrderedViewIds(currentViewIds);
    setSortDialogOpen(true);
  };

  const moveView = (viewId: string, direction: -1 | 1) => {
    setOrderedViewIds((current) => {
      const currentIndex = current.indexOf(viewId);
      const targetIndex = currentIndex + direction;
      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= current.length) {
        return current;
      }
      const next = [...current];
      [next[currentIndex], next[targetIndex]] = [
        next[targetIndex],
        next[currentIndex],
      ];
      return next;
    });
  };

  const saveViewOrder = async () => {
    if (!onReorder) return;
    const currentViewIds = views.map((view) => view.id);
    const requestedViewIds = new Set(orderedViewIds);
    if (
      currentViewIds.some((viewId, index) => viewId !== sortBaseViewIdsRef.current[index]) ||
      orderedViewIds.length !== currentViewIds.length ||
      requestedViewIds.size !== orderedViewIds.length ||
      currentViewIds.some((viewId) => !requestedViewIds.has(viewId))
    ) {
      const error = new Error('视图列表已更新，当前排序未保存。请关闭后重新打开排序。');
      setError(error.message);
      onActionError?.(error);
      return;
    }
    const succeeded = await runAction(() => onReorder(orderedViewIds));
    if (succeeded) setSortDialogOpen(false);
  };

  const getViewMenuItems = (view: SavedViewItem): MenuProps['items'] => [
      ...(onSetDefault && !view.isDefault
        ? [{ key: 'default', icon: <StarOutlined />, label: '设为默认' }]
        : []),
      ...(view.scope === 'personal' && onRename
        ? [{ key: 'rename', icon: <EditOutlined />, label: '重命名' }]
        : []),
      ...(view.scope === 'personal' && onDelete
        ? [{ key: 'delete', icon: <DeleteOutlined />, label: '删除', danger: true }]
        : []),
  ];

  const renderViewMenuAction = (view: SavedViewItem) => {
    const menuItems = getViewMenuItems(view) ?? [];
    if (!menuItems.length) return null;

    const handleMenuClick: MenuProps['onClick'] = ({ key }) => {
      if (key === 'default' && onSetDefault) {
        void runAction(() => onSetDefault(view.id));
      } else if (key === 'rename' && onRename) {
        openNameDialog({ mode: 'rename', view });
      } else if (key === 'delete' && onDelete) {
        setDeleteTarget(view);
      }
    };

    return (
      <Dropdown
        trigger={['click']}
        menu={{ items: menuItems, onClick: handleMenuClick }}
        popupRender={(menuNode) => (
          <div
            onClick={(event) => event.stopPropagation()}
            onMouseDown={(event) => event.stopPropagation()}
          >
            {menuNode}
          </div>
        )}
      >
        <Button
          aria-label={`管理视图：${view.name}`}
          className="sxw-saved-view-bar__tab-menu"
          disabled={loading || busy}
          icon={<MoreOutlined aria-hidden="true" />}
          onClick={(event) => event.stopPropagation()}
          onMouseDown={(event) => event.stopPropagation()}
          size="small"
          type="text"
        />
      </Dropdown>
    );
  };

  const renderViewLabel = (view: SavedViewItem, scrollable = false) => (
    <span
      className={`sxw-saved-view-bar__tab-label${scrollable ? ' sxw-saved-view-bar__tab-label--scroll' : ''}`}
    >
      <span className="sxw-saved-view-bar__tab-text">{view.name}</span>
      {view.isDefault ? (
        <Tag className="sxw-saved-view-bar__default-tag" color="blue">
          默认
        </Tag>
      ) : null}
    </span>
  );

  const tabItems =
    overflow === 'scroll'
      ? []
      : visibleViews.map((view) => ({
          key: view.id,
          label: (
            <span className="sxw-saved-view-bar__tab-content">
              {renderViewLabel(view)}
              {renderViewMenuAction(view)}
            </span>
          ),
          children: null,
        }));
  const sortAction = onReorder ? (
    <Tooltip title="调整视图栏顺序">
      <Button
        disabled={loading || busy || views.length < 2}
        icon={<SortAscendingOutlined aria-hidden="true" />}
        onClick={openSortDialog}
        size="small"
        type="text"
      >
        排序
      </Button>
    </Tooltip>
  ) : null;

  return (
    <div className="sxw-saved-view-bar" role="group" aria-label="列表视图">
      <div className="sxw-saved-view-bar__row">
        <div className="sxw-saved-view-bar__views">
          <div
            className={`sxw-saved-view-bar__tabs${overflow === 'scroll' ? ' sxw-saved-view-bar__tabs--scroll' : ''}`}
            aria-busy={loading}
            ref={tabsRef}
          >
            <Spin
              classNames={{
                root: 'sxw-saved-view-bar__tabs-spin',
                container: 'sxw-saved-view-bar__tabs-spin-container',
              }}
              spinning={loading}
              size="small"
            >
              {overflow === 'scroll' ? (
                <div
                  aria-label="视图选择"
                  className="sxw-saved-view-bar__scroll-tabs"
                  data-scroll-position={scrollPosition}
                  ref={scrollTabsRef}
                  role="group"
                  onKeyDown={handleScrollTabsKeyDown}
                  onScroll={updateScrollPosition}
                  onFocusCapture={(event) => {
                    const target = event.target;
                    if (target instanceof HTMLButtonElement && target.hasAttribute('aria-pressed')) {
                      scrollSavedViewIntoViewport(event.currentTarget, target);
                    }
                  }}
                >
                  {views.map((view) => (
                    <div className="sxw-saved-view-bar__scroll-view" key={view.id}>
                      <Button
                        aria-pressed={view.id === activeViewId}
                        className="sxw-saved-view-bar__scroll-tab"
                        disabled={loading || busy}
                        onClick={() => requestChange(view.id)}
                        size="small"
                        type="text"
                      >
                        {renderViewLabel(view, true)}
                      </Button>
                      {renderViewMenuAction(view)}
                    </div>
                  ))}
                </div>
              ) : (
                <Tabs
                  activeKey={activeViewId}
                  animated={false}
                  classNames={{
                    root: 'sxw-saved-view-bar__tabs-root',
                    item: 'sxw-saved-view-bar__tabs-item',
                    indicator: 'sxw-saved-view-bar__tabs-indicator',
                    header: 'sxw-saved-view-bar__tabs-header',
                  }}
                  styles={{ header: { marginBlockEnd: 0 } }}
                  items={tabItems}
                  onChange={requestChange}
                  size="small"
                  tabBarGutter={12}
                />
              )}
            </Spin>
          </div>
          {overflowViews.length ? (
            overflow === 'select' ? (
              <Select
                aria-label="其他列表视图"
                className="sxw-saved-view-bar__overflow-select"
                placeholder="更多视图"
                options={overflowViews.map((view) => ({ value: view.id, label: view.name }))}
                onChange={requestChange}
                disabled={loading || busy}
                showSearch
                optionFilterProp="label"
              />
            ) : (
              <Dropdown
                trigger={['click']}
                menu={{
                  items: overflowViews.map((view) => ({ key: view.id, label: view.name })),
                  onClick: ({ key }) => requestChange(String(key)),
                }}
              >
                <Button aria-label="更多列表视图" disabled={loading || busy} size="small">
                  更多视图 <DownOutlined aria-hidden="true" />
                </Button>
              </Dropdown>
            )
          ) : null}
        </div>
        <Space size={6} className="sxw-saved-view-bar__actions">
          {sortAction}
          {trailingActions}
          {dirty ? <Tag color="orange">未保存</Tag> : null}
          {activeView?.scope === 'personal' && onSave ? (
            <Tooltip title="更新当前视图">
              <Button
                className="sxw-saved-view-bar__save-action"
                disabled={loading || !dirty}
                icon={<SaveOutlined aria-hidden="true" />}
                loading={busy}
                onClick={() => void runAction(onSave)}
                size="small"
              >
                保存
              </Button>
            </Tooltip>
          ) : null}
          {onSaveAs ? (
            <Button
              className="sxw-saved-view-bar__save-action"
              size="small"
              loading={busy}
              disabled={loading}
              onClick={() => openNameDialog({ mode: 'save-as' })}
            >
              {activeView ? '另存为' : '保存为视图'}
            </Button>
          ) : null}
        </Space>
      </div>

      {displayedError ? (
        <Alert
          className="sxw-saved-view-bar__error"
          type="error"
          showIcon
          message={displayedError}
          action={onRetry ? <Button size="small" onClick={onRetry}>重试</Button> : undefined}
          role="alert"
        />
      ) : null}

      <Modal
        title="当前视图有未保存修改"
        width="min(520px, calc(100vw - 32px))"
        open={switchDialogOpen}
        closable={!busy && !loading}
        mask={{ closable: !busy && !loading }}
        keyboard={!busy && !loading}
        onCancel={() => {
          if (busy || loading) return;
          setSwitchDialogOpen(false);
          setPendingViewId(undefined);
          setError(undefined);
        }}
        footer={
          <Space wrap>
            <Button
              disabled={busy}
              onClick={() => {
                setSwitchDialogOpen(false);
                setPendingViewId(undefined);
              }}
            >
              取消
            </Button>
            <Button danger loading={busy} onClick={() => void discardAndSwitch()}>
              放弃修改并切换
            </Button>
            {onSave ? (
              <Button type="primary" loading={busy} onClick={() => void saveAndSwitch()}>
                保存并切换
              </Button>
            ) : null}
          </Space>
        }
      >
        {error ? <Alert type="error" showIcon message={error} role="alert" /> : null}
        保存会更新当前视图；放弃修改则直接切换到目标视图。
      </Modal>

      <Modal
        title={
          nameDialog?.mode === 'rename'
            ? '重命名视图'
            : activeView
              ? '另存为视图'
              : '保存为视图'
        }
        open={Boolean(nameDialog)}
        confirmLoading={busy}
        closable={!busy && !loading}
        mask={{ closable: !busy && !loading }}
        keyboard={!busy && !loading}
        okText="保存"
        cancelText="取消"
        width="min(440px, calc(100vw - 32px))"
        okButtonProps={{ disabled: !nameValue.trim() || loading }}
        onCancel={() => {
          if (!busy && !loading) setNameDialog(null);
        }}
        onOk={() => void submitNameDialog()}
      >
        {error ? <Alert type="error" showIcon message={error} role="alert" /> : null}
        <Form layout="vertical">
          <Form.Item label="视图名称" required>
            <Input
              aria-label="视图名称"
              autoFocus
              disabled={busy || loading}
              maxLength={40}
              showCount
              value={nameValue}
              onChange={(event) => setNameValue(event.target.value)}
              onPressEnter={() => void submitNameDialog()}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        cancelText="取消"
        confirmLoading={busy}
        okButtonProps={{ disabled: orderedViewIds.length < 2 || loading }}
        okText="保存排序"
        open={sortDialogOpen}
        title="排序视图"
        width="min(440px, calc(100vw - 32px))"
        onCancel={() => {
          if (!busy && !loading) setSortDialogOpen(false);
        }}
        onOk={() => void saveViewOrder()}
      >
        <ol className="sxw-saved-view-bar__sort-list" aria-label="视图顺序">
          {orderedViewIds.map((viewId, index) => {
            const view = views.find((item) => item.id === viewId);
            if (!view) return null;
            return (
              <li className="sxw-saved-view-bar__sort-item" key={view.id}>
                <Typography.Text
                  className="sxw-saved-view-bar__sort-index"
                  type="secondary"
                >
                  {index + 1}
                </Typography.Text>
                <Typography.Text
                  className="sxw-saved-view-bar__sort-name"
                  ellipsis
                >
                  {view.name}
                </Typography.Text>
                <Space size={0}>
                  <Button
                    aria-label={`上移视图：${view.name}`}
                    disabled={index === 0 || busy || loading}
                    icon={<UpOutlined aria-hidden="true" />}
                    onClick={() => moveView(view.id, -1)}
                    size="small"
                    type="text"
                  />
                  <Button
                    aria-label={`下移视图：${view.name}`}
                    disabled={index === orderedViewIds.length - 1 || busy || loading}
                    icon={<DownOutlined aria-hidden="true" />}
                    onClick={() => moveView(view.id, 1)}
                    size="small"
                    type="text"
                  />
                </Space>
              </li>
            );
          })}
        </ol>
      </Modal>

      <Modal
        title={`删除视图“${deleteTarget?.name ?? ''}”？`}
        width="min(520px, calc(100vw - 32px))"
        open={Boolean(deleteTarget)}
        confirmLoading={busy}
        closable={!busy && !loading}
        mask={{ closable: !busy && !loading }}
        keyboard={!busy && !loading}
        okText="删除"
        cancelText="取消"
        okButtonProps={{ danger: true, disabled: loading }}
        onCancel={() => {
          if (!busy && !loading) setDeleteTarget(undefined);
        }}
        onOk={() => void confirmDelete()}
      >
        {error ? <Alert type="error" showIcon message={error} role="alert" /> : null}
        {deleteTarget?.id === activeViewId && dirty
          ? '当前视图有未保存修改，删除后这些修改也会丢弃。删除视图不会修改列表数据。'
          : '删除视图不会修改列表数据。'}
      </Modal>
    </div>
  );
}
