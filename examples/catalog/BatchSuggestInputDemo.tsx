import { useMemo, useState } from 'react';
import { Segmented, Space, Switch, Typography } from 'antd';
import { SectionCard } from '../../src';
import {
  BatchSuggestInput,
  BusinessUiProvider,
  type BatchSuggestionMode,
  type BatchSuggestionRecord,
  type BatchSuggestCapabilities,
} from '../../src/business';

const demoBatches: BatchSuggestionRecord[] = [
  {
    id: 'batch-available',
    batchNo: 'LOT-2026-0418',
    status: 'available',
    expiryDate: '2099-12-31',
    qty: 36,
    warehouse: { name: '原材料仓' },
    locationId: 'location-a',
    location: { pathName: 'A区 / 02排 / 03层' },
  },
  {
    id: 'batch-expired',
    batchNo: 'LOT-2020-0007',
    status: 'available',
    expiryDate: '2020-01-01',
    qty: 3,
    warehouse: { name: '原材料仓' },
    locationId: 'location-old',
  },
  {
    id: 'batch-consumed',
    batchNo: 'LOT-2025-0102',
    status: 'consumed',
    expiryDate: '2099-12-31',
    qty: 0,
    storageLocationSnapshot: '历史仓位快照',
  },
];

export function BatchSuggestInputDemo() {
  const [mode, setMode] = useState<BatchSuggestionMode>('outbound');
  const [batchNo, setBatchNo] = useState('');
  const [selectedBatch, setSelectedBatch] = useState('尚未选择批次');
  const [failRequest, setFailRequest] = useState(false);
  const [locationScope, setLocationScope] = useState(false);
  const capabilities = useMemo<BatchSuggestCapabilities>(
    () => ({
      statusText: { available: '可用', consumed: '已耗用' },
      async listBatches(params) {
        await new Promise((resolve) => window.setTimeout(resolve, 160));
        if (failRequest) throw new Error('查询失败');
        const query = params.keyword?.trim().toLocaleLowerCase();
        return {
          list: demoBatches.filter(
            (batch) => (!params.locationId || batch.locationId === params.locationId) &&
              (!query || batch.batchNo.toLocaleLowerCase().includes(query)),
          ),
        };
      },
    }),
    [failRequest],
  );

  return (
    <SectionCard title="批次联想与扫码选择">
      <Typography.Paragraph type="secondary">
        出库显示可用且未过期批次，入库排除已耗用批次，盘点保留隔离和过期批次。扫码精确匹配后回传批次记录。
      </Typography.Paragraph>
      <Space orientation="vertical" size={8} style={{ width: '100%' }}>
        <Segmented
          aria-label="批次选择模式"
          value={mode}
          options={[
            { label: '出库', value: 'outbound' },
            { label: '入库', value: 'inbound' },
            { label: '盘点', value: 'count' },
          ]}
          onChange={(value) => setMode(value as BatchSuggestionMode)}
        />
        <Space>
          <Switch checked={failRequest} onChange={setFailRequest} aria-label="模拟查询失败" />
          模拟查询失败
        </Space>
        <Space>
          <Switch checked={locationScope} onChange={setLocationScope} aria-label="限定仓位" />
          限定仓位
        </Space>
        <BusinessUiProvider
          hasPermission={() => true}
          batchSuggestCapabilities={capabilities}
        >
          <BatchSuggestInput
            materialId="material-demo"
            warehouseId="warehouse-raw"
            locationId={locationScope ? 'location-a' : undefined}
            mode={mode}
            value={batchNo}
            onChange={setBatchNo}
            onSelectBatch={(batch) => setSelectedBatch(batch.batchNo)}
          />
        </BusinessUiProvider>
        <Typography.Text type="secondary" aria-live="polite">
          当前批号：{batchNo || '空'}；选中记录：{selectedBatch}
        </Typography.Text>
      </Space>
    </SectionCard>
  );
}
