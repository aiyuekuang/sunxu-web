import { useMemo, useRef, useState } from 'react';
import { Button, Segmented, Space, Switch, Typography } from 'antd';
import { ProTableSun } from '../../src/components/ProTableSun';
import { SectionCard } from '../../src/components/SectionCard';
import {
  createBusinessInvoiceDetailLedgerProTable,
  createBusinessInvoiceDetailLedgerSavedViewCodec,
  BusinessInvoiceOpeningImportDrawer,
  type BusinessInvoiceDetailLedgerFieldKey,
  type BusinessInvoiceDetailLedgerActionKey,
  type BusinessInvoiceDetailLedgerCapabilities,
  type BusinessInvoiceDetailLedgerFilters,
  type BusinessInvoiceDetailLedgerOptionSources,
  type BusinessInvoiceDetailLedgerProTableOptions,
  type BusinessInvoiceDetailLedgerSavedViewCodec,
  type BusinessInvoiceDetailLedgerSavedViewConfig,
  type BusinessInvoiceOpeningImportCapabilities,
} from '../../src/business/domains/accounting';
import type {
  BusinessInvoiceDetailRow,
  BusinessInvoiceDetailSummary,
} from '../../src/business/domains/accounting';
import type {
  ListWorkbenchHandle,
  SelectionController,
  SavedViewController,
  SavedViewRecord,
} from '../../src/components/listSchema.types';
import type { BusinessInvoiceMode } from '../../src/business/domains/accounting';
import type { DocumentLineCustomFieldSchema } from '../../src/business/domains/documents/document-line-custom-field-types';

const SERVER_SORT_FIELDS = [
  'itemName',
  'itemCode',
  'quantity',
  'unitPrice',
  'amountWithoutTax',
  'taxRate',
  'taxAmount',
  'totalAmount',
  'documentNo',
  'invoiceNo',
  'invoiceDate',
  'createdAt',
  'updatedAt',
];

const rows: BusinessInvoiceDetailRow[] = [
  {
    id: 'line-1',
    createdAt: '2026-11-01T09:10:00+08:00',
    updatedAt: '2026-11-01T09:10:00+08:00',
    invoiceId: 'invoice-1',
    lineNo: 1,
    materialId: 'material-1',
    itemName: '6061 铝型材',
    itemCode: 'MAT-AL-001',
    itemSpec: '20 × 30 × 2 mm',
    unit: 'piece',
    quantity: 24,
    documentNo: 'FP-2026-0018',
    invoiceNo: '12345678901234567890',
    invoiceDate: '2026-11-01',
    status: 'confirmed',
    category: 'blue',
    sourceMode: 'standard',
    matchStatus: 'matched',
    partnerName: '华东材料有限公司',
    externalDocumentNo: 'CG-2026-0132',
    unitPrice: 12.5,
    amountWithoutTax: 300,
    taxRate: 13,
    taxAmount: 39,
    totalAmount: 339,
    customValues: { batchTag: '批次 A' },
  },
  {
    id: 'line-2',
    createdAt: '2026-11-02T13:45:00+08:00',
    updatedAt: '2026-11-02T14:10:00+08:00',
    invoiceId: 'invoice-2',
    lineNo: 1,
    materialId: 'material-2',
    itemName: '委外加工费',
    itemCode: 'OUT-001',
    unit: 'hour',
    quantity: 2,
    documentNo: 'FP-2026-0021',
    invoiceDate: '2026-11-02',
    status: 'draft',
    category: 'red',
    sourceMode: 'opening_unmatched',
    matchStatus: 'unmatched',
    partnerName: '精工制造厂',
    externalDocumentNo: 'OLD-PO-884',
  },
];

const statusEnum = {
  draft: { text: '草稿', status: 'Default' },
  confirmed: { text: '已确认', status: 'Success' },
  cancelled: { text: '已取消', status: 'Error' },
};
const categoryEnum = {
  blue: { text: '蓝字', status: 'Processing' },
  red: { text: '红字', status: 'Error' },
};
const sourceModeEnum = {
  standard: { text: '本期业务', status: 'Processing' },
  opening_unmatched: { text: '期初迁移', status: 'Warning' },
  pre_invoice: { text: '订单预制', status: 'Default' },
};
const matchStatusEnum = {
  not_applicable: { text: '不适用', status: 'Default' },
  unmatched: { text: '未匹配', status: 'Warning' },
  partial_matched: { text: '部分匹配', status: 'Processing' },
  matched: { text: '已匹配', status: 'Success' },
};
const customFieldSchema: DocumentLineCustomFieldSchema = {
  schemaVersion: 1,
  fields: [
    {
      fieldKey: 'batchTag',
      label: '批次标签',
      fieldKind: 'input',
      dataType: 'text',
      displayJson: { showInList: true, listWidth: 150 },
    },
  ],
};
const partnerByInvoice = new Map([
  ['invoice-1', 'partner-1'],
  ['invoice-2', 'partner-2'],
]);

function createSummary(source: readonly BusinessInvoiceDetailRow[]): BusinessInvoiceDetailSummary {
  const summary = source.reduce<BusinessInvoiceDetailSummary>(
    (summary, row) => ({
      invoiceCount: summary.invoiceCount,
      itemCount: summary.itemCount + 1,
      materialCount: summary.materialCount,
      quantity: summary.quantity + row.quantity,
      amountWithoutTax: (summary.amountWithoutTax ?? 0) + (row.amountWithoutTax ?? 0),
      taxAmount: (summary.taxAmount ?? 0) + (row.taxAmount ?? 0),
      totalAmount: (summary.totalAmount ?? 0) + (row.totalAmount ?? 0),
    }),
    { invoiceCount: 0, itemCount: 0, materialCount: 0, quantity: 0 },
  );
  summary.invoiceCount = new Set(source.map((row) => row.invoiceId)).size;
  summary.materialCount = new Set(source.flatMap((row) => row.materialId ? [row.materialId] : [])).size;
  return summary;
}

function includesKeyword(row: BusinessInvoiceDetailRow, keyword?: string) {
  if (!keyword) return true;
  const normalized = keyword.toLocaleLowerCase();
  return [row.documentNo, row.invoiceNo, row.itemName, row.itemCode, row.partnerName]
    .some((value) => value?.toLocaleLowerCase().includes(normalized));
}

type DemoInvoiceSavedViewResource = Omit<
  SavedViewRecord<BusinessInvoiceDetailLedgerFilters>,
  'snapshot'
> & {
  config: BusinessInvoiceDetailLedgerSavedViewConfig;
};

function toDemoSavedViewRecord(
  resource: DemoInvoiceSavedViewResource,
  codec: BusinessInvoiceDetailLedgerSavedViewCodec,
): SavedViewRecord<BusinessInvoiceDetailLedgerFilters> {
  const { config, ...record } = resource;
  return { ...record, snapshot: codec.fromConfig(config) };
}

export function BusinessInvoiceDetailLedgerProTableDemo() {
  const [mode, setMode] = useState<BusinessInvoiceMode>('purchase');
  const [canViewPrices, setCanViewPrices] = useState(true);
  const [serverPriceVisible, setServerPriceVisible] = useState(true);
  const [importOpen, setImportOpen] = useState(false);
  const workbenchRef = useRef<ListWorkbenchHandle<BusinessInvoiceDetailLedgerFilters> | null>(null);
  const [selectedRowsByMode, setSelectedRowsByMode] = useState<Record<BusinessInvoiceMode, Record<string, BusinessInvoiceDetailRow>>>({ purchase: {}, sales: {} });
  const selectedRowsByKey = selectedRowsByMode[mode];
  const [lastAction, setLastAction] = useState('发票明细台账使用单一 ProTableSun 渲染');
  const [viewsByMode, setViewsByMode] = useState<Record<BusinessInvoiceMode, DemoInvoiceSavedViewResource[]>>({ purchase: [], sales: [] });
  const [activeViewByMode, setActiveViewByMode] = useState<Partial<Record<BusinessInvoiceMode, string>>>({});
  const viewResources = viewsByMode[mode];
  const activeViewId = activeViewByMode[mode];
  const savedViewCodec = useMemo<
    BusinessInvoiceDetailLedgerSavedViewCodec<BusinessInvoiceDetailLedgerSavedViewConfig>
  >(
    () => createBusinessInvoiceDetailLedgerSavedViewCodec({ mode, serverSortFields: SERVER_SORT_FIELDS }),
    [mode],
  );
  const views = useMemo(
    () => viewResources.map((resource) => toDemoSavedViewRecord(resource, savedViewCodec)),
    [savedViewCodec, viewResources],
  );
  const selectionController = useMemo<SelectionController<BusinessInvoiceDetailRow>>(
    () => ({
      selectedRowKeys: Object.keys(selectedRowsByKey),
      selectedRows: Object.values(selectedRowsByKey),
      selectedRowsCoverage: 'all-selected',
      onChange: (next) => {
        setSelectedRowsByMode((current) => ({
          ...current,
          [mode]: Object.fromEntries((next.selectedRows ?? []).map((row) => [row.id, row])),
        }));
      },
    }),
    [mode, selectedRowsByKey],
  );

  const viewController = useMemo<SavedViewController<BusinessInvoiceDetailLedgerFilters>>(() => ({
    items: views,
    activeId: activeViewId,
    onApply: async (id, { signal }) => {
      if (!signal.aborted) setActiveViewByMode((current) => ({ ...current, [mode]: id }));
    },
    onSave: async ({ id, name, snapshot }) => {
      const resource: DemoInvoiceSavedViewResource = {
        id: id ?? `demo-${Date.now()}`,
        name,
        scope: 'personal',
        version: 1,
        config: savedViewCodec.toConfig(snapshot),
      };
      const record = toDemoSavedViewRecord(resource, savedViewCodec);
      setViewsByMode((current) => ({
        ...current,
        [mode]: [...current[mode].filter((item) => item.id !== record.id), resource],
      }));
      setActiveViewByMode((current) => ({ ...current, [mode]: record.id }));
      return { status: 'success', record };
    },
    onRename: async ({ id, expectedVersion, name }) => {
      const current = viewResources.find((view) => view.id === id);
      if (!current || current.version !== expectedVersion) {
        return { status: 'conflict', currentVersion: current?.version };
      }
      const record = { ...current, name, version: current.version + 1 };
      setViewsByMode((currentViews) => ({
        ...currentViews,
        [mode]: currentViews[mode].map((item) => item.id === id ? record : item),
      }));
      return { status: 'success', record: toDemoSavedViewRecord(record, savedViewCodec) };
    },
    onDelete: async ({ id, expectedVersion }) => {
      const current = viewResources.find((view) => view.id === id);
      if (!current || current.version !== expectedVersion) {
        return { status: 'conflict', currentVersion: current?.version };
      }
      setViewsByMode((currentViews) => ({
        ...currentViews,
        [mode]: currentViews[mode].filter((item) => item.id !== id),
      }));
      if (activeViewId === id) {
        setActiveViewByMode((current) => ({ ...current, [mode]: undefined }));
      }
      return { status: 'success' };
    },
    onSetDefault: async ({ id, expectedVersion }) => {
      const current = viewResources.find((view) => view.id === id);
      if (!current || current.version !== expectedVersion) {
        return { status: 'conflict', currentVersion: current?.version };
      }
      const next = viewResources.map((item) => ({ ...item, isDefault: item.id === id }));
      const record = next.find((item) => item.id === id)!;
      setViewsByMode((currentViews) => ({ ...currentViews, [mode]: next }));
      return { status: 'success', record: toDemoSavedViewRecord(record, savedViewCodec) };
    },
    onReorder: async (ids) => {
      const order = new Map(ids.map((id, index) => [id, index]));
      setViewsByMode((currentViews) => ({
        ...currentViews,
        [mode]: [...currentViews[mode]].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)),
      }));
    },
  }), [activeViewId, mode, savedViewCodec, viewResources, views]);

  const optionSources = useMemo<BusinessInvoiceDetailLedgerOptionSources>(() => ({
    partner: async ({ search, signal }) => {
      if (signal.aborted) return { items: [] };
      const items = [
        { label: '华东材料有限公司', value: 'partner-1' },
        { label: '精工制造厂', value: 'partner-2' },
      ].filter((item) => !search || item.label.includes(search));
      return { items };
    },
    material: async ({ search, signal }) => {
      if (signal.aborted) return { items: [] };
      return {
        items: [
          { label: '6061 铝型材', value: 'material-1' },
          { label: '委外加工费', value: 'material-2' },
        ].filter((item) => !search || item.label.includes(search)),
      };
    },
  }), []);

  const importCapabilities = useMemo<BusinessInvoiceOpeningImportCapabilities>(() => ({
    async importOpeningInvoices(_mode, request) {
      setLastAction(`已接收导入文件：${request.fileName}`);
      return {
        total: 2,
        succeeded: 1,
        failed: 1,
        rows: [
          { rowNo: 2, success: true, invoiceId: 'invoice-imported', duplicate: false },
          { rowNo: 3, success: false, error: '真实发票号格式错误', duplicate: false },
        ],
      };
    },
    downloadTemplate(fileName, csv) {
      setLastAction(`宿主下载：${fileName}（${csv.split('\n').length - 1} 行）`);
    },
    notify(type, message) {
      setLastAction(`${type === 'success' ? '成功' : '提示'}：${message}`);
    },
  }), []);

  const toolbarLeadingContent = (
    <Space wrap>
      <Segmented
        aria-label="发票明细台账模式"
        value={mode}
        options={[
          { label: '采购发票', value: 'purchase' },
          { label: '销售发票', value: 'sales' },
        ]}
        onChange={(value) => {
          setMode(value as BusinessInvoiceMode);
        }}
      />
      <Switch
        checked={canViewPrices}
        onChange={setCanViewPrices}
        aria-label="用户有价格查看权限"
      />
      <Typography.Text type="secondary">价格权限</Typography.Text>
      <Switch
        checked={serverPriceVisible}
        onChange={setServerPriceVisible}
        aria-label="服务端返回金额可见"
      />
      <Typography.Text type="secondary">服务端金额可见</Typography.Text>
      <Button onClick={() => setImportOpen(true)}>导入期初发票</Button>
    </Space>
  );

  const options: BusinessInvoiceDetailLedgerProTableOptions = {
    mode,
    canViewInvoice: true,
    canViewPrices,
    canExport: true,
    canCreate: true,
    statusEnum,
    categoryEnum,
    matchStatusEnum,
    sourceModeEnum,
    customFieldSchema,
    optionSources,
    formatNumber: (value) => value == null ? '-' : new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 }).format(value),
    formatCurrency: (value) => value == null ? '-' : `¥${new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 }).format(value)}`,
    formatDate: (value) => value || '-',
    formatDateTime: (value) => value || '-',
    formatUnit: (unit) => unit === 'piece' ? '件' : unit === 'hour' ? '小时' : unit ?? '',
    listApi: async (query, { signal }) => {
      await new Promise<void>((resolve) => setTimeout(resolve, 700));
      if (signal.aborted) return { list: [], total: 0, page: 1, pageSize: 20, summary: createSummary([]), priceVisible: serverPriceVisible };
      let result = rows.filter((row) => includesKeyword(row, query.keyword));
      if (query.lineIds?.length) result = result.filter((row) => query.lineIds?.includes(row.id));
      const partnerId = mode === 'purchase' ? query.supplierId : query.customerId;
      if (partnerId) result = result.filter((row) => partnerByInvoice.get(row.invoiceId) === partnerId);
      if (query.status) result = result.filter((row) => row.status === query.status);
      if (query.statuses?.length) result = result.filter((row) => query.statuses?.includes(row.status));
      if (query.category) result = result.filter((row) => row.category === query.category);
      if (query.sourceMode) result = result.filter((row) => row.sourceMode === query.sourceMode);
      if (query.matchStatus) result = result.filter((row) => row.matchStatus === query.matchStatus);
      if (query.materialId) result = result.filter((row) => row.materialId === query.materialId);
      if (query.itemCode) result = result.filter((row) => row.itemCode?.includes(query.itemCode!));
      if (query.startDate) result = result.filter((row) => row.invoiceDate >= query.startDate!);
      if (query.endDate) result = result.filter((row) => row.invoiceDate <= query.endDate!);
      const summary = createSummary(result);
      const sortKey = query.orderBy as keyof BusinessInvoiceDetailRow | undefined;
      if (sortKey) {
        result = [...result].sort((left, right) => {
          const a = left[sortKey];
          const b = right[sortKey];
          const compared = a == null ? -1 : b == null ? 1 : String(a).localeCompare(String(b), undefined, { numeric: true });
          return query.orderDir === 'ASC' ? compared : -compared;
        });
      }
      const page = query.page ?? 1;
      const pageSize = query.pageSize ?? 20;
      const offset = (page - 1) * pageSize;
      return {
        list: result.slice(offset, offset + pageSize),
        total: result.length,
        page,
        pageSize,
        summary,
        priceVisible: serverPriceVisible,
      };
    },
    exportApi: async (query) => new Blob([JSON.stringify(query, null, 2)], { type: 'application/json' }),
    downloadExport: async (_file, fileName) => setLastAction(`宿主下载回调收到：${fileName}`),
    openInvoice: (invoiceId) => setLastAction(`宿主导航回调收到：${invoiceId}`),
    selectionController,
    onCreate: () => setLastAction('宿主新增回调已触发'),
    toolbarLeadingContent,
    viewController,
    savedViewCodec,
  };
  const config = useMemo(() => createBusinessInvoiceDetailLedgerProTable(options), [
    activeViewId,
    canViewPrices,
    mode,
    optionSources,
    savedViewCodec,
    selectionController,
    serverPriceVisible,
    viewController,
  ]);
  const { savedViewCodec: _savedViewCodec, ...tableProps } = config;
  return (
    <SectionCard title="业务发票明细台账与期初导入">
      <Typography.Paragraph type="secondary">
        采购/销售发票明细由单一 ProTableSun 契约提供；视图 controller 通过公开 codec 保留既有资源中的筛选、列和排序结构。
      </Typography.Paragraph>
      <Typography.Paragraph type="secondary">{lastAction}</Typography.Paragraph>
      <ProTableSun<BusinessInvoiceDetailRow, BusinessInvoiceDetailLedgerFilters, BusinessInvoiceDetailSummary, BusinessInvoiceDetailLedgerFieldKey, {}, BusinessInvoiceDetailLedgerCapabilities, BusinessInvoiceDetailLedgerActionKey>
        ref={workbenchRef}
        {...tableProps}
      />
      <BusinessInvoiceOpeningImportDrawer
        mode={mode}
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onSuccess={() => {
          setLastAction('导入完成，已重新请求发票明细');
          void workbenchRef.current?.refresh();
        }}
        capabilities={importCapabilities}
      />
    </SectionCard>
  );
}
