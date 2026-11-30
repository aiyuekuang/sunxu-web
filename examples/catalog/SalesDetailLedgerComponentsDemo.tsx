import type { StatusMap } from '../../src/components/StatusDisplay';
import { App, Button } from 'antd';
import { useMemo, useState } from 'react';
import { SaleDeliveryDocumentActionDrawer } from '../../src/business/domains/sales/SaleDeliveryDocumentActionDrawer';
import type { SaleDeliveryDocumentActionsCapabilities } from '../../src/business/domains/sales/sale-delivery-document-actions-dropdown-types';
import type { SaleDeliveryItemsPanelCapabilities } from '../../src/business/domains/sales/sales-delivery-components-types';
import type { SaleDeliveryActionDrawerModel, SaleDeliveryDetailLedgerRow } from '../../src/business/domains/sales/sales-detail-ledger-types';

const demoMaterial = {
  id: 'material-demo',
  code: 'AL-BR-018',
  name: '精密铝合金支架',
  spec: '120×40 mm',
  unit: 'pcs',
  thumbnailUrl: null,
  primaryImageUrl: null,
  customValues: {},
};

const demoOrder = {
  id: 'sale-order-demo',
  orderNo: 'XS-2026-018',
  status: 'confirmed',
  availableActions: ['update', 'confirm', 'createDelivery', 'cancel'],
  partnerNameSnapshot: '演示客户',
  customer: { id: 'customer-demo', name: '演示客户' },
  createdAt: '2026-11-18T09:30:00.000Z',
  updatedAt: '2026-11-20T14:20:00.000Z',
};

const demoDelivery = {
  id: 'sale-delivery-demo',
  deliveryNo: 'XSCK-2026-018',
  status: 'draft',
  availableActions: ['update', 'confirm', 'cancel', 'return'],
  saleOrder: demoOrder,
  customer: { id: 'customer-demo', name: '演示客户' },
  partnerNameSnapshot: '演示客户',
  warehouse: { name: '成品仓' },
};

const saleDeliveryRow: SaleDeliveryDetailLedgerRow = {
  id: 'sale-delivery-line-demo',
  material: demoMaterial,
  deliveryOrder: demoDelivery,
  ledgerDate: '2026-11-20',
  originalQty: 12,
  reversedQty: 0,
  batchNo: 'LOT-2026-018',
  storageLocationSnapshot: '成品仓 / A区 / 01-02',
  ledgerAmount: 222,
  unitPrice: 18.5,
  amount: 222,
  discountRate: 100,
  discountAmount: 0,
  discountedAmount: 222,
  taxRate: 13,
  taxAmount: 28.86,
  totalAmount: 250.86,
  priceIncludesTax: false,
  priceSnapshot: { currency: 'CNY', amountPolicySnapshot: { policyCode: 'default' } },
  originalAmount: 222,
  createdAt: demoOrder.createdAt,
  updatedAt: demoOrder.updatedAt,
  remarks: '目录演示出库行',
  customValues: { lineAmount: 35.5 },
};

const deliveryStatusEnum: StatusMap = {
  draft: { text: '草稿', status: 'Default' },
  delivered: { text: '已出库', status: 'Success' },
};

export function SalesDetailLedgerComponentsDemo() {
  const { message } = App.useApp();
  const [deliveryDrawerOpen, setDeliveryDrawerOpen] = useState(false);

  const deliveryActions = useMemo<SaleDeliveryDocumentActionsCapabilities>(() => ({
    permissions: {
      loadApprovalStatus: false,
      edit: true,
      confirm: true,
      submitApproval: false,
      recallApproval: false,
      print: true,
      printRecords: true,
      cancel: true,
      reverse: true,
      createSaleReturn: true,
    },
    loadDetail: async () => ({
      id: demoDelivery.id,
      deliveryNo: demoDelivery.deliveryNo,
      status: demoDelivery.status,
      availableActions: demoDelivery.availableActions,
      items: [{ unitPrice: 18.5 }],
    }),
    loadApprovalStatus: async () => null,
    cancelDelivery: async () => undefined,
    confirmDelivery: async () => undefined,
    reverseDelivery: async () => undefined,
    submitApproval: async () => undefined,
    recallApproval: async () => undefined,
    createSaleReturnFromDelivery: async () => ({ id: 'sale-return-demo' }),
    returnReasonOptions: [{ label: '质量问题', value: 'quality_issue' }],
    returnReasonLoading: false,
    openPrint: () => message.info('打印模板与打印任务由宿主提供'),
    openPrintRecords: () => {
      message.info('打印记录由宿主提供');
    },
    navigateToSaleReturn: () => message.info('目录演示：打开销售退货单'),
    getErrorCode: () => undefined,
    getErrorMessage: (_error, fallback) => fallback ?? '演示操作失败',
    notifySuccess: (copy) => message.success(copy),
    notifyError: (copy) => message.error(copy),
    notifyWarning: (copy) => message.warning(copy),
    messages: {
      createSuccess: '销售退货单已创建',
      confirmSuccess: '销售出库单已确认',
      submitApprovalSuccess: '已提交审批',
      recallApprovalSuccess: '已撤回审批',
      cancelSuccess: '销售出库单已取消',
      reverseSuccess: '销售出库单已冲正',
    },
  }), [message]);

  const deliveryDetail: SaleDeliveryActionDrawerModel = useMemo(() => ({
    ...demoDelivery,
    warehouseId: 'warehouse-demo',
    deliveryDate: '2026-11-20',
    remarks: '目录演示销售出库单',
    attachmentUrls: [],
    items: [
      {
        id: saleDeliveryRow.id,
        materialId: demoMaterial.id,
        quantity: 12,
        batchNo: 'LOT-2026-018',
        storageLocationSnapshot: '成品仓 / A区 / 01-02',
        unitPrice: 18.5,
        amount: 222,
        totalAmount: 250.86,
        taxRate: 13,
        taxAmount: 28.86,
        priceSnapshot: saleDeliveryRow.priceSnapshot,
        material: demoMaterial,
      },
    ],
  }), []);

  const deliveryItemsCapabilities = useMemo<SaleDeliveryItemsPanelCapabilities>(() => ({
    loadDetail: async () => {
      await new Promise<void>((resolve) => setTimeout(resolve, 700));
      return deliveryDetail;
    },
    updateExecution: async () => undefined,
    canViewPrices: true,
    canUpdateExecution: true,
    unitLabelMap: { pcs: '件' },
    materialCustomFields: [],
    lineCustomFieldSchema: { schemaVersion: 1, fields: [] },
    maskAmount: (value) => String(value ?? '-'),
    renderAmountPolicySnapshotTag: ({ priceSnapshot }) => priceSnapshot
      ? <span>演示金额规则</span>
      : <span>-</span>,
    notify: { success: (copy) => message.success(copy) },
    stockLocationCapabilities: {
      canAccessLocations: true,
      requestCacheScope: 'catalog-demo',
      requestPrecheck: async ({ action, warehouseId }) => ({
        action, warehouseId, locationControlMode: 'optional', locationRequired: false, warnings: [], blockers: [],
      }),
      requestDistribution: async () => ({ locations: [] }),
      requestLocationList: async () => ({ list: [] }),
      requestLocationTree: async () => [],
      filterDisplayBlockers: (blockers) => blockers,
      renderConfigEntryFieldLabel: ({ children }) => children,
    },
    renderStockLocationSelector: ({ value, onChange }) => (
      <Button
        size="small"
        onClick={() => onChange({ locationId: value ? undefined : 'location-demo', storageLocation: 'A-01-02' })}
      >
        {value ? '清除演示仓位' : '设置演示仓位'}
      </Button>
    ),
    renderStockBalancePreview: ({ requiredQty }) => <span>演示可用库存 40 件 · 本次需求 {requiredQty ?? '-'} 件</span>,
    stockBalanceCapabilities: {
      canRead: true,
      requestContextKey: 'catalog-demo',
      loadPreview: async () => ({ warnings: [], blockers: [], bookQty: 40, reservedQty: 2, frozenQty: 0, availableQty: 38 }),
      formatQuantity: (value) => `${value} 件`,
      formatError: () => undefined,
      copy: {
        loading: '加载库存',
        errorFallback: '库存读取失败',
        currentStock: '当前库存',
        bookQty: '账面库存',
        availableQty: '可用库存',
        reservedQty: '已预留',
        frozenQty: '冻结库存',
        batchAvailableQty: '批号可用',
        adjustedQty: '调整后库存',
        shortageQty: '库存缺口',
        batchShortageQty: '批号缺口',
        outboundShortage: '库存不足',
      },
    },
    renderLineCustomFieldFormItems: () => null,
  }), [deliveryDetail, message]);

  return (
    <>
      <Button onClick={() => setDeliveryDrawerOpen(true)}>打开销售出库单动作抽屉</Button>
      <SaleDeliveryDocumentActionDrawer
        open={deliveryDrawerOpen}
        deliveryId={demoDelivery.id}
        onClose={() => setDeliveryDrawerOpen(false)}
        onActionSuccess={() => message.success('演示出库单已刷新')}
        onOpenFullEditor={() => message.info('完整编辑器由宿主打开')}
        capabilities={{
          loadDetail: async () => {
            await new Promise<void>((resolve) => setTimeout(resolve, 450));
            return deliveryDetail;
          },
          statusEnum: deliveryStatusEnum,
          canEditCustomFields: true,
          actions: deliveryActions,
          items: deliveryItemsCapabilities,
        }}
      />
    </>
  );
}
