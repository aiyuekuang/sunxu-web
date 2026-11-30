import { Alert, Button, Drawer, Empty, Space, Spin, Typography } from 'antd';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ProDescriptions } from '@ant-design/pro-components';
import { ApprovalPanel } from '../documents/ApprovalPanel';
import { BusinessInvoiceCoverageCard } from '../accounting/BusinessInvoiceCoverageCard';
import { DocumentCustomFieldPanel } from '../documents/DocumentCustomFieldPanel';
import { FileUrlsInline } from '../shared/DrawingFilesInline';
import { SaleDeliveryDocumentActionsDropdown } from './SaleDeliveryDocumentActionsDropdown';
import { SaleDeliveryItemsPanel } from './SaleDeliveryItemsPanel';
import type {
  SaleDeliveryActionDrawerModel,
  SaleDeliveryDocumentActionDrawerProps,
} from './sales-detail-ledger-types';

/**
 * @sunxu-layer business
 * @sunxu-domain sales
 * @sunxu-reason Preserves the host delivery detail action workflow and related business panels while the host supplies detail loading, permissions, actions, and item execution capabilities.
 */
export function SaleDeliveryDocumentActionDrawer({
  open,
  deliveryId,
  onClose,
  onActionSuccess,
  onOpenFullEditor,
  capabilities,
}: SaleDeliveryDocumentActionDrawerProps) {
  return (
    <Drawer
      title="销售出库单详情"
      open={open}
      onClose={onClose}
      size="90vw"
      destroyOnHidden
    >
      {open && deliveryId ? (
        <SaleDeliveryDocumentActionDrawerContent
          key={deliveryId}
          deliveryId={deliveryId}
          onActionSuccess={onActionSuccess}
          onOpenFullEditor={onOpenFullEditor}
          capabilities={capabilities}
        />
      ) : null}
    </Drawer>
  );
}

function SaleDeliveryDocumentActionDrawerContent({
  deliveryId,
  onActionSuccess,
  onOpenFullEditor,
  capabilities,
}: Omit<SaleDeliveryDocumentActionDrawerProps, 'open' | 'onClose' | 'deliveryId'> & { deliveryId: string }) {
  const [result, setResult] = useState<
    | { status: 'loading' }
    | { status: 'error' }
    | { status: 'ready'; order: SaleDeliveryActionDrawerModel | null }
  >({ status: 'loading' });
  const { loadDetail: requestDetail } = capabilities;
  const detailRequestSequence = useRef(0);
  const loadDetail = useCallback(async () => {
    const requestId = ++detailRequestSequence.current;
    setResult({ status: 'loading' });
    try {
      const detail = await requestDetail(deliveryId);
      if (requestId === detailRequestSequence.current) {
        setResult({ status: 'ready', order: detail ?? null });
      }
    } catch {
      if (requestId === detailRequestSequence.current) setResult({ status: 'error' });
    }
  }, [deliveryId, requestDetail]);

  useEffect(() => {
    void loadDetail();
    return () => {
      detailRequestSequence.current += 1;
    };
  }, [loadDetail]);

  const refreshAfterAction = useCallback(() => {
    void loadDetail();
    onActionSuccess?.();
  }, [loadDetail, onActionSuccess]);

  if (result.status === 'loading') {
    return (
      <div role="status" aria-label="正在加载销售出库单" style={{ textAlign: 'center', padding: 48 }}>
        <Spin />
      </div>
    );
  }
  if (result.status === 'error') {
    return (
      <Alert type="error" showIcon title="销售出库单加载失败"
        action={<Button size="small" onClick={() => void loadDetail()}>重试</Button>}
      />
    );
  }
  const { order } = result;
  if (!order) return <Empty description="未找到销售出库单" />;

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <div>
        <Space align="center" wrap>
          <div>
            <Typography.Title level={5} style={{ margin: 0 }}>
              {order.deliveryNo}
            </Typography.Title>
            {order.status
              ? capabilities.statusEnum[order.status]?.text ?? order.status
              : '-'}
          </div>
          <SaleDeliveryDocumentActionsDropdown
            deliveryId={order.id}
            deliveryNo={order.deliveryNo}
            hideDetailAction
            onOpenDetail={() => undefined}
            onEdit={(id) => onOpenFullEditor?.(id)}
            onActionSuccess={refreshAfterAction}
            capabilities={capabilities.actions}
          />
        </Space>
      </div>

      <ProDescriptions<SaleDeliveryActionDrawerModel>
        column={2}
        dataSource={order}
        columns={[
          {
            title: '客户',
            render: () => order.partnerNameSnapshot || order.customer?.name || '-',
          },
          {
            title: '销售订单',
            render: () => order.saleOrder?.orderNo || '-',
          },
          {
            title: '出库仓库',
            render: () => order.warehouse?.name || '-',
          },
          {
            title: '出库日期',
            dataIndex: 'deliveryDate',
            valueType: 'date',
          },
          { title: '备注', dataIndex: 'remarks' },
        ]}
      />

      <DocumentCustomFieldPanel
        objectType="sale_delivery"
        objectId={order.id}
        editable={capabilities.canEditCustomFields}
      />

      <ApprovalPanel
        entityType="sale_delivery"
        entityId={order.id}
        entityStatus={order.status}
        allowReset={['draft', 'submitted'].includes(String(order.status))}
        onStatusChange={refreshAfterAction}
      />

      {order.status === 'delivered' ? (
        <BusinessInvoiceCoverageCard
          mode="sales"
          sourceType="sale_delivery"
          sourceId={order.id}
        />
      ) : null}

      <SaleDeliveryItemsPanel
        deliveryId={order.id}
        onActionSuccess={refreshAfterAction}
        onOpenFullEditor={onOpenFullEditor}
        capabilities={capabilities.items}
      />

      <div>
        <Typography.Text strong>出库附件</Typography.Text>
        <div style={{ marginTop: 8 }}>
          <FileUrlsInline
            value={order.attachmentUrls ?? []}
            emptyText="暂无出库附件"
            fileLabel="出库附件"
          />
        </div>
      </div>
    </Space>
  );
}
