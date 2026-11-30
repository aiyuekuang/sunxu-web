import { App, Button, Segmented, Space, Typography } from 'antd';
import { useMemo, useRef, useState } from 'react';
import { SectionCard } from '../../src';
import { OutsourcingProgressDrawer } from '../../src/business/domains/procurement/OutsourcingProgressDrawer';
import type {
  OutsourcingOrderStep,
  OutsourcingOrderStepInput,
  OutsourcingProgressDrawerCapabilities,
  OutsourcingProgressOrderRef,
  OutsourcingProgressReport,
} from '../../src/business/domains/procurement/outsourcing-progress-drawer-types';
const progressOrder: OutsourcingProgressOrderRef = {
  id: 'outsourcing-order-018',
  orderNo: 'WW-2026-0018',
  qty: 24,
  unit: '件',
};

const initialSteps: OutsourcingOrderStep[] = [
  { id: 'step-prep', name: '前处理', plannedQty: 24, latestProcessedQty: 24 },
  { id: 'step-coating', name: '喷涂', plannedQty: 24, latestProcessedQty: 12 },
  { id: 'step-inspection', name: '外观检验', plannedQty: 24, latestProcessedQty: 0 },
];

const demoReports: OutsourcingProgressReport[] = [
  {
    id: 'report-1',
    stepId: 'step-coating',
    step: { id: 'step-coating', name: '喷涂' },
    processedQty: 12,
    qualifiedQty: 11,
    defectQty: 1,
    reportedAt: '2026-11-21T08:30:00.000Z',
    source: 'supplier_scan',
    submitterName: '供应商操作员',
  },
  {
    id: 'report-2',
    processedQty: 24,
    qualifiedQty: 24,
    defectQty: 0,
    reportedAt: '2026-11-20T17:15:00.000Z',
    source: 'internal',
    submitterName: '生产计划员',
  },
];

function OutsourcingComponentsDemoContent() {
  const { message } = App.useApp();
  const [permissions, setPermissions] = useState<'full' | 'read-only'>('full');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lastAction, setLastAction] = useState('尚未执行操作');
  const [savedSteps, setSavedSteps] = useState(initialSteps);
  const savedStepsRef = useRef(savedSteps);
  savedStepsRef.current = savedSteps;
  const qrVersionRef = useRef(1);
  const canManage = permissions === 'full';

  const progressCapabilities = useMemo<OutsourcingProgressDrawerCapabilities>(
    () => ({
      canManage,
      requestSteps: async () => savedStepsRef.current,
      requestReports: async () => ({ list: demoReports }),
      generateQr: async () => ({
        token: 'demo-token-' + qrVersionRef.current,
        expiresAt: '2026-11-22T09:30:00.000Z',
        portalUrl: 'https://demo.example.test/outsourcing-report?token=demo-' + qrVersionRef.current,
      }),
      regenerateQr: async () => {
        const nextVersion = qrVersionRef.current + 1;
        qrVersionRef.current = nextVersion;
        return {
          token: 'demo-token-' + nextVersion,
          expiresAt: '2026-11-22T09:30:00.000Z',
          portalUrl: 'https://demo.example.test/outsourcing-report?token=demo-' + nextVersion,
        };
      },
      saveSteps: async (_orderId: string, steps: OutsourcingOrderStepInput[]) => {
        const nextSteps = steps.map((step, index) => {
          const saved = step.id
            ? savedStepsRef.current.find((item) => item.id === step.id)
            : undefined;
          return {
            id: step.id ?? 'demo-step-' + Date.now() + '-' + index,
            name: step.name,
            plannedQty: step.plannedQty,
            latestProcessedQty: saved?.latestProcessedQty ?? 0,
          };
        });
        savedStepsRef.current = nextSteps;
        setSavedSteps(nextSteps);
      },
      resolveQrUrl: (result) =>
        result.portalUrl ?? 'https://demo.example.test/outsourcing-report?token=' + result.token,
      renderQr: (value, options) => (
        <div
          role="img"
          aria-label={'二维码演示：' + value}
          style={{
            width: options.size,
            height: options.size,
            margin: '0 auto',
            display: 'grid',
            placeItems: 'center',
            border: '8px solid #fff',
            outline: '1px solid #d9d9d9',
            color: '#1677ff',
            background:
              'repeating-conic-gradient(#111 0% 25%, #fff 0% 50%) 50% / 22px 22px',
            fontSize: 12,
            fontWeight: 600,
            textShadow: '0 0 4px #fff, 0 0 4px #fff',
          }}
        >
          QR demo
        </div>
      ),
      formatDateTime: (value) =>
        value ? new Date(value).toLocaleString('zh-CN') : '-',
      notifySuccess: (text) => message.success(text),
    }),
    [canManage, message],
  );

  return (
    <SectionCard title="委外扫码进度">
      <Typography.Paragraph type="secondary">
        配置委外加工步骤并查看供应商扫码报工记录；权限、数据请求、二维码渲染和消息反馈由宿主能力注入。
      </Typography.Paragraph>
      <Space orientation="vertical" size={12} style={{ width: '100%' }}>
        <Space wrap>
          <Segmented
            aria-label="委外组件权限状态"
            value={permissions}
            options={[
              { label: '完整权限', value: 'full' },
              { label: '只读权限', value: 'read-only' },
            ]}
            onChange={(value) => setPermissions(value as typeof permissions)}
          />
          <Button onClick={() => setDrawerOpen(true)}>查看委外扫码进度</Button>
        </Space>
        <OutsourcingProgressDrawer
          open={drawerOpen}
          order={progressOrder}
          onClose={() => setDrawerOpen(false)}
          capabilities={progressCapabilities}
        />
        <Typography.Text role="status" aria-live="polite">
          {lastAction}
        </Typography.Text>
      </Space>
    </SectionCard>
  );
}

/** Independent catalog demo for the outsourcing detail and progress components. */
export function OutsourcingComponentsDemo() {
  return (
    <App>
      <OutsourcingComponentsDemoContent />
    </App>
  );
}
