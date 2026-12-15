import { Space, Tag, Typography } from 'antd';
import { useRef } from 'react';
import {
  ResizableTable as Table,
  type ResizableTableProps,
} from '../shared/ResizableTable';
import {
  hasImportChange,
  importAction,
  importActionLabel,
  importValue,
} from './import-workbench-rows';
import type {
  ImportWorkbenchField,
  ImportWorkbenchResult,
  ImportWorkbenchRow,
} from './import-workbench-types';

function renderChanges(
  row: ImportWorkbenchRow,
  fields: readonly ImportWorkbenchField[],
) {
  const changes: unknown = row.mappedJson?._diff;
  if (!Array.isArray(changes)) return null;
  return changes.map((item: unknown, index) => {
    if (
      !item ||
      typeof item !== 'object' ||
      !('field' in item) ||
      !('before' in item) ||
      !('after' in item)
    )
      return null;
    const label =
      fields.find((field) => field.key === item.field)?.label ??
      importValue(item.field);
    return (
      <div key={index}>
        {label}　{importValue(item.before)} →{' '}
        {item.after == null || item.after === ''
          ? '清空'
          : importValue(item.after)}
      </div>
    );
  });
}

/**
 * @sunxu-layer business
 * @sunxu-domain documents
 * @sunxu-reason Shared file diagnosis, changed fields and receipt numbers for both host forms and direct imports.
 */
export function ImportPreviewTable({
  rows,
  fields,
  receipts,
}: {
  rows: ImportWorkbenchRow[];
  fields: readonly ImportWorkbenchField[];
  receipts?: ImportWorkbenchResult['receipts'];
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const receiptByRow = new Map(
    receipts?.map((receipt) => [receipt.sourceRowNo, receipt.businessNo]),
  );
  const columns: NonNullable<
    ResizableTableProps<ImportWorkbenchRow>['columns']
  > = [
    { title: '原行', dataIndex: 'sourceRowNo', width: 68 },
    {
      title: '处理',
      key: 'action',
      width: 92,
      render: (_, row) => {
        if (receipts && hasImportChange(row))
          return receiptByRow.has(row.sourceRowNo) ? (
            <Tag color="success">已导入</Tag>
          ) : (
            <Tag color="error">未导入</Tag>
          );
        const action = importAction(row);
        return (
          <Tag
            color={
              action === 'error'
                ? 'error'
                : action === 'update'
                  ? 'warning'
                  : undefined
            }
          >
            {importActionLabel(row)}
          </Tag>
        );
      },
    },
  ];
  if (receiptByRow.size)
    columns.push({
      title: '业务编号',
      key: 'businessNo',
      width: 178,
      render: (_, row) => receiptByRow.get(row.sourceRowNo) || '—',
    });
  const hasIssues = rows.some((row) =>
    [row.errorJson, row.errors, row.warnings, row.warningJson].some(
      (items) => items?.length,
    ),
  );
  if (hasIssues)
    columns.push({
      title: '校验提示',
      key: 'issues',
      minWidth: 224,
      render: (_, row) => (
        <Space
          orientation="vertical"
          size={0}
          style={{
            maxWidth: 340,
            whiteSpace: 'normal',
            overflowWrap: 'anywhere',
          }}
        >
          {(row.errorJson ?? row.errors)?.map((text, i) => (
            <Typography.Text type="danger" key={i}>
              {text}
            </Typography.Text>
          ))}
          {(row.warningJson ?? row.warnings)?.map((text, i) => (
            <Typography.Text type="warning" key={i}>
              {text}
            </Typography.Text>
          ))}
        </Space>
      ),
    });
  const hasChanges = rows.some(
    (row) =>
      Array.isArray(row.mappedJson?._diff) && row.mappedJson._diff.length > 0,
  );
  const populated = fields.filter((field) =>
    rows.some(
      (row) =>
        row.mappedJson?.[field.key] != null && row.mappedJson[field.key] !== '',
    ),
  );
  for (const field of populated) {
    columns.push({
      key: field.key,
      title: field.label,
      ...(field === populated[0] && !hasIssues
        ? { minWidth: 145 }
        : { width: 145 }),
      render: (_, row) => (
        <Typography.Text
          style={{ display: 'block', width: '100%', maxWidth: 240 }}
          ellipsis={{ tooltip: true }}
        >
          {importValue(row.mappedJson?.[field.key])}
        </Typography.Text>
      ),
    });
  }
  if (hasChanges)
    columns.splice(hasIssues ? 3 : 2, 0, {
      title: '原值 → 新值',
      key: 'diff',
      width: 254,
      render: (_, row) => renderChanges(row, fields),
    });
  return (
    <div
      ref={wrapper}
      role="region"
      aria-label="Excel 预览明细"
      tabIndex={0}
      onKeyDown={(event) => {
        if (
          event.target !== event.currentTarget ||
          !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
        )
          return;
        const scroll = wrapper.current?.querySelector<HTMLElement>(
          '.ant-table-body,.ant-table-content',
        );
        if (!scroll || scroll.scrollWidth <= scroll.clientWidth) return;
        event.preventDefault();
        if (event.key === 'Home') scroll.scrollLeft = 0;
        else if (event.key === 'End') scroll.scrollLeft = scroll.scrollWidth;
        else scroll.scrollLeft += event.key === 'ArrowLeft' ? -140 : 140;
      }}
      style={{ maxWidth: '100%', minWidth: 0 }}
    >
      <Table<ImportWorkbenchRow>
        rowKey="sourceRowNo"
        size="small"
        showRowIndex={false}
        columns={columns}
        dataSource={rows}
        pagination={{
          pageSize: 20,
          showSizeChanger: false,
          hideOnSinglePage: true,
        }}
        scroll={{ x: 'max-content', y: '42dvh' }}
      />
    </div>
  );
}
