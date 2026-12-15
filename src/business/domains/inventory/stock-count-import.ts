import { useEffect, useRef } from 'react';
import type {
  StockCountDetailCapabilities,
  StockCountDetailLine,
  StockCountDetailModel,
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

export function countLineLabel(
  line: StockCountDetailLine,
  ownerPresentation: StockCountDetailCapabilities['getOwnerPresentation'],
) {
  return [
    line.material?.name,
    line.material?.code,
    line.location?.pathName ||
      line.location?.name ||
      line.storageLocationSnapshot,
    line.batchNo,
    [ownerPresentation(line.ownerType).label, line.ownerCode]
      .filter(Boolean)
      .join(' '),
  ]
    .filter(Boolean)
    .join(' / ');
}

/** Only the download is scoped. Uploads are always checked against the full order. */
export function countTemplateScope(
  lines: readonly StockCountDetailLine[],
  selectedIds: readonly string[],
  locationId: string | undefined,
  limit: number | undefined,
  part: number,
) {
  const ids = selectedIds.length
    ? [...selectedIds]
    : lines
        .filter((line) => !locationId || line.locationId === locationId)
        .map((line) => line.id);
  if (!limit || limit < 1 || ids.length <= limit) {
    return {
      scopeIds: selectedIds.length || locationId ? ids : undefined,
      options: [],
    };
  }
  // Line IDs do not change during a snapshot, even if rows are reordered after saving.
  ids.sort();
  const count = Math.ceil(ids.length / limit);
  const index = Math.min(part, count - 1);
  const options = Array.from({ length: count }, (_, value) => {
    const start = value * limit;
    const end = Math.min(start + limit, ids.length);
    return {
      value,
      label: `第 ${value + 1}/${count} 包（${start + 1}–${end}，共 ${
        ids.length
      } 行）`,
    };
  });
  return {
    scopeIds: ids.slice(index * limit, (index + 1) * limit),
    options,
    index,
  };
}

export type ActualConflict = {
  id: string;
  label: string;
  before: string;
  after: string;
};

/** Keep server identities, versions, custom fields and visibility. Reapply only editable inputs. */
export function reconcileActuals(
  original: StockCountDetailModel,
  latest: StockCountDetailModel,
  changes: StockCountDetailLine[],
  ownerPresentation: StockCountDetailCapabilities['getOwnerPresentation'],
) {
  if (
    latest.id !== original.id ||
    latest.warehouseId !== original.warehouseId ||
    latest.countMode !== original.countMode ||
    latest.snapshotVersion == null ||
    latest.snapshotVersion !== original.snapshotVersion ||
    latest.version == null ||
    original.version == null ||
    latest.version <= original.version ||
    !latest.lines?.length ||
    latest.lines.length !== original.lines?.length
  )
    return;

  const drafts = new Map(changes.map((line) => [line.id, line]));
  const conflicts: ActualConflict[] = [];
  const next: StockCountDetailLine[] = [];
  let updated = false;
  for (const line of latest.lines) {
    const current = {
      ...line,
      inputActualQty: line.actualQty ?? undefined,
      inputRemarks: line.remarks ?? undefined,
    };
    const draft = drafts.get(line.id);
    if (!draft) {
      next.push(current);
      continue;
    }
    drafts.delete(line.id);
    if (
      line.version == null ||
      draft.version == null ||
      line.version < draft.version ||
      line.materialId !== draft.materialId ||
      line.ownerType !== draft.ownerType ||
      line.ownerRefId !== draft.ownerRefId ||
      line.locationId !== draft.locationId ||
      line.batchNo !== draft.batchNo
    )
      return;
    const merged = {
      ...current,
      inputActualQty: draft.inputActualQty,
      inputRemarks: draft.inputRemarks ?? (line.remarks ? '' : undefined),
      importJobId: draft.importJobId,
    };
    const dirty = changedActual(merged);
    if (line.version !== draft.version) {
      updated = true;
      if (dirty)
        conflicts.push({
          id: line.id,
          label: countLineLabel(line, ownerPresentation),
          before: [line.actualQty ?? '未盘', line.remarks].join(' '),
          after: [draft.inputActualQty, draft.inputRemarks].join(' '),
        });
    }
    next.push(dirty ? merged : current);
  }
  if (drafts.size || !updated) return;
  return { next, conflicts };
}

export function combineActuals(
  current: StockCountDetailLine[],
  incoming: StockCountLineFormValue[],
  jobId: string,
  ownerPresentation: StockCountDetailCapabilities['getOwnerPresentation'],
) {
  const values = new Map(incoming.map((row) => [row.id, row]));
  if (values.size !== incoming.length || values.has(undefined))
    throw new Error('盘点表含未匹配或重复明细，请核对原行');
  const conflicts: ActualConflict[] = [];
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
        label: countLineLabel(line, ownerPresentation),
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
