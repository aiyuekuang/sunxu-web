import { HolderOutlined } from '@ant-design/icons';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  pointerWithin,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type Modifier,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Button,
  Checkbox,
  Drawer,
  Dropdown,
  InputNumber,
  Select,
  Space,
  theme,
  Typography,
} from 'antd';
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import './ColumnSettingsDrawer.css';

type ColumnFixedChoice = 'none' | 'start' | 'end';

export type ColumnSettingsColumn = {
  key: string;
  title: string;
  visible: boolean;
  locked: boolean;
  width?: number;
  fixed?: 'start' | 'end' | false;
  minWidth?: number;
  maxWidth?: number;
  order: number;
};

export type ColumnSettingsDrawerProps = {
  open: boolean;
  columns: readonly ColumnSettingsColumn[];
  /** Defaults to true. Locked columns remain in place. */
  orderable?: boolean;
  onColumnsChange: (columns: readonly ColumnSettingsColumn[]) => void;
  onColumnWidthChange?: (column: ColumnSettingsColumn, width?: number) => void;
  /** Restore the effective view or host defaults for columns and density. */
  onReset?: () => void;
  resetLabel?: string;
  onClose: () => void;
};

function orderColumns(columns: readonly ColumnSettingsColumn[]) {
  return columns
    .map((column, originalIndex) => ({ column, originalIndex }))
    .sort(
      (left, right) =>
        left.column.order - right.column.order ||
        left.originalIndex - right.originalIndex,
    )
    .map(({ column }) => column);
}

/** Locked columns are barriers for both dragging and the move menu. */
function canMoveColumn(
  columns: readonly ColumnSettingsColumn[],
  from: number,
  to: number,
) {
  if (from < 0 || to < 0 || from >= columns.length || to >= columns.length) return false;
  const start = Math.min(from, to);
  const end = Math.max(from, to);
  return !columns.slice(start, end + 1).some((column) => column.locked);
}

const restrictColumnDragToVertical: Modifier = ({ transform }) => ({
  ...transform,
  x: 0,
});

function ColumnSettingsRow({
  column,
  orderable,
  canMoveUp,
  canMoveDown,
  onMove,
  children,
}: {
  column: ColumnSettingsColumn;
  orderable: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (offset: -1 | 1) => void;
  children: ReactNode;
}) {
  const { token } = theme.useToken();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: column.key, disabled: !orderable || column.locked });

  const style: CSSProperties = {
    alignItems: 'center',
    background: isDragging ? token.colorBgElevated : undefined,
    borderBottom: `1px solid ${token.colorBorderSecondary}`,
    display: 'flex',
    flexWrap: 'wrap',
    gap: 4,
    minHeight: 48,
    padding: '6px 0',
    position: 'relative',
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 1 : undefined,
  };

  return (
    <li ref={setNodeRef} className="sxw-column-settings__row" style={style}>
      {orderable && (column.locked ? (
        <span className="sxw-column-settings__locked-handle" aria-hidden="true">
          <HolderOutlined />
        </span>
      ) : (
        <Dropdown
          trigger={['click']}
          menu={{
            items: [
              { key: 'up', label: '上移', disabled: !canMoveUp },
              { key: 'down', label: '下移', disabled: !canMoveDown },
            ],
            onClick: ({ key }) => {
              if (key === 'up') onMove(-1);
              if (key === 'down') onMove(1);
            },
          }}
        >
          <Button
            ref={setActivatorNodeRef}
            type="text"
            size="small"
            className="sxw-column-settings__handle"
            icon={<HolderOutlined aria-hidden="true" />}
            aria-label={`调整“${column.title}”列顺序`}
            {...attributes}
            {...listeners}
          />
        </Dropdown>
      ))}
      {children}
    </li>
  );
}

/**
 * Controlled list column preferences. Locked columns are kept visible and
 * cannot be moved; the host owns persistence and reset behavior.
 */
export function ColumnSettingsDrawer({
  open,
  columns,
  orderable = true,
  onColumnsChange,
  onColumnWidthChange,
  onReset,
  resetLabel = '恢复列与密度默认',
  onClose,
}: ColumnSettingsDrawerProps) {
  const orderedColumns = orderColumns(columns);
  const [dragging, setDragging] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const commitColumns = (nextColumns: readonly ColumnSettingsColumn[]) => {
    onColumnsChange(
      nextColumns.map((column, order) => ({
        ...column,
        visible: column.locked || column.visible,
        order,
      })),
    );
  };

  const setVisibility = (key: string, visible: boolean) => {
    commitColumns(orderedColumns.map((column) =>
      column.key === key && !column.locked ? { ...column, visible } : column,
    ));
  };

  const setWidth = (key: string, width: number | null) => {
    commitColumns(orderedColumns.map((column) => {
      if (column.key !== key) return column;
      if (width === null) {
        const { width: _currentWidth, ...columnWithoutWidth } = column;
        return columnWithoutWidth;
      }
      return { ...column, width };
    }));
  };

  const setFixed = (key: string, choice: ColumnFixedChoice) => {
    commitColumns(orderedColumns.map((column) =>
      column.key === key && !column.locked
        ? { ...column, fixed: choice === 'none' ? false : choice }
        : column,
    ));
  };

  const moveColumn = (from: number, to: number) => {
    if (!orderable || from === to || !canMoveColumn(orderedColumns, from, to)) return;
    commitColumns(arrayMove(orderedColumns, from, to));
  };

  const collisionDetection: CollisionDetection = (args) => {
    const from = orderedColumns.findIndex((column) => column.key === args.active.id);
    const allowed = {
      ...args,
      droppableContainers: args.droppableContainers.filter((container) =>
        canMoveColumn(orderedColumns, from, orderedColumns.findIndex((column) => column.key === container.id)),
      ),
    };
    if (!args.pointerCoordinates) return closestCenter(allowed);

    // Ignore rows clipped by the drawer or covered by its footer.
    const { x, y } = args.pointerCoordinates;
    const hit = document.elementFromPoint(x, y);
    if (!hit || !listRef.current?.contains(hit)) return [];
    return pointerWithin(allowed);
  };

  const columnName = (id: string | number) =>
    orderedColumns.find((column) => column.key === id)?.title ?? '';
  const columnPosition = (id: string | number) =>
    orderedColumns.findIndex((column) => column.key === id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `已提起“${columnName(active.id)}”列。`,
    onDragOver: ({ active, over }) => over
      ? `“${columnName(active.id)}”列移至第 ${columnPosition(over.id)} 位。`
      : undefined,
    onDragEnd: ({ active, over }) => over
      ? `“${columnName(active.id)}”列已放至第 ${columnPosition(over.id)} 位。`
      : `“${columnName(active.id)}”列未移动。`,
    onDragCancel: ({ active }) => `已取消移动“${columnName(active.id)}”列。`,
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (over) {
      moveColumn(
        orderedColumns.findIndex((column) => column.key === active.id),
        orderedColumns.findIndex((column) => column.key === over.id),
      );
    }
  };

  return (
    <Drawer
      title="列设置"
      size="min(520px, 100vw)"
      open={open}
      keyboard={!dragging}
      onClose={onClose}
      footer={
        <Space style={{ display: 'flex', justifyContent: 'space-between' }}>
          {onReset ? <Button onClick={onReset}>{resetLabel}</Button> : null}
          <Button type="primary" onClick={onClose}>完成</Button>
        </Space>
      }
    >
      <Space orientation="vertical" size={20} style={{ display: 'flex' }}>
        <section aria-labelledby="sxw-column-settings-columns-label">
          <Typography.Text
            strong
            id="sxw-column-settings-columns-label"
            style={{ display: 'block', marginBottom: 8 }}
          >
            显示列与列宽
          </Typography.Text>
          {orderedColumns.length > 0 ? (
            <DndContext
              sensors={sensors}
              collisionDetection={collisionDetection}
              modifiers={[restrictColumnDragToVertical]}
              onDragStart={() => setDragging(true)}
              // Keep Escape disabled until the current key event has finished
              // propagating to the drawer's escape handler.
              onDragCancel={() => { window.setTimeout(() => setDragging(false), 0); }}
              onDragEnd={(event) => {
                setDragging(false);
                handleDragEnd(event);
              }}
              accessibility={{
                announcements,
                screenReaderInstructions: {
                  draggable: '按空格或回车提起列，使用上下方向键移动，再按空格或回车放下，按 Esc 取消。也可点击手柄打开移动菜单。',
                },
              }}
            >
              <SortableContext items={orderedColumns.map((column) => column.key)} strategy={verticalListSortingStrategy}>
                <ol ref={listRef} aria-label="可配置列" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                  {orderedColumns.map((column, index) => (
                    <ColumnSettingsRow
                      key={column.key}
                      column={column}
                      orderable={orderable}
                      canMoveUp={canMoveColumn(orderedColumns, index, index - 1)}
                      canMoveDown={canMoveColumn(orderedColumns, index, index + 1)}
                      onMove={(offset) => moveColumn(index, index + offset)}
                    >
                      <Space size={8} style={{ flex: '1 1 140px', minWidth: 0 }}>
                        <Checkbox
                          checked={column.locked || column.visible}
                          disabled={column.locked}
                          style={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                          onChange={(event) => setVisibility(column.key, event.target.checked)}
                        >
                          {column.title}
                        </Checkbox>
                        {column.locked ? <Typography.Text type="secondary">锁定</Typography.Text> : null}
                      </Space>
                      <Space size={6} wrap style={{ flex: '1 1 250px', justifyContent: 'flex-end', minWidth: 0 }}>
                        <Typography.Text type="secondary">固定</Typography.Text>
                        <Select<ColumnFixedChoice>
                          aria-label={`“${column.title}”固定位置`}
                          disabled={column.locked}
                          value={column.fixed === 'start' || column.fixed === 'end' ? column.fixed : 'none'}
                          onChange={(value) => setFixed(column.key, value)}
                          options={[
                            { label: '不固定', value: 'none' },
                            { label: '左侧', value: 'start' },
                            { label: '右侧', value: 'end' },
                          ]}
                          style={{ width: 84 }}
                        />
                        <Typography.Text type="secondary">列宽</Typography.Text>
                        <InputNumber
                          aria-label={`“${column.title}”列宽（像素）`}
                          min={column.minWidth ?? 48}
                          max={column.maxWidth}
                          precision={0}
                          step={10}
                          value={column.width}
                          onChange={(value) => {
                            if (onColumnWidthChange) onColumnWidthChange(column, value ?? undefined);
                            else setWidth(column.key, value);
                          }}
                          style={{ width: 80 }}
                        />
                        <Typography.Text type="secondary">px</Typography.Text>
                      </Space>
                    </ColumnSettingsRow>
                  ))}
                </ol>
              </SortableContext>
            </DndContext>
          ) : (
            <Typography.Text type="secondary">暂无可配置列</Typography.Text>
          )}
        </section>
      </Space>
    </Drawer>
  );
}
