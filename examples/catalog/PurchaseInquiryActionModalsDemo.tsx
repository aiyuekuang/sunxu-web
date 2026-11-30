import { useMemo, useState } from 'react';
import { App, Button, Space, Typography } from 'antd';
import { PurchaseInquiryActionModals } from '../../src/business/domains/procurement/PurchaseInquiryActionModals';
import type {
  PurchaseInquiryAction,
  PurchaseInquiryActionCapabilities,
  PurchaseInquiryDetail,
} from '../../src/business/domains/procurement/purchase-inquiry-action-modals-types';
import { SectionCard } from '../../src';

const sampleInquiry: PurchaseInquiryDetail = {
  id: 'inquiry-demo-2026-001',
  suppliers: [
    { supplierId: 'supplier-a', supplier: { name: '华东精密材料' } },
    { supplierId: 'supplier-b', supplier: { name: '新锐工业供应' } },
  ],
  items: [
    {
      id: 'inquiry-item-standard',
      materialId: 'material-aluminum',
      material: { name: '6061 铝型材' },
      inquiryQty: 120,
      purchaseQty: 120,
    },
    {
      id: 'inquiry-item-temporary',
      temporaryItemCode: 'TMP-CUSTOM-01',
      temporaryItemName: '定制连接件（临时询价品）',
      inquiryQty: 80,
    },
  ],
};

const demoMaterials = [
  { label: '6061 铝型材 · RM-AL-0081', value: 'material-aluminum', code: 'RM-AL-0081', name: '6061 铝型材' },
  { label: '不锈钢连接件 · RM-SS-0020', value: 'material-connector', code: 'RM-SS-0020', name: '不锈钢连接件' },
];

function filteredOptions<T extends { label: string; value: string; code?: string; name?: string }>(
  options: T[],
  params?: { keyWords?: string },
) {
  const keyword = (params?.keyWords ?? '').trim().toLocaleLowerCase();
  if (!keyword) return options;
  return options.filter((option) =>
    `${option.label} ${option.code ?? ''} ${option.name ?? ''}`
      .toLocaleLowerCase()
      .includes(keyword),
  );
}

export function PurchaseInquiryActionModalsDemo() {
  const { message } = App.useApp();
  const [action, setAction] = useState<PurchaseInquiryAction | null>(null);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [lastAction, setLastAction] = useState('尚未执行采购操作');

  const notifications = useMemo(
    () => ({
      success: (text: string) => message.success(text),
      warning: (text: string) => message.warning(text),
    }),
    [message],
  );

  const inquiryCapabilities = useMemo<PurchaseInquiryActionCapabilities>(
    () => ({
      canPerformAction: () => true,
      loadDetail: async () => sampleInquiry,
      compareQuotes: async () => ({
        items: [
          {
            inquiryItem: sampleInquiry.items?.[0] ?? { id: 'missing' },
            quotes: [
              { id: 'quote-a', supplierId: 'supplier-a', supplier: { name: '华东精密材料' }, unitPrice: 51.2 },
              { id: 'quote-b', supplierId: 'supplier-b', supplier: { name: '新锐工业供应' }, unitPrice: 49.8 },
            ],
          },
        ],
      }),
      bindMaterials: async ({ items }) => {
        setLastAction(`已模拟绑定 ${items.length} 条临时询价品`);
      },
      award: async ({ items }) => {
        setLastAction(`已模拟定标 ${items.length} 条询价明细`);
      },
      convertToOrders: async ({ updateMaterialSupplierPrice }) => {
        setLastAction(updateMaterialSupplierPrice ? '已模拟转单并同步中标价' : '已模拟定标转采购订单');
      },
      registerQuotation: async ({ items, supplierId }) => {
        setLastAction(`已模拟供应商 ${supplierId} 报价，${items.length} 条明细`);
      },
      requestActiveMaterials: async (params) => filteredOptions(demoMaterials, params),
      renderMaterialConfigEntryLabel: ({ children, show, onOpen }) => (
        <Space size={8}>
          <span>{children}</span>
          {show ? (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setLastAction('已打开物料配置入口；切回窗口会刷新候选');
                onOpen();
              }}
            >
              配置物料
            </Button>
          ) : null}
        </Space>
      ),
      subscribeToWindowFocus: (listener) => {
        window.addEventListener('focus', listener);
        return () => window.removeEventListener('focus', listener);
      },
      notifications,
      messages: {
        saveSuccess: '保存成功',
        confirmSuccess: '确认成功',
        convertSuccess: '转换成功',
      },
    }),
    [notifications],
  );

  const startInquiryAction = (nextAction: PurchaseInquiryAction) => {
    setAction(nextAction);
    setInquiryOpen(true);
  };

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <SectionCard title="采购询价操作">
        <Typography.Paragraph type="secondary">
          演示供应商报价登记、比价定标、正式物料绑定和定标转单；权限、服务、提示及物料配置链接均由宿主注入。
        </Typography.Paragraph>
        <Space wrap>
          <Button onClick={() => startInquiryAction('register-quote')}>登记供应商报价</Button>
          <Button onClick={() => startInquiryAction('award')}>比价定标</Button>
          <Button onClick={() => startInquiryAction('bind-materials')}>绑定正式物料</Button>
          <Button onClick={() => startInquiryAction('convert')}>定标转采购订单</Button>
        </Space>
        <PurchaseInquiryActionModals
          inquiry={sampleInquiry}
          action={action}
          open={inquiryOpen}
          onOpenChange={setInquiryOpen}
          onSuccess={async () => setLastAction('操作完成并刷新询价记录')}
          capabilities={inquiryCapabilities}
        />
      </SectionCard>

      <Typography.Text type="secondary" aria-live="polite">
        {lastAction}
      </Typography.Text>
    </Space>
  );
}
