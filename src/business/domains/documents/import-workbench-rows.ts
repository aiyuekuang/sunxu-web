import type {
  ImportWorkbenchCapabilities,
  ImportWorkbenchPreview,
  ImportWorkbenchRow,
} from './import-workbench-types';

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.onerror = () => reject(new Error('文件读取失败，请重新选择'));
    reader.readAsDataURL(file);
  });
}

/** Preview DTOs may carry only the first page. Never apply a truncated document. */
export async function completePreviewRows(
  api: ImportWorkbenchCapabilities,
  result: ImportWorkbenchPreview,
  active: () => boolean,
): Promise<ImportWorkbenchRow[]> {
  const total = result.summary?.totalRows;
  if (result.rows?.length && (total == null || result.rows.length === total))
    return result.rows;
  if (!result.jobId || total === 0) return [];
  const rows: ImportWorkbenchRow[] =
    result.rows?.length === 100 ? [...result.rows] : [];
  const seen = new Set(rows.map((row) => row.sourceRowNo));
  let size = total;
  for (let page = rows.length ? 2 : 1; active(); page++) {
    const response = await api.requestRows({
      jobId: result.jobId,
      page,
      pageSize: 100,
    });
    const entries = response.list ?? [];
    size ??= response.total;
    if (!entries.length || entries.some((row) => seen.has(row.sourceRowNo)))
      break;
    for (const row of entries) seen.add(row.sourceRowNo);
    rows.push(...entries);
    if (size == null ? entries.length < 100 : rows.length >= size) break;
  }
  if (
    active() &&
    (seen.size !== rows.length || (size != null && rows.length !== size))
  ) {
    throw new Error('预览明细不完整，请重新预览');
  }
  return rows;
}

export function importValue(value: unknown): string {
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (typeof value === 'number' || typeof value === 'string')
    return String(value);
  return '—';
}

const actionLabels: Record<string, string> = {
  create: '新增',
  update: '更新',
  unchanged: '无变化',
  opening: '入库',
  skipped: '跳过',
  fill: '带入',
  valid: '有效',
  warning: '有警告',
  error: '错误',
  imported: '已导入',
};

export function importAction(row: ImportWorkbenchRow) {
  if (row.status === 'error' || (row.errors ?? row.errorJson)?.length)
    return 'error';
  return typeof row.mappedJson?._action === 'string'
    ? row.mappedJson._action
    : (row.status ?? 'valid');
}

export function importActionLabel(row: ImportWorkbenchRow) {
  return actionLabels[importAction(row)] ?? '待核对';
}

export function hasImportChange(row: ImportWorkbenchRow) {
  return !['error', 'unchanged', 'skipped'].includes(importAction(row));
}
