import type { StatusMap } from '../../src/components/StatusDisplay';
import { App, Button } from 'antd';
import { useMemo, useState } from 'react';
import { SaleDeliveryDocumentActionDrawer } from '../../src/business/domains/sales/SaleDeliveryDocumentActionDrawer';
import { RowActions } from '../../src/components/RowActions';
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
  warehouseId: 'warehouse-demo',
  warehouse: { name: '成品仓' },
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

  const deliveryDetail: SaleDeliveryActionDrawerModel = useMemo(() => ({
    ...demoDelivery,
    warehouseId: 'warehouse-demo',
    sourceOrderNos: ['XS-2026-018', 'XS-2026-019'],
    deliveryDate: '2026-11-20',
    remarks: '目录演示销售出库单',
    attachmentUrls: [],
    items: [
      {
        id: saleDeliveryRow.id,
        warehouseId: saleDeliveryRow.warehouseId,
        warehouse: saleDeliveryRow.warehouse,
        sourceOrderNo: 'XS-2026-018',
        sourceOrderLineNo: 2,
        serialNumbers: ['SN-018-001', 'SN-018-002'],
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
        renderActions={(order, refresh) => (
          <RowActions
            ariaLabel={`更多操作 ${order.deliveryNo ?? ''}`}
            actions={[
              { key: 'edit', kind: 'edit', onClick: () => message.info('完整编辑器由宿主打开') },
              { key: 'print', label: '打印', onClick: () => message.info('打印模板由宿主提供') },
              { key: 'refresh', label: '刷新', onClick: refresh },
            ]}
          />
        )}
        capabilities={{
          loadDetail: async () => {
            await new Promise<void>((resolve) => setTimeout(resolve, 450));
            return deliveryDetail;
          },
          statusEnum: deliveryStatusEnum,
          canEditCustomFields: true,
          items: deliveryItemsCapabilities,
        }}
      />
    </>
  );
}
