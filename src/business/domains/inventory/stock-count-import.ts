import { useEffect, useRef } from 'react';
import type {
  StockCountDetailLine,
  StockCountImports,
  StockCountLineFormValue,
} from './stock-count-document-components-types';

/** Retain the request key across retries, and rotate only if the actual submitted mutation changes. */
export function useCountRequestKey(
  imports: StockCountImports | undefined,
  open: boolean,
) {
  const last = useRef<{ signature: string; id: string } | null>(null);
  useEffect(() => {
    if (!open) last.current = null;
  }, [open]);
  return (payload: unknown) => {
    if (!imports) return undefined;
    const signature = JSON.stringify(payload);
    if (signature !== last.current?.signature)
      last.current = { signature, id: imports.createRequestId() };
    return last.current.id;
  };
}

export function countImportJobIds(lines: readonly { importJobId?: string }[]) {
  const ids = [
    ...new Set(
      lines.flatMap((line) => (line.importJobId ? [line.importJobId] : [])),
    ),
  ];
  return ids.length ? ids : undefined;
}

export function changedActual(line: StockCountDetailLine) {
  return (
    (line.actualQty ?? null) !== (line.inputActualQty ?? null) ||
    (line.inputRemarks ?? '') !== (line.remarks ?? '')
  );
}

export function combineActuals(
  current: StockCountDetailLine[],
  incoming: StockCountLineFormValue[],
  jobId: string,
) {
  const values = new Map(incoming.map((row) => [row.id, row]));
  if (values.size !== incoming.length || values.has(undefined))
    throw new Error('盘点表含未匹配或重复明细，请核对原行');
  const conflicts: {
    id: string;
    label: string;
    before: string;
    after: string;
  }[] = [];
  const next = current.map((line) => {
    const update = values.get(line.id);
    if (!update) return line;
    values.delete(line.id);
    const qty = update.actualQty ?? line.inputActualQty;
    if (qty == null) {
      if (update.remarks) throw new Error('请先填写实盘数量，再补充原因');
      return line;
    }
    const remarks =
      update.remarks ??
      (qty === line.inputActualQty ? line.inputRemarks : undefined);
    if (qty === line.inputActualQty && remarks === line.inputRemarks)
      return line;
    if (line.version !== update.version)
      throw new Error('该行已更新，请重新打开库存盘点并复核最新数据');
    if (line.inputActualQty != null || line.inputRemarks) {
      conflicts.push({
        id: line.id,
        label: [
          line.material?.name,
          line.material?.code,
          line.location?.pathName,
          line.batchNo,
        ]
          .filter(Boolean)
          .join(' / '),
        before: [line.inputActualQty, line.inputRemarks].join(' '),
        after: [qty, remarks].join(' '),
      });
    }
    return {
      ...line,
      inputActualQty: qty,
      inputRemarks: remarks,
      importJobId: jobId,
    };
  });
  if (values.size) throw new Error('文件含本次范围外的明细，请先维护盘点行');
  return { next, conflicts };
}
