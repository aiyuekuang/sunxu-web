import { useCallback, useRef, useState } from 'react';
import { Button, Space, Typography } from 'antd';
import { SavedViewBar, SectionCard } from '../../src';
import type { SavedViewItem } from '../../src';

const canonicalStatusViewIds = new Set(['all', 'pending', 'processing', 'completed']);

const initialViews: SavedViewItem[] = [
  { id: 'all', name: '全部单据', scope: 'system', isDefault: true },
  { id: 'pending', name: '待处理', scope: 'system' },
  { id: 'processing', name: '处理中', scope: 'system' },
  { id: 'completed', name: '已完成', scope: 'system' },
  { id: 'assigned-to-me', name: '我负责的', scope: 'personal' },
  { id: 'overdue', name: '逾期复核', scope: 'personal' },
];

export function SavedViewBarPage() {
  const [views, setViews] = useState(initialViews);
  const [activeViewId, setActiveViewId] = useState('all');
  const [dirty, setDirty] = useState(false);
  const [feedback, setFeedback] = useState('当前使用“全部单据”视图。');
  const nextViewNumberRef = useRef(1);
  const isCanonicalStatusView = useCallback(
    (view: SavedViewItem) => canonicalStatusViewIds.has(view.id),
    [],
  );

  const saveAs = (name: string) => {
    const id = `saved-${nextViewNumberRef.current}`;
    nextViewNumberRef.current += 1;
    const view: SavedViewItem = { id, name, scope: 'personal' };
    setViews((current) => [...current, view]);
    setActiveViewId(id);
    setDirty(false);
    setFeedback(`已创建视图“${name}”。`);
    return true;
  };

  const reorder = (orderedViewIds: string[]) => {
    const viewsById = new Map(views.map((view) => [view.id, view]));
    setViews(orderedViewIds.flatMap((id) => {
      const view = viewsById.get(id);
      return view ? [view] : [];
    }));
    setFeedback('视图顺序已更新。');
    return true;
  };

  return (
    <div className="sxw-docs-page-content">
      <SectionCard title="主状态标签与更多视图">
        <Typography.Paragraph type="secondary">
          固定的状态视图保留在主标签行；个人视图收纳在“更多视图”菜单。两处选择共用同一套切换、未保存修改和视图管理契约。
        </Typography.Paragraph>
        <SavedViewBar
          views={views}
          activeViewId={activeViewId}
          dirty={dirty}
          primaryViewFilter={isCanonicalStatusView}
          onChange={(viewId) => {
            const view = views.find((item) => item.id === viewId);
            setActiveViewId(viewId);
            setDirty(false);
            setFeedback(view ? `当前使用“${view.name}”视图。` : '视图已切换。');
            return true;
          }}
          onSave={() => {
            setDirty(false);
            setFeedback('当前个人视图已保存。');
            return true;
          }}
          onSaveAs={saveAs}
          onRename={(viewId, name) => {
            setViews((current) => current.map((view) =>
              view.id === viewId ? { ...view, name } : view,
            ));
            setFeedback(`视图已重命名为“${name}”。`);
            return true;
          }}
          onDelete={(viewId) => {
            const fallbackId = views.find((view) => view.id !== viewId && view.isDefault)?.id
              ?? views.find((view) => view.id !== viewId)?.id;
            setViews((current) => current.filter((view) => view.id !== viewId));
            setActiveViewId((current) => current === viewId ? fallbackId ?? '' : current);
            setFeedback('个人视图已删除。');
            return true;
          }}
          onSetDefault={(viewId) => {
            setViews((current) => current.map((view) => ({
              ...view,
              isDefault: view.id === viewId,
            })));
            setFeedback('默认视图已更新。');
            return true;
          }}
          onReorder={reorder}
          trailingActions={(
            <Button size="small" onClick={() => setDirty((current) => !current)}>
              {dirty ? '清除筛选修改' : '模拟筛选修改'}
            </Button>
          )}
        />
        <Space wrap style={{ marginBlockStart: 12 }}>
          <Typography.Text type="secondary" aria-live="polite">
            {feedback}
          </Typography.Text>
        </Space>
      </SectionCard>
    </div>
  );
}
