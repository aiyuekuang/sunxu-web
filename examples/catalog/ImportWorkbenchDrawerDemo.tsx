import { Button, Checkbox, Space, Typography } from 'antd';
import { useRef, useState } from 'react';
import { SectionCard } from '../../src';
import {
  BusinessUiProvider,
  ImportWorkbenchDrawer,
  type ImportWorkbenchCapabilities,
  type ImportWorkbenchResult,
} from '../../src/business';

const demoCapabilities: ImportWorkbenchCapabilities = {
  requestTemplate: async () =>
    new Blob(['code,name\nM-001,示例物料'], { type: 'text/csv' }),
  preview: async () => ({
    jobId: 'demo-import-job',
    summary: { totalRows: 3, validRows: 1, warningRows: 1, errorRows: 1 },
    rows: [
      { id: '1', sourceRowNo: 2, status: 'valid' },
      {
        id: '2',
        sourceRowNo: 3,
        status: 'warning',
        warnings: ['物料分类将使用默认分类'],
      },
      {
        id: '3',
        sourceRowNo: 4,
        status: 'error',
        errors: ['物料编码不能为空'],
      },
    ],
  }),
  requestRows: async () => ({ list: [] }),
  execute: async ({ allowWarnings }) =>
    allowWarnings
      ? { importedRows: 2 }
      : { errors: ['请允许警告行导入后重试'] },
};

export function ImportWorkbenchDrawerDemo() {
  const [open, setOpen] = useState(false);
  const [update, setUpdate] = useState(false);
  const [partial, setPartial] = useState(false);
  const [interrupt, setInterrupt] = useState(false);
  const pending = useRef<{
    running: boolean;
    result: ImportWorkbenchResult;
  } | null>(null);
  const [lastAction, setLastAction] = useState('尚未执行导入');

  return (
    <SectionCard title="快速导入工作台">
      <Typography.Paragraph type="secondary">
        覆盖多目标切换、权限过滤、模板下载、Excel
        预览、警告策略和逐行错误/警告；服务由宿主注入。
      </Typography.Paragraph>
      <Space wrap>
        <Button type="primary" onClick={() => setOpen(true)}>
          打开快速导入
        </Button>
        <Button
          onClick={() => {
            setPartial(false);
            setUpdate(true);
          }}
        >
          仓位新增并更新
        </Button>
        <Button
          onClick={() => {
            setPartial(true);
            setUpdate(true);
          }}
        >
          分组部分成功
        </Button>
        <Checkbox
          checked={interrupt}
          onChange={(e) => setInterrupt(e.target.checked)}
        >
          模拟仓位导入回执中断
        </Checkbox>
        <Typography.Text role="status" aria-live="polite">
          {lastAction}
        </Typography.Text>
      </Space>
      <BusinessUiProvider
        hasPermission={(permission) => permission !== 'demo:import:supplier'}
        importWorkbenchCapabilities={demoCapabilities}
      >
        <ImportWorkbenchDrawer
          open={open}
          title="批量导入"
          targets={[
            {
              value: 'material',
              label: '物料档案',
              requiredPermission: 'demo:import:material',
            },
            {
              value: 'customer',
              label: '客户档案',
              requiredPermission: 'demo:import:customer',
            },
            {
              value: 'supplier',
              label: '供应商档案',
              requiredPermission: 'demo:import:supplier',
            },
          ]}
          onClose={() => setOpen(false)}
          onSuccess={() => setLastAction('导入完成，宿主已请求刷新列表')}
        />
      </BusinessUiProvider>
      <BusinessUiProvider
        hasPermission={() => true}
        importWorkbenchCapabilities={{
          ...demoCapabilities,
          requestFields: async () => [
            { key: 'name', label: '名称', writable: true },
          ],
          preview: async () => ({
            jobId: 'demo-locations',
            planVersion: 1,
            warningGroups: [
              {
                code: 'location_hierarchy',
                label: '调整仓位层级或下级路径',
                sourceRowNos: [2],
              },
            ],
            fields: [
              { key: 'code', label: '仓位编码' },
              { key: 'name', label: '名称', writable: true },
            ],
            rows: [
              {
                sourceRowNo: 2,
                status: 'warning',
                warnings: ['修改名称后，下级仓位路径将同步更新'],
                mappedJson: {
                  code: 'A1',
                  name: '东侧一排',
                  _action: 'update',
                  _diff: [{ field: 'name', before: '一排', after: '东侧一排' }],
                },
              },
              {
                sourceRowNo: 3,
                status: 'valid',
                mappedJson: { code: 'B2', name: '西侧二排', _action: 'create' },
              },
            ],
            summary: {
              totalRows: 2,
              validRows: 1,
              errorRows: 0,
              warningRows: 1,
            },
          }),
          requestRecent: async ({ jobId }) => {
            if (!pending.current || (jobId && jobId !== 'demo-locations'))
              return;
            const { running, result } = pending.current;
            pending.current.running = false;
            return {
              id: 'demo-locations',
              fileName: '仓位.xlsx',
              updatedAt: '刚刚',
              processing: running,
              result: running ? undefined : result,
            };
          },
          acknowledgeResult: () => {
            pending.current = null;
          },
          execute: async () => {
            const result = {
              importedRows: partial ? 1 : 2,
              errors: partial ? ['第 3 行仓位已存在，请重新预览'] : [],
              receipts: [
                { sourceRowNo: 2, businessId: 'demo-1', businessNo: 'A1' },
                ...(partial
                  ? []
                  : [
                      {
                        sourceRowNo: 3,
                        businessId: 'demo-2',
                        businessNo: 'B2',
                      },
                    ]),
              ],
            };
            if (interrupt) {
              pending.current = { running: true, result };
              throw new Error('回执中断，正在核对原任务');
            }
            return result;
          },
        }}
      >
        <ImportWorkbenchDrawer
          open={update}
          onClose={() => setUpdate(false)}
          title="导入仓位"
          targetType="warehouse_location"
          modes={['upsert']}
        />
      </BusinessUiProvider>
    </SectionCard>
  );
}
