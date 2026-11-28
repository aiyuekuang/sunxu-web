import { DownOutlined, UpOutlined } from '@ant-design/icons';
import {
  Button,
  Checkbox,
  Drawer,
  InputNumber,
  Radio,
  Space,
  Typography,
} from 'antd';

export type ColumnSettingsDensity = 'compact' | 'middle' | 'comfortable';

export type ColumnSettingsColumn = {
  key: string;
  title: string;
  visible: boolean;
  locked: boolean;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  order: number;
};

export type ColumnSettingsDrawerProps = {
  open: boolean;
  columns: readonly ColumnSettingsColumn[];
  /** Whether users may change column order. Locked columns remain in place. */
  orderable: boolean;
  density: ColumnSettingsDensity;
  onColumnsChange: (columns: readonly ColumnSettingsColumn[]) => void;
  onDensityChange: (density: ColumnSettingsDensity) => void;
  /** Restore the host's default column and density preferences. */
  onReset: () => void;
  onClose: () => void;
};

const densityOptions: { label: string; value: ColumnSettingsDensity }[] = [
  { label: '紧凑', value: 'compact' },
  { label: '标准', value: 'middle' },
  { label: '宽松', value: 'comfortable' },
];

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
  density,
  onColumnsChange,
  onDensityChange,
  onReset,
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
          <Button onClick={onReset}>恢复默认</Button>
          <Button type="primary" onClick={onClose}>
            完成
          </Button>
        </Space>
      }
    >
      <Space orientation="vertical" size={20} style={{ display: 'flex' }}>
        <fieldset
          style={{ border: 0, margin: 0, minWidth: 0, padding: 0 }}
          aria-labelledby="sxw-column-settings-density-label"
        >
          <Typography.Text
            strong
            id="sxw-column-settings-density-label"
            style={{ display: 'block', marginBottom: 8 }}
          >
            表格密度
          </Typography.Text>
          <Radio.Group
            aria-labelledby="sxw-column-settings-density-label"
            optionType="button"
            buttonStyle="solid"
            options={densityOptions}
            value={density}
            onChange={(event) =>
              onDensityChange(event.target.value as ColumnSettingsDensity)
            }
          />
        </fieldset>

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
                      gap: 8,
                      justifyContent: 'space-between',
                      minHeight: 48,
                      padding: '6px 0',
                    }}
                  >
                    <Space size={8}>
                      <Checkbox
                        checked={column.locked || column.visible}
                        disabled={column.locked}
                        onChange={(event) =>
                          setVisibility(column.key, event.target.checked)
                        }
                      >
                        {column.title}
                      </Checkbox>
                      {column.locked ? (
                        <Typography.Text type="secondary">锁定</Typography.Text>
                      ) : null}
                    </Space>

                    <Space size={6} wrap>
                      <Typography.Text type="secondary">列宽</Typography.Text>
                      <InputNumber
                        aria-label={`“${column.title}”列宽（像素）`}
                        min={column.minWidth ?? 48}
                        max={column.maxWidth}
                        precision={0}
                        step={10}
                        value={column.width}
                        onChange={(value) => setWidth(column.key, value)}
                        style={{ width: 92 }}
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
