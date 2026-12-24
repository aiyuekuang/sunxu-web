import { Button, Space } from 'antd';
import { StatusDisplay } from '../../../components/StatusDisplay';
import { renderCustomFieldCell } from '../documents/CustomFieldCell';
import {
  getVisibleDocumentLineCustomFields,
  resolveDocumentLineCustomFieldWidth,
} from '../documents/documentLineCustomFieldColumns';
import type { DocumentLineCustomFieldDefinition } from '../documents/document-line-custom-field-types';
import type {
  BatchActionSchema,
  ListCapabilityContext,
  ListRowActionSchemaItem,
} from '../../../components/listSchema.types';
import {
  buildBusinessInvoiceDetailLedgerQuery,
} from './business-invoice-detail-ledger-query';
import {
  BUSINESS_INVOICE_DETAIL_LEDGER_DEFAULT_SORT,
} from './business-invoice-detail-ledger-sort-policy';
import type {
  BusinessInvoiceDetailLedgerActionKey,
  BusinessInvoiceDetailLedgerFilters,
  BusinessInvoiceDetailLedgerCapabilities,
  BusinessInvoiceDetailLedgerProTableConfig,
  BusinessInvoiceDetailLedgerProTableOptions,
  BusinessInvoiceDetailLedgerSavedViewConfig,
  BusinessInvoiceDetailLedgerSchema,
} from './business-invoice-detail-ledger-protable-types';
import type { BusinessInvoiceDetailRow } from './business-invoice-detail-ledger-types';

const CREATE_ACTION = 'invoice.create';
const EXPORT_ACTION = 'invoice.export';
const OPEN_ACTION = 'invoice.open';
const EXPORT_SELECTED_ACTION = 'invoice.export-selected';
const CONFIRM_ACTION = 'invoice.confirm';
const CANCEL_ACTION = 'invoice.cancel';
const SUMMARY_RENDERER = 'business-invoice-detail-ledger-summary';
const priceCapabilityVisible = ({ capabilities }: ListCapabilityContext<BusinessInvoiceDetailLedgerCapabilities>) =>
  capabilities?.priceVisible === true;

function enumOptions(enumMap: Readonly<Record<string, { text: string }>>) {
  return Object.entries(enumMap).map(([value, item]) => ({
    label: item.text,
    value,
  }));
}

function hasValue(value: unknown): boolean {
  return value !== null && value !== undefined && value !== '';
}

function getCustomValue(
  row: BusinessInvoiceDetailRow,
  field: DocumentLineCustomFieldDefinition,
): unknown {
  const values =
    field.fieldKind === 'formula'
      ? row.customComputedValues
      : row.customValues;
  return values?.[field.fieldKey];
}

/**
 * @sunxu-layer business
 * @sunxu-domain accounting
 * @sunxu-reason Exposes the invoice detail ledger as one ProTableSun schema while the host keeps its existing mode-specific services, capability results, saved-view resources, formatting, and navigation callbacks.
 * Builds the official invoice detail-ledger ProTableSun props. The host controller uses the supplied codec to map snapshots to its selected purchase/sales resource.
 */
export function createBusinessInvoiceDetailLedgerProTable<
  Config extends BusinessInvoiceDetailLedgerSavedViewConfig = BusinessInvoiceDetailLedgerSavedViewConfig,
>(
  options: BusinessInvoiceDetailLedgerProTableOptions<Config>,
): BusinessInvoiceDetailLedgerProTableConfig<Config> {
  const {
    mode,
    canViewInvoice,
    canViewPrices,
    canExport,
    canCreate,
    canConfirm = false,
    canCancel = false,
    canEdit = false,
    canMatch = false,
    statusEnum,
    categoryEnum,
    matchStatusEnum,
    sourceModeEnum,
    dateRangePresets = [],
    customFieldSchema,
    optionSources,
    listApi,
    exportApi,
    downloadExport,
    openInvoice,
    selectionController,
    onCreate,
    onDocumentAction,
    onBatchDocumentAction,
    viewController,
    toolbarLeadingContent,
  } = options;
  const partnerKey = mode === 'purchase' ? 'supplierId' : 'customerId';
  const partnerLabel = mode === 'purchase' ? '供应商' : '客户';
  const invoiceName = mode === 'purchase' ? '采购发票' : '销售发票';
  const savedViewCodec = options.savedViewCodec;
  if (savedViewCodec.mode !== mode) {
    throw new Error('发票台账保存视图 codec 必须匹配当前模式');
  }
  const serverSortFields = savedViewCodec.serverSortFields;
  const sortFields = new Set(serverSortFields);
  const customFields = getVisibleDocumentLineCustomFields(customFieldSchema, 'showInList');
  const invoiceBatchActions: BatchActionSchema<BusinessInvoiceDetailLedgerActionKey>[] = [];
  if (canConfirm) {
    invoiceBatchActions.push({
      key: 'confirm-selected',
      actionKey: CONFIRM_ACTION,
      label: '批量确认',
    });
  }
  if (canCancel) {
    invoiceBatchActions.push({
      key: 'cancel-selected',
      actionKey: CANCEL_ACTION,
      label: '批量取消',
      danger: true,
    });
  }
  invoiceBatchActions.push({
    key: 'export-selected',
    actionKey: EXPORT_SELECTED_ACTION,
    label: '导出所选',
    iconKey: 'export',
  });

  const partnerFilter = {
    control: 'select' as const,
    label: partnerLabel,
    surface: 'quick' as const,
    frequency: 'high' as const,
    optionSourceKey: 'partner',
    placeholder: `选择${partnerLabel}`,
    controlProps: { allowClear: true, showSearch: true },
  };
  const partnerField: BusinessInvoiceDetailLedgerSchema['fields'][number] =
    mode === 'purchase'
      ? { key: 'supplierId', title: partnerLabel, filter: partnerFilter }
      : { key: 'customerId', title: partnerLabel, filter: partnerFilter };

  const fields: BusinessInvoiceDetailLedgerSchema['fields'][number][] = [
    partnerField,
    {
      key: 'materialId',
      title: '物料',
      filter: {
        control: 'select',
        label: '物料',
        surface: 'quick',
        frequency: 'high',
        optionSourceKey: 'material',
        placeholder: '选择物料',
        controlProps: { allowClear: true, showSearch: true },
      },
    },
    {
      key: 'status',
      title: '状态',
      dataIndex: 'status',
      display: 'status',
      table: { width: 105, rendererKey: 'invoice-status' },
      filter: {
        control: 'multiSelect',
        label: '状态',
        surface: 'quick',
        frequency: 'high',
        options: enumOptions(statusEnum),
        controlProps: { allowClear: true, showSearch: true },
        valueCodec: {
          toControlValue: (value) => Array.isArray(value) ? value : value ? [value] : [],
          fromControlValue: (value) => {
            if (Array.isArray(value)) {
              return value.length > 0
                ? value as BusinessInvoiceDetailLedgerFilters['status']
                : undefined;
            }
            return undefined;
          },
        },
      },
    },
    {
      key: 'itemCode',
      title: '项目编码',
      dataIndex: 'itemCode',
      table: {
        width: 160,
        ellipsis: true,
        sortable: sortFields.has('itemCode') ? 'remote' : false,
      },
      filter: {
        control: 'text',
        label: '项目编码',
        surface: 'advanced',
        groupKey: 'item',
        placeholder: '输入项目编码',
      },
    },
    {
      key: 'category',
      title: '发票类型',
      dataIndex: 'category',
      display: 'status',
      table: { width: 110, rendererKey: 'invoice-category' },
      filter: {
        control: 'select',
        label: '发票类型',
        surface: 'advanced',
        groupKey: 'invoice',
        options: enumOptions(categoryEnum),
        controlProps: { allowClear: true },
      },
    },
    {
      key: 'sourceMode',
      title: '来源方式',
      filter: {
        control: 'select',
        label: '来源方式',
        surface: 'advanced',
        groupKey: 'invoice',
        options: enumOptions(sourceModeEnum),
        placeholder: '选择来源方式',
        controlProps: { allowClear: true },
      },
    },
    {
      key: 'matchStatus',
      title: '匹配状态',
      dataIndex: 'matchStatus',
      display: 'status',
      table: { width: 120, rendererKey: 'invoice-match-status' },
      filter: {
        control: 'select',
        label: '匹配状态',
        surface: 'advanced',
        groupKey: 'invoice',
        options: enumOptions(matchStatusEnum),
        controlProps: { allowClear: true },
      },
    },
    {
      key: 'dateRange',
      title: '开票日期',
      filter: {
        control: 'dateRange',
        label: '开票日期',
        surface: 'advanced',
        groupKey: 'invoice',
        controlProps: {
          allowClear: true,
          presets: dateRangePresets.map(({ label, value }) => ({ label, value })),
        },
      },
    },
    {
      key: 'itemName',
      title: '物料/项目名称',
      dataIndex: 'itemName',
      table: {
        minWidth: 190,
        maxWidth: 360,
        ellipsis: true,
        sortable: sortFields.has('itemName') ? 'remote' : false,
      },
    },
    {
      key: 'itemSpec',
      title: '规格型号',
      dataIndex: 'itemSpec',
      table: { width: 150, ellipsis: true },
    },
    {
      key: 'unit',
      title: '单位',
      dataIndex: 'unit',
      table: { width: 90, align: 'center', rendererKey: 'invoice-unit' },
    },
    {
      key: 'quantity',
      title: '数量',
      dataIndex: 'quantity',
      display: 'number',
      table: {
        width: 110,
        align: 'right',
        sortable: sortFields.has('quantity') ? 'remote' : false,
        rendererKey: 'invoice-quantity',
      },
    },
    {
      key: 'unitPrice',
      title: '单价',
      dataIndex: 'unitPrice',
      display: 'number',
      table: {
        width: 110,
        align: 'right',
        sortable: sortFields.has('unitPrice') ? 'remote' : false,
        rendererKey: 'invoice-price',
        visibleWhen: priceCapabilityVisible,
      },
    },
    {
      key: 'amountWithoutTax',
      title: '未税金额',
      dataIndex: 'amountWithoutTax',
      display: 'number',
      table: {
        width: 130,
        align: 'right',
        sortable: sortFields.has('amountWithoutTax') ? 'remote' : false,
        rendererKey: 'invoice-price',
        visibleWhen: priceCapabilityVisible,
      },
    },
    {
      key: 'taxRate',
      title: '税率(%)',
      dataIndex: 'taxRate',
      display: 'number',
      table: {
        width: 110,
        align: 'right',
        sortable: sortFields.has('taxRate') ? 'remote' : false,
        rendererKey: 'invoice-price',
        visibleWhen: priceCapabilityVisible,
      },
    },
    {
      key: 'taxAmount',
      title: '税额',
      dataIndex: 'taxAmount',
      display: 'number',
      table: {
        width: 120,
        align: 'right',
        sortable: sortFields.has('taxAmount') ? 'remote' : false,
        rendererKey: 'invoice-price',
        visibleWhen: priceCapabilityVisible,
      },
    },
    {
      key: 'totalAmount',
      title: '价税合计',
      dataIndex: 'totalAmount',
      display: 'number',
      table: {
        width: 130,
        align: 'right',
        sortable: sortFields.has('totalAmount') ? 'remote' : false,
        rendererKey: 'invoice-price',
        visibleWhen: priceCapabilityVisible,
      },
    },
    ...customFields.map(
      (field) => {
        const fieldKey: `line-custom-${string}` = `line-custom-${field.fieldKey}`;
        return {
          key: fieldKey,
          title: `发票明细·${field.label}`,
          getValue: (row: BusinessInvoiceDetailRow) => getCustomValue(row, field),
          table: {
            width: resolveDocumentLineCustomFieldWidth(field),
            minWidth: Math.min(resolveDocumentLineCustomFieldWidth(field), 96),
            ellipsis: true,
            rendererKey: `invoice-custom-field:${field.fieldKey}`,
          },
        };
      },
    ),
    {
      key: 'documentNo',
      title: '登记单号',
      dataIndex: 'documentNo',
      table: {
        width: 170,
        ellipsis: true,
        sortable: sortFields.has('documentNo') ? 'remote' : false,
        rendererKey: 'invoice-document-number',
      },
    },
    {
      key: 'invoiceNo',
      title: '真实发票号',
      dataIndex: 'invoiceNo',
      table: {
        width: 170,
        ellipsis: true,
        sortable: sortFields.has('invoiceNo') ? 'remote' : false,
        rendererKey: 'invoice-number',
      },
    },
    {
      key: 'partnerName',
      title: partnerLabel,
      dataIndex: 'partnerName',
      table: { width: 180, ellipsis: true },
    },
    {
      key: 'externalDocumentNo',
      title: '来源单号',
      dataIndex: 'externalDocumentNo',
      table: { width: 170, ellipsis: true, rendererKey: 'invoice-external-document-number' },
    },
    {
      key: 'invoiceDate',
      title: '开票日期',
      dataIndex: 'invoiceDate',
      display: 'date',
      table: {
        width: 140,
        sortable: 'remote',
        rendererKey: 'invoice-date',
      },
    },
    {
      key: 'createdAt',
      title: '创建时间',
      dataIndex: 'createdAt',
      display: 'dateTime',
      table: {
        width: 160,
        sortable: sortFields.has('createdAt') ? 'remote' : false,
        rendererKey: 'invoice-date-time',
      },
    },
    {
      key: 'updatedAt',
      title: '更新时间',
      dataIndex: 'updatedAt',
      display: 'dateTime',
      table: {
        width: 160,
        sortable: sortFields.has('updatedAt') ? 'remote' : false,
        rendererKey: 'invoice-date-time',
      },
    },
  ];

  const schema: BusinessInvoiceDetailLedgerSchema = {
    id: `business-invoice-detail-ledger-${mode}`,
    schemaVersion: savedViewCodec.schemaVersion,
    layout: 'embedded',
    // 宿主（BusinessInvoiceDetailLedgerWorkbench）用 fill 容器（overflow:hidden）承载：
    // content 高度会把表格后的分页栏裁出可视区，与采购入库明细同款问题，走 fill 契约。
    height: 'fill',
    rowKey: 'id',
    fields,
    query: {
      mode: 'hybrid',
      ariaLabel: `${invoiceName}明细筛选`,
      keyword: {
        ariaLabel: `${invoiceName}明细关键词搜索`,
        placeholder: '发票号、往来单位、物料或开票项目',
      },
      fields: [partnerKey, 'materialId', 'status', 'itemCode', 'category', 'matchStatus', 'dateRange'],
      groups: [
        { key: 'item', label: '物料与项目' },
        { key: 'invoice', label: '发票条件' },
      ],
      columns: { default: 3, breakpoints: { sm: 1, md: 2, lg: 3, xl: 4 } },
      resetTo: 'empty',
      resetScope: 'allQuery',
    },
    table: {
      ariaLabel: `${invoiceName}明细结果`,
      resizableColumns: true,
      columnSettings: true,
      columnState: { orderable: true },
      sortMode: 'single',
      sortDirections: ['ascend', 'descend'],
      defaultSort: [BUSINESS_INVOICE_DETAIL_LEDGER_DEFAULT_SORT],
      scroll: { x: 'max-content' },
      summary: { rendererKey: SUMMARY_RENDERER },
    },
    rowActions: {
      getActions: (row): ListRowActionSchemaItem<BusinessInvoiceDetailLedgerActionKey>[] => {
        const actions: ListRowActionSchemaItem<BusinessInvoiceDetailLedgerActionKey>[] = [
          {
            key: 'open-invoice',
            actionKey: OPEN_ACTION,
            label: '查看单据',
          },
        ];
        if (canEdit && row.availableActions?.includes('update')) {
          actions.push({ key: 'edit-invoice', actionKey: 'invoice.edit', label: '编辑' });
        }
        if (canMatch && row.availableActions?.includes('match')) {
          actions.push({ key: 'match-invoice', actionKey: 'invoice.match', label: '匹配来源' });
        }
        if (canConfirm && row.availableActions?.includes('confirm')) {
          actions.push({ key: 'confirm-invoice', actionKey: CONFIRM_ACTION, label: '确认' });
        }
        if (canCancel && row.availableActions?.includes('cancel')) {
          actions.push({ key: 'cancel-invoice', actionKey: CANCEL_ACTION, label: '取消', tone: 'danger' });
        }
        return actions;
      },
    },
    selection: {
      type: 'checkbox',
      preserveAcrossPages: true,
      retention: 'preserve-valid',
      batchActions: invoiceBatchActions,
    },
    pagination: {
      mode: 'offset',
      defaultPageSize: 20,
      pageSizeOptions: [10, 20, 50, 100],
      position: 'bottom',
      showSizeChanger: true,
      showQuickJumper: true,
      showTotal: true,
    },
    toolbar: {
      controls: ['refresh', 'density', 'columnSettings'],
      primary: { key: 'create-invoice', actionKey: CREATE_ACTION, label: '新增发票' },
      export: { actionKey: EXPORT_ACTION, label: '导出', scope: 'current-query' },
    },
    views: {
      enabled: true,
      mode: 'personal-only',
      // The host codec maps these snapshot parts into the selected resource payload.
      snapshot: ['filters', 'sort', 'columns'],
    },
    states: {
      loading: { deferHeaderUntilFirstResult: true },
      requestError: { title: `${invoiceName}明细加载失败`, retryLabel: '重试' },
      empty: {
        'no-data': { kind: 'no-data', title: `暂无${invoiceName}明细` },
        'no-match': { kind: 'no-match', title: '没有符合条件的明细' },
      },
    },
  };

  const renderInvoiceNavigation = (label: string, row: BusinessInvoiceDetailRow) =>
    canViewInvoice && hasValue(label) ? (
      <Button
        type="link"
        size="small"
        aria-label={`打开发票 ${label}`}
        onClick={() => openInvoice(row.invoiceId)}
        style={{ paddingInline: 0 }}
      >
        {label}
      </Button>
    ) : (
      label
    );

  const customFieldCells = Object.fromEntries(
    customFields.map((field) => [
      `invoice-custom-field:${field.fieldKey}`,
      ({ row }: { value: unknown; row: BusinessInvoiceDetailRow; index: number }) =>
        renderCustomFieldCell(field, {
          computedValues: row.customComputedValues,
          rawValues: row.customValues,
          errors: row.customComputedErrors,
        }),
    ]),
  );
  const renderers: BusinessInvoiceDetailLedgerProTableConfig['renderers'] = {
    cells: {
      ...customFieldCells,
      'invoice-status': ({ value }) => (
        <StatusDisplay value={typeof value === 'string' ? value : undefined} enumMap={statusEnum} />
      ),
      'invoice-category': ({ value }) => (
        <StatusDisplay value={typeof value === 'string' ? value : undefined} enumMap={categoryEnum} />
      ),
      'invoice-match-status': ({ value }) => (
        <StatusDisplay value={typeof value === 'string' ? value : undefined} enumMap={matchStatusEnum} />
      ),
      'invoice-unit': ({ value }) => {
        const formatted = options.formatUnit(typeof value === 'string' ? value : undefined);
        return formatted || '-';
      },
      'invoice-quantity': ({ value }) =>
        options.formatNumber(typeof value === 'number' ? value : undefined),
      'invoice-price': ({ value, capabilities }) =>
        capabilities?.priceVisible === true && hasValue(value)
          ? options.formatNumber(typeof value === 'number' ? value : Number(value))
          : '-',
      'invoice-document-number': ({ row }) =>
        renderInvoiceNavigation(row.documentNo, row),
      'invoice-number': ({ value, row }) =>
        hasValue(value) ? renderInvoiceNavigation(String(value), row) : '待回填',
      'invoice-external-document-number': ({ value }) =>
        hasValue(value) ? String(value) : '-',
      'invoice-date': ({ value }) =>
        options.formatDate(typeof value === 'string' ? value : undefined),
      'invoice-date-time': ({ value }) =>
        options.formatDateTime(typeof value === 'string' ? value : undefined),
    },
    summaries: {
      [SUMMARY_RENDERER]: ({ result, capabilities }) => {
        if (!result) return null;
        return (
          <Space size={[16, 8]} wrap>
            <span>发票数 {options.formatNumber(result.invoiceCount)}</span>
            <span>明细行 {options.formatNumber(result.itemCount)}</span>
            <span>物料/项目数 {options.formatNumber(result.materialCount)}</span>
            <span>数量 {options.formatNumber(result.quantity)}</span>
            {capabilities?.priceVisible === true ? (
              <>
                <span>不含税金额 {options.formatCurrency(result.amountWithoutTax)}</span>
                <span>税额 {options.formatCurrency(result.taxAmount)}</span>
                <span>价税合计 {options.formatCurrency(result.totalAmount)}</span>
              </>
            ) : null}
          </Space>
        );
      },
    },
  };

  const request: BusinessInvoiceDetailLedgerProTableConfig['request'] = async (
    params,
    context,
  ) => {
    const response = await listApi(
      buildBusinessInvoiceDetailLedgerQuery(mode, params, {
        serverSortFields,
        canViewPrices,
        serverPriceVisible: context.currentCapabilities?.priceVisible ?? false,
      }),
      { signal: context.signal },
    );
    return {
      data: response.list,
      total: response.total,
      summary: response.summary,
      capabilities: { priceVisible: canViewPrices && response.priceVisible },
      success: true,
    };
  };

  const onToolbarAction: BusinessInvoiceDetailLedgerProTableConfig['onToolbarAction'] =
    (actionKey) => {
      if (actionKey === CREATE_ACTION) onCreate?.();
    };
  const onRowAction: BusinessInvoiceDetailLedgerProTableConfig['onRowAction'] =
    (actionKey, row) => {
      if (actionKey === OPEN_ACTION && canViewInvoice) {
        openInvoice(row.invoiceId);
        return;
      }
      if (
        (actionKey === 'invoice.edit' && canEdit) ||
        (actionKey === 'invoice.match' && canMatch) ||
        (actionKey === CONFIRM_ACTION && canConfirm) ||
        (actionKey === CANCEL_ACTION && canCancel)
      ) {
        void onDocumentAction?.(
          actionKey.replace('invoice.', '') as 'confirm' | 'cancel' | 'edit' | 'match',
          row,
        );
      }
    };
  const onBatchAction: BusinessInvoiceDetailLedgerProTableConfig['onBatchAction'] =
    async (actionKey, context) => {
      if (actionKey === CONFIRM_ACTION || actionKey === CANCEL_ACTION) {
        if (
          (actionKey === CONFIRM_ACTION && !canConfirm) ||
          (actionKey === CANCEL_ACTION && !canCancel)
        ) return;
        const invoiceIds = [...new Set(context.selection.selectedRows?.map((row) => row.invoiceId) ?? [])];
        if (invoiceIds.length === 0) return { status: 'rejected', message: '请先选择明细' };
        if (invoiceIds.length > 100) return { status: 'rejected', message: '最多选择100张发票' };
        await onBatchDocumentAction?.(actionKey, invoiceIds);
        // Host batch hooks own success and partial-failure selection reconciliation.
        return;
      }
      if (actionKey !== EXPORT_SELECTED_ACTION || !canExport) return;
      const lineIds = [...new Set(context.selection.selectedRows?.map((row) => row.id) ?? [])];
      if (lineIds.length === 0) return { status: 'rejected', message: '请先选择明细' };
      if (lineIds.length > 500) return { status: 'rejected', message: '最多导出500条明细' };
      const query = buildBusinessInvoiceDetailLedgerQuery(
        mode,
        {
          applied: context.applied,
          pagination: { mode: 'none' },
        },
        {
          serverSortFields,
          canViewPrices,
          serverPriceVisible: context.capabilities?.priceVisible ?? false,
          includePagination: false,
        },
      );
      const file = await exportApi({ ...query, lineIds });
      if (!(file instanceof Blob)) {
        throw new Error(`${invoiceName}明细导出响应不是文件`);
      }
      await downloadExport(file, `${invoiceName}所选明细_${Date.now()}.xlsx`);
      selectionController?.onChange?.(
        {
          selectedRowKeys: [],
          selectedRows: [],
          selectedRowsCoverage: 'current-page-only',
        },
        'clear',
      );
      return { status: 'completed' };
    };
  const onExport: BusinessInvoiceDetailLedgerProTableConfig['onExport'] = async (
    context,
  ) => {
    if (context.scope !== 'current-query') return { status: 'rejected', message: '当前台账仅支持按筛选结果导出' };
    const query = buildBusinessInvoiceDetailLedgerQuery(
      mode,
      {
        applied: context.applied,
        pagination: { mode: 'none' },
      },
      {
        serverSortFields,
        canViewPrices,
        serverPriceVisible: context.capabilities?.priceVisible ?? false,
        includePagination: false,
      },
    );
    const file = await exportApi(query);
    if (!(file instanceof Blob)) {
      throw new Error(`${invoiceName}明细导出响应不是文件`);
    }
    await downloadExport(file, `${invoiceName}明细_${Date.now()}.xlsx`);
    return { status: 'completed' };
  };

  return {
    schema,
    request,
    renderers,
    optionSources,
    viewController,
    savedViewCodec,
    ...(toolbarLeadingContent ? { toolbarLeadingContent } : {}),
    actionAvailability: {
      [CREATE_ACTION]: {
        visible: Boolean(canCreate && onCreate),
      },
      [EXPORT_ACTION]: {
        visible: canExport,
        visibleWhen: ({ capabilities }) => capabilities !== undefined,
      },
      [OPEN_ACTION]: {
        visible: canViewInvoice,
      },
      [CONFIRM_ACTION]: { visible: canConfirm },
      [CANCEL_ACTION]: { visible: canCancel },
      'invoice.edit': { visible: canEdit },
      'invoice.match': { visible: canMatch },
      [EXPORT_SELECTED_ACTION]: {
        visible: canExport,
      },
    },
    onToolbarAction,
    onExport,
    onRowAction,
    onBatchAction,
    ...(selectionController ? { selectionController } : {}),
  };
}
