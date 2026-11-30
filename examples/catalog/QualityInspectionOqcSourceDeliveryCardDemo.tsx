import { Segmented, Space } from 'antd';
import { useState } from 'react';
import { SectionCard } from '../../src';
import { OqcSourceDeliveryCard } from '../../src/business';

type SourceScenario = 'ready' | 'missing' | 'error';

const delivery = {
  id: 'delivery-001',
  deliveryNo: 'XSCK-2026-0018',
  partnerNameSnapshot: '华东装备有限公司',
  status: 'shipped',
  deliveryDate: '2026-11-21',
  items: [
    {
      id: 'delivery-item-1',
      quantity: 12,
      batchNo: 'B-20261121-01',
      storageLocationSnapshot: '成品仓 / A-01-02',
      material: {
        unit: 'PCS',
        name: '不锈钢阀体',
        code: 'VALVE-001',
        spec: 'DN25',
      },
    },
  ],
};

export function QualityInspectionOqcSourceDeliveryCardDemo() {
  const [scenario, setScenario] = useState<SourceScenario>('ready');
  const deliveryOrderId = scenario === 'ready' ? delivery.id : `delivery-${scenario}`;

  return (
    <SectionCard title="OQC 来源出库追溯">
      <Space orientation="vertical" style={{ width: '100%' }}>
        <Segmented<SourceScenario>
          aria-label="来源状态"
          value={scenario}
          onChange={setScenario}
          options={[
            { label: '来源正常', value: 'ready' },
            { label: '来源未找到', value: 'missing' },
            { label: '加载失败', value: 'error' },
          ]}
        />
        <OqcSourceDeliveryCard
          inspection={{
            type: 'oqc',
            isAutoCreated: true,
            saleDeliveryOrderId: deliveryOrderId,
            saleDeliveryItemId: delivery.items[0].id,
          }}
          capabilities={{
            async loadDeliveryDetail() {
              await new Promise((resolve) => window.setTimeout(resolve, 450));
              if (scenario === 'error') throw new Error('模拟加载失败');
              return scenario === 'ready' ? delivery : null;
            },
            unitLabelMap: { PCS: '件' },
            deliveryStatusEnum: {
              shipped: { text: '已发货', status: 'Success' },
            },
            formatNumber: (value, options) =>
              Number(value ?? 0).toLocaleString('zh-CN', options),
          }}
        />
      </Space>
    </SectionCard>
  );
}
