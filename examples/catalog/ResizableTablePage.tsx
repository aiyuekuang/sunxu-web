import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Space, Switch, Table, Tag, Typography } from 'antd';
import type { ActionType, ProColumns, ProTableProps } from '@ant-design/pro-components';
import {
  ResizableProTable,
  ResizableTable,
  TableLongText,
  BusinessUiProvider,
  useTableExportLayout,
} from '../../src/business';
import { RowActions, SectionCard } from '../../src';

type DemoMaterial = {
  id: string;
  materialCode: string;
  materialName: string;
  materialSpec: string;
  materialUnit: string;
  quantity: number;
  standardCost: number;
  status: '在用' | '待检' | '停用';
  remark: string;
  createdAt: string;
};

const materials: DemoMaterial[] = [
  {
    id: 'mat-001',
    materialCode: 'RM-AL-0081',
    materialName: '6061 铝型材',
    materialSpec: '40 × 40 × 2.0 mm，阳极氧化银白色',
    materialUnit: '支',
    quantity: 24,
    standardCost: 1280.5,
    status: '在用',
    remark: '来料后按图纸核对截面、长度、壁厚和表面处理要求，并记录包装状态。',
    createdAt: '2026-11-18 09:20:00',
  },
  {
    id: 'mat-002',
    materialCode: 'PK-BOX-0003',
    materialName: '标准包装箱',
    materialSpec: '五层瓦楞，内尺寸 600 × 400 × 320 mm',
    materialUnit: '个',
    quantity: 6,
    standardCost: 52.75,
    status: '待检',
    remark: '核对供应商标签、箱体破损和本批包装数量。',
    createdAt: '2026-11-17 14:10:00',
  },
  {
    id: 'mat-003',
    materialCode: 'EL-MTR-0012',
    materialName: '三相异步电机',
    materialSpec: 'YE3-90S-4，1.1 kW，380 V',
    materialUnit: '台',
    quantity: 3,
    standardCost: 1860,
    status: '在用',
    remark: '安装前确认铭牌、接线盒、轴端和防护等级符合采购技术要求。',
    createdAt: '2026-11-16 11:45:00',
  },
  {
    id: 'mat-004',
    materialCode: 'HW-BOLT-0040',
    materialName: '六角螺栓',
    materialSpec: 'M8 × 40，8.8 级，镀锌',
    materialUnit: '件',
    quantity: 180,
    standardCost: 0.82,
    status: '在用',
    remark: '按包装批次抽检螺纹和镀层，异常件单独隔离。',
    createdAt: '2026-11-15 08:15:00',
  },
  {
    id: 'mat-005',
    materialCode: 'RM-SS-0210',
    materialName: '不锈钢板',
    materialSpec: 'SUS304，厚度 1.5 mm，2B 面',
    materialUnit: '张',
    quantity: 12,
    standardCost: 740.25,
    status: '待检',
    remark: '确认炉批号、材质证明和表面划伤后完成来料检验。',
    createdAt: '2026-11-14 16:30:00',
  },
  {
    id: 'mat-006',
    materialCode: 'EL-SEN-0108',
    materialName: '接近开关',
    materialSpec: 'M12，PNP 常开，检测距离 4 mm',
    materialUnit: '只',
    quantity: 8,
    standardCost: 95,
    status: '停用',
    remark: '替代型号评审通过后再恢复领用。',
    createdAt: '2026-11-13 10:05:00',
  },
  {
    id: 'mat-007',
    materialCode: 'PK-FILM-0009',
    materialName: '拉伸缠绕膜',
    materialSpec: '宽 500 mm，厚 20 μm',
    materialUnit: '卷',
    quantity: 15,
    standardCost: 18.6,
    status: '在用',
    remark: '确认膜卷端面和净重后入库。',
    createdAt: '2026-11-12 13:25:00',
  },
];

const EDITABLE_ACTION_COLUMN = Symbol('catalog-editable-action-column');
type DemoActionColumn = ProColumns<DemoMaterial> & {
  [EDITABLE_ACTION_COLUMN]?: true;
};

function KeyboardTableRegion({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  const regionRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={regionRef}
      className={['sxw-catalog-table-region', className]
        .filter(Boolean)
        .join(' ')}
      role="region"
      aria-label={label}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        const content = Array.from(
          regionRef.current?.querySelectorAll<HTMLElement>(
            '.ant-table-body, .ant-table-content',
          ) ?? [],
        ).find((element) => {
          const overflowX = window.getComputedStyle(element).overflowX;
          return (
            element.scrollWidth > element.clientWidth + 1 &&
            (overflowX === 'auto' || overflowX === 'scroll')
          );
        });
        if (!content) return;
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          content.scrollLeft -= 120;
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          content.scrollLeft += 120;
        } else if (event.key === 'Home') {
          event.preventDefault();
          content.scrollLeft = 0;
        } else if (event.key === 'End') {
          event.preventDefault();
          content.scrollLeft = content.scrollWidth;
        }
      }}
    >
      {children}
    </div>
  );
}

function ExportLayoutStatus() {
  const layout = useTableExportLayout();
  return (
    <Tag color="cyan">导出列 {layout?.columns.length ?? 0}</Tag>
  );
}

export function ResizableTablePage() {
  const [showEmpty, setShowEmpty] = useState(false);
  const [amountVisible, setAmountVisible] = useState(false);
  const [showAuditDates, setShowAuditDates] = useState(true);
  const [lastAction, setLastAction] = useState('尚未触发行操作');
  const [requestCount, setRequestCount] = useState(0);
  const actionRef = useRef<ActionType | undefined>(undefined);
  const previousShowEmpty = useRef(showEmpty);
  const data = useMemo(() => (showEmpty ? [] : materials), [showEmpty]);
  const maskAmount = useCallback(
    (value: string | number | null | undefined) =>
      value == null ? '-' : amountVisible ? String(value) : '****',
    [amountVisible],
  );

  useEffect(() => {
    if (previousShowEmpty.current === showEmpty) return;
    previousShowEmpty.current = showEmpty;
    actionRef.current?.reload();
  }, [showEmpty]);

  const columns = useMemo<ProColumns<DemoMaterial>[]>(() => {
    const editActionColumn: DemoActionColumn = {
      title: '操作',
      key: 'actions',
      valueType: 'option',
      width: 120,
      search: false,
      [EDITABLE_ACTION_COLUMN]: true,
      render: (_, row) => (
        <Space size={0}>
          <RowActions
            actions={[
              {
                key: 'edit',
                kind: 'edit',
                onClick: () => setLastAction(`编辑 ${row.materialCode}`),
              },
              {
                key: 'view',
                kind: 'view',
                onClick: () => setLastAction(`查看 ${row.materialCode}`),
              },
            ]}
          />
        </Space>
      ),
    };

    return [
      {
        title: '状态',
        dataIndex: 'status',
        valueType: 'select',
        valueEnum: {
          在用: { text: '在用', status: 'Success' },
          待检: { text: '待检', status: 'Warning' },
          停用: { text: '停用', status: 'Default' },
        },
        width: 100,
      },
      {
        title: '备注',
        dataIndex: 'remark',
        width: 280,
        search: false,
        ellipsis: true,
        render: (_, row) => <TableLongText value={row.remark} />,
      },
      { title: '数量', dataIndex: 'quantity', width: 100, search: false, align: 'right' },
      {
        title: '参考成本',
        dataIndex: 'standardCost',
        width: 120,
        search: false,
        align: 'right',
        render: (_, row) => maskAmount(`¥${row.standardCost.toFixed(2)}`),
      },
      { title: '单位', dataIndex: 'materialUnit', width: 84, search: false },
      { title: '规格型号', dataIndex: 'materialSpec', search: false, ellipsis: true },
      { title: '物料编码', dataIndex: 'materialCode', width: 148, search: false },
      { title: '物料名称', dataIndex: 'materialName', search: false },
      { title: '创建时间', dataIndex: 'createdAt', valueType: 'dateTime', width: 168, search: false },
      {
        title: '关键字',
        dataIndex: 'keyword',
        valueType: 'text',
        hideInTable: true,
        hideInSetting: true,
        fieldProps: { placeholder: '物料编码或名称' },
      },
      {
        title: '创建日期',
        dataIndex: 'createdAtRange',
        valueType: 'dateRange',
        hideInTable: true,
        hideInSetting: true,
        search: {
          transform: (value: [string, string]) => ({
            createdAtStart: value?.[0],
            createdAtEnd: value?.[1],
          }),
        },
      },
      editActionColumn,
    ];
  }, [maskAmount]);

  const request = useCallback<
    NonNullable<ProTableProps<DemoMaterial, Record<string, unknown>>['request']>
  >(
    async (params, sort) => {
      setRequestCount((count) => count + 1);
      const query = params as Record<string, unknown>;
      const keyword = String(query.keyword ?? '').trim().toLocaleLowerCase();
      const start = String(query.createdAtStart ?? '');
      const end = String(query.createdAtEnd ?? '');
      let rows = data.filter((row) => {
        const matchesKeyword =
          !keyword ||
          row.materialCode.toLocaleLowerCase().includes(keyword) ||
          row.materialName.toLocaleLowerCase().includes(keyword);
        const date = row.createdAt.slice(0, 10);
        return (
          matchesKeyword &&
          (!start || date >= start) &&
          (!end || date <= end)
        );
      });

      const [field, order] = Object.entries(sort ?? {}).find(
        ([, value]) => value === 'ascend' || value === 'descend',
      ) ?? [];
      if (field && (order === 'ascend' || order === 'descend')) {
        const direction = order === 'ascend' ? 1 : -1;
        rows = [...rows].sort((left, right) => {
          const leftValue = left[field as keyof DemoMaterial];
          const rightValue = right[field as keyof DemoMaterial];
          return String(leftValue).localeCompare(String(rightValue), 'zh-CN', {
            numeric: true,
          }) * direction;
        });
      }

      const current = Math.max(1, Number(query.current ?? 1));
      const pageSize = Math.max(1, Number(query.pageSize ?? 5));
      return {
        data: rows.slice((current - 1) * pageSize, current * pageSize),
        success: true,
        total: rows.length,
      };
    },
    [data],
  );

  return (
    <div className="sxw-docs-page-content sxw-catalog-resizable-table-page">
      <SectionCard title="长行操作菜单">
        <Space>
          <Typography.Text>物料操作</Typography.Text>
          <RowActions
            ariaLabel="物料操作"
            actions={[
              ...['查看', '编辑', '领料', '收料', '检验', '退料', '返修', '补料', '关闭'].map((label) => ({
                key: label,
                label,
                group: '业务操作',
                onClick: () => setLastAction(label),
              })),
              ...['打印单据', '打印发货单', '查看打印记录'].map((label) => ({
                key: label,
                label,
                group: '打印',
                onClick: () => setLastAction(label),
              })),
              { key: 'delete', kind: 'delete', onClick: () => setLastAction('删除') },
            ]}
          />
        </Space>
      </SectionCard>
      <SectionCard title="ResizableProTable：完整列表行为">
        <Space wrap size={12} className="sxw-catalog-resizable-table-page__controls">
          <label className="sxw-catalog-toggle">
            <Switch
              checked={showEmpty}
              onChange={setShowEmpty}
              aria-label="查看业务空态"
            />
            <span>查看业务空态</span>
          </label>
          <label className="sxw-catalog-toggle">
            <Switch
              checked={amountVisible}
              onChange={setAmountVisible}
              aria-label="显示金额"
            />
            <span>显示金额</span>
          </label>
          <label className="sxw-catalog-toggle">
            <Switch
              checked={showAuditDates}
              onChange={setShowAuditDates}
              aria-label="显示创建/更新日期伴列"
            />
            <span>显示日期伴列</span>
          </label>
          <Tag color="blue">请求 {requestCount} 次</Tag>
          <Typography.Text type="secondary" role="status">
            {lastAction}；双击普通行可触发行编辑回调。
          </Typography.Text>
        </Space>

        <Typography.Text type="secondary" role="note">
          兼容旧宿主的局部高度适配示例。新建单列表视口页请使用 CRUD 列表工作台的 fill 模式。
        </Typography.Text>
        <div className="sxw-catalog-fit-table-boundary">
          <KeyboardTableRegion
            label="物料台账，可用左右方向键查看全部列"
            className="sxw-catalog-fit-table-region"
          >
            <BusinessUiProvider
              hasPermission={() => true}
              maskAmount={maskAmount}
              amountVisibilityRevision={amountVisible}
              resolveRowEditAction={(columns, record) => {
                const canEdit = columns?.some((column) =>
                  Boolean((column as DemoActionColumn)[EDITABLE_ACTION_COLUMN]),
                );
                if (!canEdit || !record || typeof record !== 'object') return;
                const row = record as DemoMaterial;
                return {
                  onClick: () => setLastAction(`双击编辑 ${row.materialCode}`),
                };
              }}
            >
              <ResizableProTable<DemoMaterial>
                rowKey="id"
                actionRef={actionRef}
                headerTitle="物料台账"
                columns={columns}
                request={request}
                search={{
                  defaultCollapsed: false,
                  labelWidth: 'auto',
                }}
                options={{ density: true, setting: true, reload: false, fullScreen: false }}
                showAuditDateColumns={showAuditDates}
                toolBarRender={() => [<ExportLayoutStatus key="export-layout" />]}
                pagination={{ defaultPageSize: 5, pageSizeOptions: [5, 10] }}
                scroll={{ x: 'max-content' }}
                fitContainerHeight={{ bottomOffset: 12, minBodyHeight: 120 }}
                resizable={{
                  persistenceKey: 'sxw_catalog_material_table',
                  sortPersistenceKey: 'sxw_catalog_material_sort',
                  serverSortFields: ['materialCode', 'materialName', 'quantity', 'createdAt'],
                }}
                emptyGuidance="先检查当前筛选条件，或确认上游采购与物料配置已生成数据。"
                summary={(pageData) => {
                  const total = pageData.reduce((sum, row) => sum + row.quantity, 0);
                  return (
                    <Table.Summary>
                      <Table.Summary.Row>
                        <Table.Summary.Cell index={0} colSpan={4}>
                          当前页数量合计
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={4} align="right">
                          {total}
                        </Table.Summary.Cell>
                      </Table.Summary.Row>
                    </Table.Summary>
                  );
                }}
              />
            </BusinessUiProvider>
          </KeyboardTableRegion>
        </div>
      </SectionCard>

      <SectionCard title="ResizableTable：本地明细表格">
        <Typography.Paragraph type="secondary">
            默认显示行列分隔线；原生 Table 保留序号、列宽记忆、排序状态和金额显隐刷新，列宽拖动手柄仅在表头出现。
        </Typography.Paragraph>
          <KeyboardTableRegion label="本地物料明细，可用左右方向键查看全部列">
            <BusinessUiProvider
              hasPermission={() => true}
              maskAmount={maskAmount}
              amountVisibilityRevision={amountVisible}
            >
              <ResizableTable<DemoMaterial>
                rowKey="id"
                columns={[
                  { title: '物料名称', dataIndex: 'materialName' },
                  { title: '物料编码', dataIndex: 'materialCode', width: 148 },
                  {
                    title: '本地数量排序',
                    dataIndex: 'quantity',
                    width: 140,
                    sorter: (left, right) => left.quantity - right.quantity,
                  },
                  {
                    title: '参考成本',
                    dataIndex: 'standardCost',
                    width: 120,
                    align: 'right',
                    render: (_, row) =>
                      maskAmount(`¥${row.standardCost.toFixed(2)}`),
                  },
                  { title: '状态', dataIndex: 'status', width: 100 },
                ]}
                dataSource={materials.slice(0, 4)}
                pagination={{ defaultPageSize: 4, pageSize: 4 }}
                scroll={{ x: 688 }}
                resizable={{ persistenceKey: 'sxw_catalog_local_detail_table' }}
              />
            </BusinessUiProvider>
        </KeyboardTableRegion>
      </SectionCard>
    </div>
  );
}
