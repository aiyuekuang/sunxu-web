import { useMemo, useState } from 'react';
import { Button, Typography } from 'antd';
import { SectionCard } from '../../src';
import { PurchaseReceiptDetailLedger } from '../../src/business/domains/procurement/PurchaseReceiptDetailLedger';
import type { DynamicFieldSet, SavedViewController, SavedViewRecord } from '../../src/components/listSchema.types';
import type {
  PurchaseReceiptDetailLedgerFilterValues,
  PurchaseReceiptDetailLedgerProps,
  PurchaseReceiptDetailLedgerQuery,
  PurchaseReceiptDetailLedgerResponse,
  PurchaseReceiptDetailLedgerRow,
} from '../../src/business/domains/procurement/purchase-receipt-detail-ledger-types';

const statusEnum = {
  draft: { text: '草稿', status: 'Default' },
  submitted: { text: '待处理', status: 'Warning' },
  completed: { text: '已完成', status: 'Success' },
  cancelled: { text: '已取消', status: 'Error' },
};
const returnStatusEnum = {
  ...statusEnum,
  outbound: { text: '已退库', status: 'Success' },
  reversed: { text: '已冲正', status: 'Error' },
};
const ledgerTypeEnum = {
  purchase_receipt: { text: '采购入库', status: 'Success' },
  purchase_return: { text: '采购退库', status: 'Warning' },
  reversal: { text: '冲正', status: 'Error' },
};
const qualityGateEnum = {
  pending: { text: '待检', status: 'Warning' },
  passed: { text: '检验合格', status: 'Success' },
  failed: { text: '检验不合格', status: 'Error' },
};

const receiptRows: PurchaseReceiptDetailLedgerRow[] = [{ id: 'receipt-line-1', ledgerRowId: 'receipt-ledger-1', ledgerType: 'purchase_receipt', receiptOrderId: 'receipt1', receiptNo: 'RK-2026-122', receiptDate: '2026-11-18', receiptQty: 48, quantity: 48, originalQty: 48, returnedQty: 6, reversedQty: 0, effectiveQty: 42, rejectedQty: 0, unitPrice: 14.5, amount: 696, originalAmount: 696, effectiveAmount: 609, totalAmount: 786.48, taxAmount: 90.48, supplierName: '华东铝业有限公司', purchaseOrderNo: 'CG-2026-090', purchaseOrderItem: { order: { id: 'po1', orderNo: 'CG-2026-090' } }, receiptOrder: { purchaseOrder: { id: 'po1', orderNo: 'CG-2026-090' } }, warehouseName: '原料仓', batchNo: 'LOT-018', supplierBatchNo: 'SUP-AL-882', storageLocationSnapshot: 'A区 / 01-02', grade: 'A', qualityGateStatus: 'passed', createdAt: '2026-11-18T10:20:00+08:00', updatedAt: '2026-11-18T10:45:00+08:00', material: { name: '6061 铝型材', code: 'MAT-AL-001', spec: '20×30 mm', unit: 'pcs' }, returnLedgerRows: [{ ledgerRowId: 'return-ledger-1', ledgerType: 'purchase_return', returnOrderId: 'r1', returnNo: 'TH-2026-018', returnStatus: 'completed', returnDate: '2026-11-19', ledgerQty: -6, returnQty: 6, ledgerAmount: -87 }] }];

function formatNumber(value: unknown) { return value == null || value === '' ? '-' : new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 4 }).format(Number(value)); }
function formatCurrency(value: unknown) { return value == null || value === '' ? '-' : `¥${new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value))}`; }
function formatDate(value?: string | null) { return value ? value.slice(0, 10) : '-'; }
function formatDateTime(value?: string | null) { return value ? value.replace('T', ' ').slice(0, 19) : '-'; }
function formatUnit(value?: string | null) { return value ? ({ pcs: '件', kg: '千克' }[value] ?? value) : ''; }
function matches(row: Record<string, any>, query: Record<string, unknown>) {
  for (const key of ['status', 'supplierId', 'customerId', 'materialId', 'warehouseId', 'batchNo', 'issueNo', 'orderNo', 'returnNo']) {
    const value = query[key];
    if (value == null || value === '') continue;
    const rowValue = row[key] ?? row.status;
    if (Array.isArray(value)) {
      if (!value.includes(rowValue)) return false;
    } else if (String(rowValue) !== String(value)) return false;
  }
  return true;
}

export function BusinessOperationalDetailLedgersDemo() {
  const [lastAction, setLastAction] = useState('');
  const [showAmounts, setShowAmounts] = useState(true);
  const [receiptActiveViewId, setReceiptActiveViewId] = useState('receipt-all');
  const [receiptViews, setReceiptViews] = useState<SavedViewRecord<PurchaseReceiptDetailLedgerFilterValues>[]>([
    { id: 'receipt-all', name: '全部入库流水', scope: 'system', isDefault: true, version: 1, snapshot: { schemaVersion: 1, dynamicFieldVersions: { line: 1, material: 1 } } },
    { id: 'receipt-completed', name: '已完成入库', scope: 'personal', version: 1, snapshot: { schemaVersion: 1, dynamicFieldVersions: { line: 1, material: 1 }, filters: { statuses: ['completed'] } } },
  ]);
  const receiptViewController = useMemo<SavedViewController<PurchaseReceiptDetailLedgerFilterValues>>(() => ({
    items: receiptViews,
    activeId: receiptActiveViewId,
    onApply: (id, { signal }) => {
      if (!signal.aborted && receiptViews.some((view) => view.id === id)) setReceiptActiveViewId(id);
    },
    onSave: (input) => {
      const record: SavedViewRecord<PurchaseReceiptDetailLedgerFilterValues> = {
        id: input.id ?? `receipt-view-${receiptViews.length + 1}`,
        name: input.name,
        scope: 'personal',
        version: 1,
        snapshot: input.snapshot,
      };
      setReceiptViews((current) => input.id
        ? current.map((view) => view.id === record.id ? record : view)
        : [...current, record]);
      setReceiptActiveViewId(record.id);
      return { status: 'success', record };
    },
    onRename: ({ id, expectedVersion, name }) => {
      const current = receiptViews.find((view) => view.id === id);
      if (!current) return { status: 'rejected', message: '个人视图已不存在' };
      const record = { ...current, name, version: expectedVersion + 1 };
      setReceiptViews((items) => items.map((view) => view.id === id ? record : view));
      return { status: 'success', record };
    },
    onDelete: ({ id }) => {
      if (id === receiptActiveViewId) return { status: 'rejected', message: '请先切换到其他视图' };
      setReceiptViews((items) => items.filter((view) => view.id !== id));
      return { status: 'success' };
    },
    onSetDefault: ({ id, expectedVersion }) => {
      const record = receiptViews.find((view) => view.id === id);
      if (!record) return { status: 'rejected', message: '个人视图已不存在' };
      const updated = { ...record, isDefault: true, version: expectedVersion + 1 };
      setReceiptViews((items) => items.map((view) => ({ ...view, isDefault: view.id === id })));
      return { status: 'success', record: updated };
    },
    onReorder: (ids) => setReceiptViews((items) => ids.map((id) => items.find((view) => view.id === id)).filter((view): view is SavedViewRecord<PurchaseReceiptDetailLedgerFilterValues> => Boolean(view))),
  }), [receiptActiveViewId, receiptViews]);
  const formats = { formatNumber, formatCurrency, formatDate, formatDateTime, formatUnit, formatSignedNumber: (value: unknown) => { const n = Number(value); return value == null ? '-' : `${n > 0 ? '+' : ''}${formatNumber(value)}`; } };
  const capabilities = useMemo<PurchaseReceiptDetailLedgerProps['capabilities']>(
    () => ({
      format: formats,
      requestList: async (q: PurchaseReceiptDetailLedgerQuery, { signal }): Promise<PurchaseReceiptDetailLedgerResponse> => {
        await new Promise<void>((resolve) => setTimeout(resolve, 700));
        if (signal.aborted) throw new DOMException('Request aborted', 'AbortError');
        const list = receiptRows.filter((r) => matches(r, q));
        return { list, total: list.length, summary: { receiptCount: 1, itemCount: list.length, originalQty: 48, returnedQty: 6, reversedQty: 0, effectiveQty: 42, pricedItemCount: 1, unpricedItemCount: 0, amount: 696, discountAmount: 0, discountedAmount: 696, taxAmount: 90.48, totalAmount: 786.48, originalAmount: 696, effectiveAmount: 609 }, priceVisible: true };
      },
      exportExcel: async (q: PurchaseReceiptDetailLedgerQuery, { columns }) => new Blob([JSON.stringify({ query: q, columns })]),
      downloadExport: (_blob, fileName) => setLastAction(`模拟导出完成：${fileName}`),
      optionSources: {
        supplier: async ({ signal }) => ({ items: signal.aborted ? [] : [{ label: '华东铝业有限公司', value: 'supplier1' }] }),
        material: async ({ signal }) => ({ items: signal.aborted ? [] : [{ label: '6061 铝型材', value: 'material1' }, { label: '精密支架', value: 'material2' }] }),
        purchaseOrder: async ({ signal }) => ({ items: signal.aborted ? [] : [{ label: 'CG-2026-090 (华东铝业有限公司)', value: 'po1' }] }),
        warehouse: async ({ signal }) => ({ items: signal.aborted ? [] : [{ label: '原料仓', value: 'warehouse1' }, { label: '五金仓', value: 'warehouse2' }] }),
      },
      statusEnum, returnStatusEnum, ledgerTypeEnum, qualityGateEnum,
      dateRangePresets: [],
      dynamicFieldSets: [
        {
          key: 'line',
          schemaVersion: 1,
          fields: [{ key: 'dynamic:line:inspectionLot', title: '来料检验批', dataIndex: ['customValues', 'inspectionLot'], table: { width: 140 } }],
        },
        {
          key: 'material',
          schemaVersion: 1,
          fields: [{ key: 'dynamic:material:materialGroup', title: '物料分组', dataIndex: ['customValues', 'materialGroup'], table: { width: 140 } }],
        },
      ] as unknown as readonly DynamicFieldSet<PurchaseReceiptDetailLedgerRow, PurchaseReceiptDetailLedgerFilterValues>[],
      viewController: receiptViewController,
      actionAvailability: { edit: { visible: true }, 'receipt-actions': { visible: true } },
      exportFileName: '采购入库明细示例.xlsx',
      defaultPageSize: 10,
      pageSizeOptions: [10, 20, 50],
      exportPermission: 'demo:receipt:export',
      createPermission: 'demo:receipt:create',
      canViewReceipt: true,
      canViewOrder: true,
      canViewReturn: true,
      canViewInspection: true,
      canExport: true,
      canCreate: true,
      canCreateLandedCost: true,
      getRowActions: (row) => row.receiptOrderId ? [
        { key: 'edit', actionKey: 'edit', label: '编辑' },
        { key: 'receipt-actions', actionKey: 'receipt-actions', label: '更多操作' },
      ] : [],
      onRowAction: (actionKey, _row, _context, reload) => {
        setLastAction(actionKey === 'receipt-actions' ? '采购入库生命周期操作' : actionKey);
        void reload();
      },
      navigateToReceipt: (id: string) => setLastAction(`打开入库单 ${id}`),
      navigateToPurchaseOrder: (id: string) => setLastAction(`打开采购订单 ${id}`),
      navigateToReturn: (id: string) => setLastAction(`打开退货单 ${id}`),
      onKeywordSearch: (value) => setLastAction(value ? `关键词：${value}` : ''),
      onClearSourceItemFilter: () => setLastAction('清除来源采购明细筛选'),
      maskAmount: (value) => showAmounts ? String(value) : '••••',
      amountDisplayToggle: <Button size="small" onClick={() => setShowAmounts(v => !v)}>{showAmounts ? '隐藏金额' : '显示金额'}</Button>,
      renderQualityGate: (row: PurchaseReceiptDetailLedgerRow) => <span>{qualityGateEnum[row.qualityGateStatus as keyof typeof qualityGateEnum]?.text ?? '-'}</span>,
      canPrint: true,
      openPrintBatch: (requests) => setLastAction(`提交入库/退库批量打印 ${requests.length} 张单据`),
      batchPrintActionNode: <Typography.Text type="secondary">入库和退库明细按所属单据去重打印</Typography.Text>,
      printParams: (row) => row.ledgerType === 'purchase_return' ? { businessType: 'purchase_return', businessId: row.returnLedgerRow?.returnOrderId ?? '' } : row.receiptOrderId ? { businessType: 'purchase_receipt', businessId: row.receiptOrderId } : null,
      initialPurchaseOrderId: undefined,
      initialPurchaseOrderItemId: undefined,
      renderLifecycle: () => <Typography.Text type="secondary">宿主注入：退料编辑/出库、质检详情、落地成本和打印作业。</Typography.Text>,
    }),
    [showAmounts],
  );

  return (
    <SectionCard title="采购入库明细">
      <Typography.Paragraph type="secondary">
        此示例通过 ProTableSun 与列表 schema 呈现采购入库和退库流水；请求、视图保存、导出、打印及单据动作由宿主能力注入。
      </Typography.Paragraph>
      {lastAction ? (
        <Typography.Text type="secondary" role="status" aria-live="polite">
          最近操作：{lastAction}
        </Typography.Text>
      ) : null}
      <PurchaseReceiptDetailLedger
        capabilities={capabilities}
        initialDateRange={['2026-11-01', '2026-11-30']}
        onCreate={() => setLastAction('新建采购入库')}
        onEdit={(id) => setLastAction(`编辑入库单 ${id}`)}
      />
    </SectionCard>
  );
}
