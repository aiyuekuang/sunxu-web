import { DownOutlined, UpOutlined } from '@ant-design/icons';
import {
  Button,
  Checkbox,
  Drawer,
  InputNumber,
  Select,
  Space,
  Typography,
} from 'antd';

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
  /** Whether users may change column order. Locked columns remain in place. */
  orderable: boolean;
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

/**
 * Controlled list column preferences. Locked columns are kept visible and
 * cannot be moved; the host owns persistence and reset behavior.
 */
export function ColumnSettingsDrawer({
  open,
  columns,
  orderable,
  onColumnsChange,
  onColumnWidthChange,
  onReset,
  resetLabel = '恢复列与密度默认',
  onClose,
}: ColumnSettingsDrawerProps) {
  const orderedColumns = orderColumns(columns);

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
    commitColumns(
      orderedColumns.map((column) =>
        column.key === key && !column.locked
          ? { ...column, visible }
          : column,
      ),
    );
  };

  const setWidth = (key: string, width: number | null) => {
    commitColumns(
      orderedColumns.map((column) => {
        if (column.key !== key) return column;
        if (width === null) {
          const { width: _currentWidth, ...columnWithoutWidth } = column;
          return columnWithoutWidth;
        }
        return { ...column, width };
      }),
    );
  };

  const setFixed = (key: string, choice: ColumnFixedChoice) => {
    commitColumns(
      orderedColumns.map((column) =>
        column.key === key && !column.locked
          ? { ...column, fixed: choice === 'none' ? false : choice }
          : column,
      ),
    );
  };

  const moveColumn = (index: number, offset: -1 | 1) => {
    const targetIndex = index + offset;
    const column = orderedColumns[index];
    const target = orderedColumns[targetIndex];
    if (!orderable || !column || !target || column.locked || target.locked) return;

    const nextColumns = [...orderedColumns];
    [nextColumns[index], nextColumns[targetIndex]] = [
      nextColumns[targetIndex],
      nextColumns[index],
    ];
    commitColumns(nextColumns);
  };

  return (
    <Drawer
      title="列设置"
      size="min(520px, 100vw)"
      open={open}
      onClose={onClose}
      footer={
        <Space style={{ display: 'flex', justifyContent: 'space-between' }}>
          {onReset ? <Button onClick={onReset}>{resetLabel}</Button> : null}
          <Button type="primary" onClick={onClose}>
            完成
          </Button>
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
            <ol
              aria-label="可配置列"
              style={{ listStyle: 'none', margin: 0, padding: 0 }}
            >
              {orderedColumns.map((column, index) => {
                const previous = orderedColumns[index - 1];
                const next = orderedColumns[index + 1];

                return (
                  <li
                    key={column.key}
                    style={{
                      alignItems: 'center',
                      borderBottom:
                        '1px solid var(--ant-color-border-secondary, #f0f0f0)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 4,
                      justifyContent: 'space-between',
                      minHeight: 48,
                      padding: '6px 0',
                    }}
                  >
                    <Space size={8} style={{ flex: '0 0 120px', minWidth: 120 }}>
                      <Checkbox
                        style={{ whiteSpace: 'nowrap' }}
                        checked={column.locked || column.visible}
                        disabled={column.locked}
                        onChange={(event) =>
                          setVisibility(column.key, event.target.checked)
                        }
                      >
                        {column.title}
                      </Checkbox>
                      {column.locked ? (
                        <Typography.Text type="secondary" style={{ whiteSpace: 'nowrap' }}>锁定</Typography.Text>
                      ) : null}
                    </Space>

                    <Space size={6} wrap style={{ flex: '1 1 328px', justifyContent: 'flex-end', minWidth: 0 }}>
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

                      {orderable ? (
                        <Space size={0}>
                          <Button
                            aria-label={`上移“${column.title}”列`}
                            disabled={column.locked || !previous || previous.locked}
                            icon={<UpOutlined aria-hidden="true" />}
                            onClick={() => moveColumn(index, -1)}
                            size="small"
                            type="text"
                          />
                          <Button
                            aria-label={`下移“${column.title}”列`}
                            disabled={column.locked || !next || next.locked}
                            icon={<DownOutlined aria-hidden="true" />}
                            onClick={() => moveColumn(index, 1)}
                            size="small"
                            type="text"
                          />
                        </Space>
                      ) : null}
                    </Space>
                  </li>
                );
              })}
            </ol>
          ) : (
            <Typography.Text type="secondary">暂无可配置列</Typography.Text>
          )}
        </section>
      </Space>
    </Drawer>
  );
}
