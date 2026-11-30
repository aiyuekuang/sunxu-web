import { useMemo, useState } from 'react';
import { Button, Space, Typography } from 'antd';
import { SectionCard } from '../../src';
import { BusinessUiProvider } from '../../src/business';
import { CustomerMaterialDispositionForm } from '../../src/business/domains/inventory/CustomerMaterialDispositionForm';
import { CustomerMaterialDispositionReverseModal } from '../../src/business/domains/inventory/CustomerMaterialDispositionReverseModal';
import type { DocumentLineCustomFieldSchema } from '../../src/business/domains/documents/document-line-custom-field-types';
import type { StockLocationSelectCapabilities } from '../../src/business/domains/inventory/stock-location-select-field-types';
import type {
  CustomerMaterialDispositionFormCapabilities,
  CustomerMaterialDispositionOrder,
  CustomerMaterialDispositionReverseCapabilities,
} from '../../src/business/domains/inventory/customer-material-disposition-types';

const formSchema: DocumentLineCustomFieldSchema = {
  schemaVersion: 3,
  fields: [
    {
      fieldKey: 'condition',
      label: '物料状态',
      fieldKind: 'input',
      dataType: 'select',
      requiredPolicy: 'none',
      isActive: true,
      sortOrder: 1,
      displayJson: {
        showInForm: true,
        showInList: true,
        listWidth: 120,
        sortOrder: 1,
      },
      optionsJson: { options: ['良好', '待检', '破损'] },
    },
  ],
};

const typeEnum = {
  return: { text: '退回客户', status: 'Processing', color: '#1677FF' },
  loss: { text: '遗失', status: 'Error', color: '#CF1322' },
  scrap: { text: '损耗/报废', status: 'Warning', color: '#D46B08' },
} as const;

const statusEnum = {
  confirmed: { text: '已确认', status: 'Success', color: '#00B578' },
  reversed: { text: '已冲正', status: 'Warning', color: '#FF8F1F' },
} as const;

const demoOrder: CustomerMaterialDispositionOrder = {
  id: 'disposition-demo-001',
  dispositionNo: 'KFCZ-2026-0008',
  dispositionType: 'return',
  status: 'confirmed',
  disposedAt: '2026-11-20T09:30:00+08:00',
  confirmedAt: '2026-11-20T09:31:00+08:00',
  customer: { id: 'customer-demo', name: '华东精工' },
  reasonCode: 'return',
  logisticsNo: 'SF1234567890',
  remark: '来料余料退回',
  items: [{ id: 'item-demo-1' }],
};

function normalizeDateOnly(value: unknown): string | undefined {
  if (typeof value === 'string') return value.trim().slice(0, 10) || undefined;
  if (!value || typeof value !== 'object') return undefined;
  const candidate = value as { format?: (format: string) => string };
  return typeof candidate.format === 'function'
    ? candidate.format('YYYY-MM-DD') || undefined
    : undefined;
}

function createStockLocationCapabilities(): StockLocationSelectCapabilities {
  return {
    canAccessLocations: true,
    requestCacheScope: 'customer-disposition-demo',
    requestPrecheck: async ({ action, warehouseId }) => ({
      action,
      warehouseId,
      locationControlMode: 'required',
      locationRequired: true,
      warnings: [],
      blockers: [],
    }),
    requestDistribution: async () => ({ locations: [] }),
    requestLocationList: async () => ({
      list: [
        {
          id: 'location-a01',
          name: 'A-01',
          pathName: '客户料仓 / A 区 / A-01',
          allowStock: true,
          isActive: true,
        },
      ],
    }),
    requestLocationTree: async () => [],
    filterDisplayBlockers: (blockers) => blockers,
    renderConfigEntryFieldLabel: ({ children }) => children,
  };
}

export function CustomerMaterialDispositionComponentsDemo() {
  const [formOpen, setFormOpen] = useState(false);
  const [reverseOpen, setReverseOpen] = useState(false);
  const [lastAction, setLastAction] = useState('尚未执行操作');
  const formCapabilities = useMemo<CustomerMaterialDispositionFormCapabilities>(
    () => ({
      async requestAvailableSources({ customerId, keyword }) {
        if (!customerId) return { list: [] };
        const sources = [
          {
            sourceLayerId: 'source-layer-demo-001',
            sourceLayerType: 'tracked',
            stockManaged: true,
            sourceLabel: '客户来料登记 RK-2026-0128',
            materialId: 'material-demo-001',
            materialLabel: 'RM-AL-0012 · 6061 铝型材',
            batchNo: 'LOT-20261120-01',
            remainingQty: 38.5,
            openedAt: '2026-11-18T10:00:00+08:00',
          },
          {
            customerInboundId: 'inbound-demo-legacy',
            stockManaged: true,
            sourceLabel: '历史未分摊来源 RK-2024-0054',
            materialId: 'material-demo-001',
            materialLabel: 'RM-AL-0012 · 6061 铝型材',
            batchNo: null,
            remainingQty: 16,
            openedAt: '2024-07-01T10:00:00+08:00',
          },
          {
            customerInboundId: 'inbound-demo-external',
            stockManaged: false,
            sourceLabel: '未转库存外来物品 RK-2026-0134',
            materialLabel: '客户专用包装框',
            batchNo: null,
            remainingQty: 2,
            openedAt: '2026-11-19T14:00:00+08:00',
          },
        ];
        const normalized = keyword?.trim().toLowerCase();
        return {
          list: normalized
            ? sources.filter((source) =>
                `${source.sourceLabel} ${source.materialLabel}`
                  .toLowerCase()
                  .includes(normalized),
              )
            : sources,
        };
      },
      async confirm(request) {
        setLastAction(
          `已模拟确认 ${request.items.length} 条明细，幂等键 ${request.idempotencyKey.slice(0, 8)}…`,
        );
      },
      requestCustomerOptions: async () => [
        { label: '华东精工', value: 'customer-demo' },
      ],
      requestWarehouseOptions: async () => [
        { label: '客户料仓', value: 'warehouse-raw' },
      ],
      requestFormSchema: async () => formSchema,
      stockLocationCapabilities: createStockLocationCapabilities(),
      typeEnum,
      normalizeDateOnlyValue: normalizeDateOnly,
      getFieldHelpProps: (label) => ({ label }),
      notifyError: (message) => setLastAction(message),
    }),
    [],
  );

  const reverseCapabilities = useMemo<CustomerMaterialDispositionReverseCapabilities>(
    () => ({
      async reverse(request) {
        setLastAction(`已模拟冲正 ${request.id}，原因：${request.reason}`);
      },
      normalizeDateOnlyValue: normalizeDateOnly,
      statusEnum,
      typeEnum,
    }),
    [],
  );

  return (
    <SectionCard title="客户料处置组件">
      <Typography.Paragraph type="secondary">
        统一承载客户料退回、遗失和报废。已转库存的来源可按仓库、仓位与批号追溯；未转库存的外来物品只登记处置事实。
      </Typography.Paragraph>
      <Space wrap style={{ marginBottom: 16 }}>
        <Button type="primary" onClick={() => setFormOpen(true)}>
          新增处置
        </Button>
        <Button onClick={() => setReverseOpen(true)}>查看冲正确认</Button>
      </Space>
      <BusinessUiProvider
        hasPermission={() => true}
      >
        <CustomerMaterialDispositionForm
          open={formOpen}
          capabilities={formCapabilities}
          onClose={() => setFormOpen(false)}
          onSuccess={() => {
            setLastAction('客户料处置已确认');
            setFormOpen(false);
          }}
        />
        <CustomerMaterialDispositionReverseModal
          detail={reverseOpen ? demoOrder : null}
          capabilities={reverseCapabilities}
          onOpenChange={(open) => setReverseOpen(open)}
          onSuccess={() => setLastAction('处置冲正完成')}
        />
      </BusinessUiProvider>
      <Typography.Text type="secondary" aria-live="polite">
        {lastAction}
      </Typography.Text>
    </SectionCard>
  );
}
