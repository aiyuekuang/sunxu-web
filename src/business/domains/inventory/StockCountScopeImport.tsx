import { App, type FormInstance } from 'antd';
import { markDocumentModalFormDirty } from '../documents/DocumentModalFormLifecycle';
import { ImportFilePanel } from '../documents/ImportFilePanel';
import type {
  StockCountImports,
  StockCountLineFormValue,
} from './stock-count-document-components-types';

/**
 * @sunxu-layer business
 * @sunxu-domain inventory
 * @sunxu-reason Merge Excel rows into the original count scope. Never replace manual lines or post inventory.
 */
export function StockCountScopeImport({
  form,
  imports,
  warehouseId,
  locationId,
  countMode,
  orderId,
  snapshotVersion,
  onOpenOrder,
  onPending,
  onAdded,
}: {
  form: FormInstance;
  imports: StockCountImports;
  warehouseId?: string;
  locationId?: string;
  countMode?: string;
  orderId?: string;
  snapshotVersion?: number;
  onOpenOrder?: (id: string, file: File) => void;
  onPending: (pending: boolean) => void;
  onAdded?: () => void;
}) {
  const { modal, message } = App.useApp();
  return (
    <ImportFilePanel
      targetType={imports.scopeTarget}
      mode="fill"
      fileLabel="盘点范围"
      uploadLabel={orderId ? '导入盘点范围' : '导入明细'}
      context={{
        warehouseId,
        locationId,
        orderId,
        snapshotVersion,
        blind: countMode === imports.blindCountMode,
      }}
      disabled={!warehouseId}
      onOpenOrder={onOpenOrder}
      onPending={onPending}
      onApplyRows={async ({ rows, jobId, countedAt }) => {
        const current: StockCountLineFormValue[] =
          form.getFieldValue('lines') ?? [];
        const positions = new Map(
          current.map((line, i) => [imports.keyOf(line, locationId), i]),
        );
        const next = current.slice();
        const incoming = rows.map(imports.toLine);
        const hasActual = incoming.some((item) => item.actualQty != null);
        if (orderId && hasActual) {
          const agreed = await modal.confirm({
            title: '仅补充盘点范围？',
            content:
              '维护范围后需要复盘。要保留文件中的实盘数量，请取消并从原单导入实盘数。',
            okText: '仅取范围',
            cancelText: '取消',
          });
          if (!agreed) return false;
        }
        let count = 0;
        for (const item of incoming) {
          const key = imports.keyOf(item, locationId);
          const index = positions.get(key);
          const qty = orderId ? undefined : item.actualQty;
          const time = qty != null ? item.countedAt ?? countedAt : undefined;
          if (qty != null && !time)
            throw new Error('未能确定最早实盘时间，请补齐后重新预览');
          if (index !== undefined) {
            const existing = next[index];
            if (qty == null || existing.actualQty === qty) continue;
            if (existing.actualQty != null)
              throw new Error('同一盘点明细已有不同实盘数，请先核对再带入');
            next[index] = {
              ...existing,
              // A quantity belongs to the exact imported material, location, batch and owner.
              importDisplay: item.importDisplay,
              actualQty: qty,
              countedAt: time,
              remarks: item.remarks ?? existing.remarks,
              importJobId: jobId,
            };
          } else {
            positions.set(key, next.length);
            next.push({
              ...item,
              id: undefined,
              actualQty: qty,
              countedAt: time,
              importJobId: jobId,
              remarks: orderId && hasActual ? undefined : item.remarks,
            });
          }
          count++;
        }
        if (!count) {
          message.info('明细已在本次范围内，无需重新保存');
          return true;
        }
        form.setFieldValue('lines', next);
        markDocumentModalFormDirty(form);
        onAdded?.();
        message.success(`已带入 ${count} 行，请核对后保存`);
        return true;
      }}
    />
  );
}
