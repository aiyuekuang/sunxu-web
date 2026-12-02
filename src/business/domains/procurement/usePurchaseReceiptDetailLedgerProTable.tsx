import { Button, Space, Typography } from 'antd';
import { useCallback, useMemo, useRef, useState } from 'react';
import type { Key } from 'react';
import type {
  ListRequestParams,
  ListRendererRegistry,
  ListSchema,
  ListCapabilityContext,
  ListWorkbenchHandle,
  SelectionController,
} from '../../../components/listSchema.types';
import { StatusDisplay } from '../../../components/StatusDisplay';
import { createDocumentDetailLedgerListAdapter } from '../documents/document-detail-ledger-list';
import { PurchaseReceiptViewSwitch } from '../documents/DocumentViewSwitchPresets';
import type {
  PurchaseReceiptDetailLedgerFilterValues,
  PurchaseReceiptDetailLedgerProTableConfig,
  PurchaseReceiptDetailLedgerProps,
  PurchaseReceiptDetailLedgerQuery,
  PurchaseReceiptDetailLedgerRow,
  PurchaseReceiptDetailLedgerSummary,
  PurchaseReceiptDetailLedgerCapabilities,
} from './purchase-receipt-detail-ledger-types';

const priceCapabilityVisible = ({ capabilities }: ListCapabilityContext<PurchaseReceiptDetailLedgerCapabilities>) =>
  capabilities?.priceVisible === true;

function isReturnRow(row: PurchaseReceiptDetailLedgerRow) {
  return row.ledgerType === 'purchase_return';
}

function getLedgerRowKey(row: PurchaseReceiptDetailLedgerRow) {
  return row.ledgerRowId ?? row.id;
}

function expandLedgerRows(
  rows: readonly PurchaseReceiptDetailLedgerRow[],
): readonly PurchaseReceiptDetailLedgerRow[] {
  return rows.flatMap((row) => [
    row,
    ...(row.returnLedgerRows ?? []).map((item) => ({
      ...row,
      ledgerRowId: item.ledgerRowId,
      ledgerType: item.ledgerType,
      ledgerDate: item.returnDate ?? undefined,
      ledgerQty: item.ledgerQty,
      ledgerAmount: item.ledgerAmount,
      returnLedgerRow: item,
      returnLedgerRows: [],
    })),
  ]);
}

function buildPrintParams(
  row: PurchaseReceiptDetailLedgerRow,
  resolver?: PurchaseReceiptDetailLedgerProps['capabilities']['printParams'],
) {
  if (resolver) return resolver(row);
  if (isReturnRow(row)) {
    return row.returnLedgerRow?.returnOrderId
      ? {
          businessType: 'purchase_return',
          businessId: row.returnLedgerRow.returnOrderId,
        }
      : null;
  }
  return row.receiptOrderId
    ? { businessType: 'purchase_receipt', businessId: row.receiptOrderId }
    : null;
}

function buildReceiptQuery(
  params: ListRequestParams<PurchaseReceiptDetailLedgerFilterValues>,
  capabilities: PurchaseReceiptDetailLedgerProps['capabilities'],
  initialDateRange?: [string, string],
): PurchaseReceiptDetailLedgerQuery {
  const { applied, pagination } = params;
  const values = applied.values;
  const sort = applied.sort[0];
  const pageParams =
    pagination.mode === 'offset'
      ? { current: pagination.current, pageSize: pagination.pageSize }
      : pagination.mode === 'cursor'
        ? { cursor: pagination.cursor, pageSize: pagination.pageSize }
        : {};

  return {
    keyword: applied.keyword || undefined,
    statuses: values.statuses?.length ? [...values.statuses] : undefined,
    supplierId: values.supplierId || undefined,
    purchaseOrderId:
      capabilities.initialPurchaseOrderId || values.purchaseOrderId || undefined,
    purchaseOrderItemId:
      capabilities.initialPurchaseOrderItemId || undefined,
    materialId: values.materialId || undefined,
    warehouseId: values.warehouseId || undefined,
    batchNo: values.batchNo || undefined,
    startDate: values.receiptDateRange?.[0] || initialDateRange?.[0] || undefined,
    endDate: values.receiptDateRange?.[1] || initialDateRange?.[1] || undefined,
    orderBy: sort?.sortKey ?? sort?.fieldKey ?? 'receiptDate',
    orderDir: sort?.direction === 'ascend' ? 'ASC' : 'DESC',
    ...pageParams,
  };
}
function resolveStatusTone(status?: string) {
  switch (status) {
    case 'Success':
      return 'success' as const;
    case 'Processing':
      return 'processing' as const;
    case 'Warning':
      return 'warning' as const;
    case 'Error':
      return 'danger' as const;
    default:
      return 'neutral' as const;
  }
}

function deduplicatePrintParams(
  rows: readonly PurchaseReceiptDetailLedgerRow[],
  resolver?: PurchaseReceiptDetailLedgerProps['capabilities']['printParams'],
) {
  const seen = new Set<string>();
  return rows.flatMap((row) => {
    const params = buildPrintParams(row, resolver);
    if (!params) return [];
    const key = `${params.businessType}:${params.businessId}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [params];
  });
}

/**
 * @sunxu-layer business
 * @sunxu-domain procurement
 * @sunxu-reason Preserves purchase-receipt, return and reversal rows, dynamic fields, amount visibility, quality, export, row actions, print selection and summaries while requests, permissions, routes and lifecycle actions remain host supplied.
 * Embedded purchase receipt ledger composed on the shared headless document-ledger contract.
 */
export function usePurchaseReceiptDetailLedgerProTable(
  {
    capabilities: c,
    initialDateRange,
    onCreate,
    onEdit,
    onViewChange,
    workbenchRef: suppliedWorkbenchRef,
  }: PurchaseReceiptDetailLedgerProps,
): PurchaseReceiptDetailLedgerProTableConfig {
  const localWorkbenchRef = useRef<ListWorkbenchHandle<PurchaseReceiptDetailLedgerFilterValues> | null>(null);
  const workbenchRef = suppliedWorkbenchRef ?? localWorkbenchRef;
  const [selection, setSelection] = useState<{
    selectedRowKeys: Key[];
    rowsByKey: Record<string, PurchaseReceiptDetailLedgerRow>;
  }>({ selectedRowKeys: [], rowsByKey: {} });

  const reload = useCallback(
    () => workbenchRef?.current?.refresh(),
    [workbenchRef],
  );

  const statusOptions = useMemo(
    () =>
      Object.entries(c.statusEnum).map(([value, item]) => ({
        label: item.text,
        value,
        tone: resolveStatusTone(item.status),
      })),
    [c.statusEnum],
  );

  const selectionController = useMemo<SelectionController<PurchaseReceiptDetailLedgerRow>>(() => {
    const selectedRows = selection.selectedRowKeys.flatMap((key) => {
      const row = selection.rowsByKey[String(key)];
      return row ? [row] : [];
    });
    return {
      selectedRowKeys: selection.selectedRowKeys,
      selectedRows,
      selectedRowsCoverage:
        selectedRows.length === selection.selectedRowKeys.length
          ? 'all-selected'
          : 'keys-only',
      getRowState: (row) => {
        if (!buildPrintParams(row, c.printParams)) {
          return {
            selectable: false,
            reason: '该明细没有可打印的所属单据',
          };
        }
        return { selectable: c.canPrint };
      },
      onChange: (next) => {
        setSelection((current) => {
          const nextKeys = [...next.selectedRowKeys];
          const activeKeys = new Set(nextKeys.map(String));
          const rowsByKey = { ...current.rowsByKey };
          next.selectedRows?.forEach((row) => {
            rowsByKey[String(getLedgerRowKey(row))] = row;
          });
          Object.keys(rowsByKey).forEach((key) => {
            if (!activeKeys.has(key)) delete rowsByKey[key];
          });
          return { selectedRowKeys: nextKeys, rowsByKey };
        });
      },
      onInvalidated: (keys) => {
        const invalidated = new Set(keys.map(String));
        setSelection((current) => {
          const selectedRowKeys = current.selectedRowKeys.filter(
            (key) => !invalidated.has(String(key)),
          );
          const rowsByKey = { ...current.rowsByKey };
          invalidated.forEach((key) => delete rowsByKey[key]);
          return { selectedRowKeys, rowsByKey };
        });
      },
    };
  }, [c.canPrint, c.printParams, selection]);

  const schema = useMemo<
    ListSchema<
      PurchaseReceiptDetailLedgerRow,
      PurchaseReceiptDetailLedgerFilterValues,
      PurchaseReceiptDetailLedgerSummary,
      string,
      {},
      PurchaseReceiptDetailLedgerCapabilities
    >
  >(() => {
    const fields = ([
      {
        key: 'supplierId',
        title: '供应商',
        filter: {
          control: 'select' as const,
          optionSourceKey: 'supplier',
          surface: 'advanced' as const,
          groupKey: '关联对象',
          label: '供应商',
          placeholder: '搜索供应商',
        },
      },
      {
        key: 'materialId',
        title: '物料',
        filter: {
          control: 'select' as const,
          optionSourceKey: 'material',
          surface: 'advanced' as const,
          groupKey: '关联对象',
          label: '物料',
          placeholder: '搜索物料',
        },
      },
      {
        key: 'purchaseOrderId',
        title: '采购订单',
        filter: {
          control: 'select' as const,
          optionSourceKey: 'purchaseOrder',
          surface: 'advanced' as const,
          groupKey: '关联对象',
          label: '采购订单',
          placeholder: '搜索采购订单',
        },
      },
      {
        key: 'warehouseId',
        title: '仓库',
        filter: {
          control: 'select' as const,
          optionSourceKey: 'warehouse',
          surface: 'advanced' as const,
          groupKey: '关联对象',
          label: '仓库',
          placeholder: '搜索仓库',
        },
      },
      {
        key: 'statuses',
        title: '状态',
        filter: {
          control: 'multiSelect' as const,
          options: statusOptions,
          surface: 'advanced' as const,
          groupKey: '单据状态',
          label: '状态',
          controlProps: { allowClear: true, showSearch: true },
        },
      },
      {
        key: 'receiptDateRange',
        title: '入库日期',
        filter: {
          control: 'dateRange' as const,
          surface: 'advanced' as const,
          groupKey: '业务日期',
          label: '入库日期',
          controlProps: { presets: c.dateRangePresets },
        },
      },
      {
        key: 'materialName',
        title: '物料名称',
        dataIndex: ['material', 'name'] as const,
        table: { width: 180, ellipsis: true, sortable: 'remote', sortKey: 'materialName' },
      },
      {
        key: 'materialCode',
        title: '物料编码',
        dataIndex: ['material', 'code'] as const,
        table: { width: 150, sortable: 'remote', sortKey: 'materialCode', copyable: true },
      },
      {
        key: 'materialSpec',
        title: '规格',
        dataIndex: ['material', 'spec'] as const,
        table: { width: 150, ellipsis: true },
      },
      {
        key: 'status',
        title: '状态',
        dataIndex: 'status',
        table: { width: 110, rendererKey: 'receipt-status' },
      },
      {
        key: 'qualityGateStatus',
        title: '来料质检',
        dataIndex: 'qualityGateStatus',
        table: { width: 210, rendererKey: 'receipt-quality' },
      },
      {
        key: 'receiptQty',
        title: '收货数量',
        dataIndex: 'receiptQty',
        table: { width: 110, align: 'right', sortable: 'remote', sortKey: 'quantity' },
      },
      {
        key: 'receiptUnit',
        title: '收货单位',
        dataIndex: 'receiptUnit',
        table: { width: 95, align: 'center' },
      },
      {
        key: 'ledgerQty',
        title: '发生数量',
        dataIndex: 'ledgerQty',
        table: { width: 110, align: 'right', rendererKey: 'receipt-ledger-qty' },
      },
      {
        key: 'originalQty',
        title: '原入库数量',
        dataIndex: 'originalQty',
        table: { width: 110, align: 'right', sortable: 'remote', sortKey: 'quantity' },
      },
      {
        key: 'returnedQty',
        title: '已退货数量',
        dataIndex: 'returnedQty',
        table: { width: 115, align: 'right' },
      },
      {
        key: 'reversedQty',
        title: '冲正数量',
        dataIndex: 'reversedQty',
        table: { width: 110, align: 'right' },
      },
      {
        key: 'effectiveQty',
        title: '有效入库数量',
        dataIndex: 'effectiveQty',
        table: { width: 125, align: 'right' },
      },
      {
        key: 'rejectedQty',
        title: '拒收数量',
        dataIndex: 'rejectedQty',
        table: { width: 110, align: 'right' },
      },
      {
        key: 'receiptDate',
        title: '业务日期',
        dataIndex: 'receiptDate',
        table: {
          width: 120,
          sortable: 'remote',
          sortKey: 'receiptDate',
          rendererKey: 'receipt-date',
        },
      },
      {
        key: 'createdAt',
        title: '创建时间',
        dataIndex: 'createdAt',
        table: { width: 160, sortable: 'remote', sortKey: 'createdAt', rendererKey: 'receipt-created-at' },
      },
      {
        key: 'updatedAt',
        title: '更新时间',
        dataIndex: 'updatedAt',
        table: { width: 160, sortable: 'remote', sortKey: 'updatedAt', rendererKey: 'receipt-updated-at' },
      },
      {
        key: 'ledgerType',
        title: '类型',
        dataIndex: 'ledgerType',
        table: { width: 110, rendererKey: 'receipt-ledger-type' },
      },
      {
        key: 'receiptNo',
        title: '入库/退货单号',
        dataIndex: 'receiptNo',
        table: { width: 170, sortable: 'remote', sortKey: 'receiptNo', copyable: true, rendererKey: 'receipt-number' },
      },
      {
        key: 'sourceReceiptNo',
        title: '来源采购入库单',
        dataIndex: 'receiptNo',
        table: { width: 170, sortable: 'remote', sortKey: 'receiptNo', copyable: true, rendererKey: 'receipt-source-number' },
      },
      {
        key: 'supplierName',
        title: '供应商',
        dataIndex: 'supplierName',
        table: { width: 170, ellipsis: true, sortable: 'remote', sortKey: 'supplierName' },
      },
      {
        key: 'purchaseOrderNo',
        title: '采购订单',
        dataIndex: 'purchaseOrderNo',
        table: { width: 170, sortable: 'remote', sortKey: 'purchaseOrderNo', rendererKey: 'receipt-purchase-order' },
      },
      {
        key: 'warehouseName',
        title: '入库仓库',
        dataIndex: 'warehouseName',
        table: { width: 140, ellipsis: true, sortable: 'remote', sortKey: 'warehouseName' },
      },
      {
        key: 'ledgerAmount',
        title: '发生金额',
        dataIndex: 'ledgerAmount',
        table: { width: 130, align: 'right' as const, rendererKey: 'receipt-ledger-amount', visibleWhen: priceCapabilityVisible },
      },
      {
        key: 'unitPrice',
        title: '采购入库单位价格',
        dataIndex: 'unitPrice',
        table: { width: 120, align: 'right' as const, sortable: 'remote' as const, sortKey: 'unitPrice', rendererKey: 'receipt-unit-price', visibleWhen: priceCapabilityVisible },
      },
      {
        key: 'amount',
        title: '原入库金额',
        dataIndex: 'amount',
        table: { width: 130, align: 'right' as const, sortable: 'remote' as const, sortKey: 'amount', rendererKey: 'receipt-original-amount', visibleWhen: priceCapabilityVisible },
      },
      {
        key: 'effectiveAmount',
        title: '有效入库金额',
        dataIndex: 'effectiveAmount',
        table: { width: 140, align: 'right' as const, rendererKey: 'receipt-effective-amount', visibleWhen: priceCapabilityVisible },
      },
      {
        key: 'totalAmount',
        title: '价税合计',
        dataIndex: 'totalAmount',
        table: { width: 130, align: 'right' as const, sortable: 'remote' as const, sortKey: 'totalAmount', rendererKey: 'receipt-total-amount', visibleWhen: priceCapabilityVisible },
      },
      {
        key: 'taxAmount',
        title: '税额',
        dataIndex: 'taxAmount',
        table: { width: 120, align: 'right' as const, rendererKey: 'receipt-tax-amount', visibleWhen: priceCapabilityVisible },
      },
      {
        key: 'batchNo',
        title: '批号',
        dataIndex: 'batchNo',
        filter: {
          control: 'text' as const,
          surface: 'advanced' as const,
          groupKey: '物料信息',
          label: '批号',
          placeholder: '输入批号',
        },
        table: { width: 140, sortable: 'remote', sortKey: 'batchNo', copyable: true },
      },
      {
        key: 'supplierBatchNo',
        title: '供应商批号',
        dataIndex: 'supplierBatchNo',
        table: { width: 140, copyable: true },
      },
      {
        key: 'location',
        title: '仓位/位置',
        dataIndex: 'location',
        table: { width: 170, ellipsis: true, rendererKey: 'receipt-location' },
      },
      {
        key: 'grade',
        title: '等级',
        dataIndex: 'grade',
        table: { width: 90 },
      },
      {
        key: 'remarks',
        title: '行备注',
        dataIndex: 'remarks',
        table: { width: 180, ellipsis: true },
      },
    ] as unknown) as ListSchema<
      PurchaseReceiptDetailLedgerRow,
      PurchaseReceiptDetailLedgerFilterValues,
      PurchaseReceiptDetailLedgerSummary,
      string,
      {},
      PurchaseReceiptDetailLedgerCapabilities
    >['fields'];

    const dynamicFilterKeys = (c.dynamicFieldSets ?? []).flatMap((set) =>
      set.fields.filter((field) => field.filter).map((field) => field.key),
    );

    return {
      id: 'purchase-receipt-detail-ledger',
      schemaVersion: 1,
      layout: 'embedded',
      // 宿主路由页用 fill 容器（overflow:hidden）承载本台账：content 高度会把
      // 表格后的分页栏裁出可视区，必须走 fill 契约（表格体内部滚动，表头/分页恒可见）。
      height: 'fill',
      rowKey: getLedgerRowKey,
      fields,
      dynamicFieldSets: c.dynamicFieldSets,
      query: {
        mode: 'hybrid',
        ariaLabel: '采购入库流水筛选',
        fields: [
          'supplierId',
          'materialId',
          'purchaseOrderId',
          'warehouseId',
          'statuses',
          'batchNo',
          'receiptDateRange',
          ...dynamicFilterKeys,
        ],
        keyword: {
          ariaLabel: '搜索采购入库流水',
          placeholder: '输入采购入库单号、采购订单、供应商或物料搜索',
        },
        groups: [
          { key: '关联对象', label: '关联对象' },
          { key: '单据状态', label: '单据状态' },
          { key: '物料信息', label: '物料信息' },
          { key: '业务日期', label: '业务日期' },
        ],
        searchable: dynamicFilterKeys.length > 8,
        resetTo: 'initialValues',
        resetScope: 'allQuery',
        initialValues: {
          ...(initialDateRange ? { receiptDateRange: initialDateRange } : {}),
        },
      },
      table: {
        ariaLabel: '采购入库明细流水',
        density: 'compact',
        resizableColumns: true,
        columnSettings: true,
        sortMode: 'single',
        defaultSort: [
          { fieldKey: 'receiptDate', sortKey: 'receiptDate', direction: 'descend' },
        ],
        scroll: { x: 'max-content' },
        summary: { rendererKey: 'purchase-receipt-summary' },
      },
      pagination: {
        mode: 'offset',
        defaultPageSize: c.defaultPageSize ?? 20,
        pageSizeOptions: c.pageSizeOptions,
        showTotal: true,
      },
      selection: c.canPrint
        ? {
            type: 'checkbox',
            preserveAcrossPages: true,
            retention: 'clear-with-notice',
            batchActions: [
              {
                key: 'print',
                actionKey: 'print',
                label: '批量打印',
              },
            ],
          }
        : undefined,
      rowActions: { getActions: c.getRowActions, overflowLabel: '更多操作' },
      toolbar: {
        controls: ['refresh', 'density', 'columnSettings'],
        primary: { key: 'create', actionKey: 'create', label: '新建入库' },
        secondary: c.initialPurchaseOrderItemId
          ? [
              {
                key: 'clear-source-filter',
                actionKey: 'clear-source-filter',
                label: '清除明细来源筛选',
              },
            ]
          : [],
        export: {
          actionKey: 'export',
          label: '导出明细',
          scope: 'current-query',
          columns: 'visible',
        },
      },
      views: {
        enabled: true,
        mode: 'system-and-personal',
        snapshot: ['filters', 'keyword', 'sort', 'columns', 'density', 'pageSize'],
      },
      states: { loading: { deferHeaderUntilFirstResult: true } },
    };
  }, [c, initialDateRange, statusOptions]);

  const domainRenderers = useMemo<ListRendererRegistry<
    PurchaseReceiptDetailLedgerRow,
    PurchaseReceiptDetailLedgerFilterValues,
    PurchaseReceiptDetailLedgerSummary,
    string,
    PurchaseReceiptDetailLedgerCapabilities
  >>(() => {
    const formatAmount = (value?: unknown) =>
      value == null ? '-' : c.maskAmount(c.format.formatCurrency(value));
    const receiptStatus = (row: PurchaseReceiptDetailLedgerRow) => (
      <StatusDisplay
        value={isReturnRow(row) ? row.returnLedgerRow?.returnStatus : row.status}
        enumMap={isReturnRow(row) ? c.returnStatusEnum : c.statusEnum}
      />
    );

    return {
      cells: {
        'receipt-status': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) => receiptStatus(row),
        'receipt-quality': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) =>
          isReturnRow(row) || !c.canViewInspection ? '-' : c.renderQualityGate(row),
        'receipt-ledger-qty': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) =>
          row.ledgerQty == null ? '-' : <Typography.Text type={Number(row.ledgerQty) < 0 ? 'danger' : undefined}>{c.format.formatSignedNumber(row.ledgerQty)}</Typography.Text>,
        'receipt-date': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) => c.format.formatDate(row.ledgerDate ?? row.receiptDate),
        'receipt-created-at': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) => c.format.formatDateTime(row.createdAt),
        'receipt-updated-at': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) => c.format.formatDateTime(row.updatedAt),
        'receipt-ledger-type': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) =>
          <StatusDisplay value={row.ledgerType} enumMap={c.ledgerTypeEnum} />,
        'receipt-number': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) => {
          const targetId = isReturnRow(row) ? row.returnLedgerRow?.returnOrderId : row.receiptOrderId;
          const label = isReturnRow(row) ? row.returnLedgerRow?.returnNo : row.receiptNo;
          const canNavigate = isReturnRow(row) ? c.canViewReturn : c.canViewReceipt;
          const navigate = isReturnRow(row) ? c.navigateToReturn : c.navigateToReceipt;
          return canNavigate && targetId ? <Button type="link" size="small" onClick={() => navigate(targetId)}>{label}</Button> : label || '-';
        },
        'receipt-source-number': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) =>
          isReturnRow(row) && c.canViewReceipt && row.receiptOrderId
            ? <Button type="link" size="small" onClick={() => c.navigateToReceipt(row.receiptOrderId!)}>{row.receiptNo}</Button>
            : isReturnRow(row) ? row.receiptNo || '-' : '-',
        'receipt-purchase-order': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) => {
          const order = row.purchaseOrderItem?.order ?? row.receiptOrder?.purchaseOrder;
          return order?.id && c.canViewOrder
            ? <Button type="link" size="small" onClick={() => c.navigateToPurchaseOrder(order.id)}>{order.orderNo}</Button>
            : order?.orderNo || row.purchaseOrderNo || '-';
        },
        'receipt-ledger-amount': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) => {
          const value = row.ledgerAmount;
          return value == null ? '-' : <Typography.Text type={Number(value) < 0 ? 'danger' : undefined}>{formatAmount(value)}</Typography.Text>;
        },
        'receipt-unit-price': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) => isReturnRow(row) ? '-' : formatAmount(row.unitPrice),
        'receipt-original-amount': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) => isReturnRow(row) ? '-' : formatAmount(row.originalAmount ?? row.amount),
        'receipt-effective-amount': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) => isReturnRow(row) ? '-' : formatAmount(row.effectiveAmount),
        'receipt-total-amount': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) => isReturnRow(row) ? '-' : formatAmount(row.totalAmount),
        'receipt-tax-amount': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) => isReturnRow(row) ? '-' : formatAmount(row.taxAmount),
        'receipt-location': ({ row }: { value: unknown; row: PurchaseReceiptDetailLedgerRow; index: number }) =>
          row.storageLocationSnapshot ?? (typeof row.location === 'string' ? row.location : row.location?.pathName) ?? '-',
      },
      summaries: {
        'purchase-receipt-summary': ({ result, capabilities }: { rows: readonly PurchaseReceiptDetailLedgerRow[]; result?: PurchaseReceiptDetailLedgerSummary; capabilities?: Readonly<PurchaseReceiptDetailLedgerCapabilities> }) => {
          const summary = result;
          if (!summary) return null;
          return (
            <Space wrap size={[16, 6]}>
              <span>采购入库单笔数 {c.format.formatNumber(summary.receiptCount)}</span>
              <span>入库明细行 {c.format.formatNumber(summary.itemCount)}</span>
              <span>原入库量 {c.format.formatNumber(summary.originalQty ?? summary.totalQty)}</span>
              <span>已退货量 {c.format.formatNumber(summary.returnedQty)}</span>
              <span>冲正量 {c.format.formatNumber(summary.reversedQty)}</span>
              <span>有效入库量 {c.format.formatNumber(summary.effectiveQty)}</span>
              <span>已定价行 {c.format.formatNumber(summary.pricedItemCount)}</span>
              <span>未定价行 {c.format.formatNumber(summary.unpricedItemCount)}</span>
              {capabilities?.priceVisible ? <>
                <span>金额 {formatAmount(summary.amount)}</span>
                <span>折扣金额 {formatAmount(summary.discountAmount)}</span>
                <span>折后金额 {formatAmount(summary.discountedAmount)}</span>
                <span>税额 {formatAmount(summary.taxAmount)}</span>
                <span>总金额 {formatAmount(summary.totalAmount)}</span>
                <span>原入库折后金额 {formatAmount(summary.originalAmount)}</span>
                <span>有效入库折后金额 {formatAmount(summary.effectiveAmount)}</span>
              </> : null}
            </Space>
          );
        },
      },
    };
  }, [c]);

  const adapter = useMemo(
    () =>
      createDocumentDetailLedgerListAdapter<
        PurchaseReceiptDetailLedgerRow,
        PurchaseReceiptDetailLedgerFilterValues,
        PurchaseReceiptDetailLedgerSummary,
        PurchaseReceiptDetailLedgerQuery,
        PurchaseReceiptDetailLedgerCapabilities,
        import('./purchase-receipt-detail-ledger-types').PurchaseReceiptDetailLedgerResponse,
        string
      >({
        schema,
        buildQuery: (params) => buildReceiptQuery(params, c, initialDateRange),
        requestList: c.requestList,
        mapRows: (rows) => expandLedgerRows(rows),
        mapCapabilities: (response) => ({ priceVisible: response.priceVisible }),
        renderers: {
          ...c.renderers,
          cells: { ...c.renderers?.cells, ...domainRenderers.cells },
          summaries: { ...c.renderers?.summaries, ...domainRenderers.summaries },
        },
        viewController: c.viewController,
        selectionController: c.canPrint ? selectionController : undefined,
      }),
    [c, domainRenderers, initialDateRange, schema, selectionController],
  );

  const actionAvailability = useMemo(() => {
    const host = c.actionAvailability ?? {};
    const visible = (key: string, allowed: boolean) => ({
      ...host[key],
      visible: allowed && host[key]?.visible !== false,
    });
    return {
      ...host,
      create: visible('create', c.canCreate && Boolean(onCreate)),
      export: {
        ...visible('export', c.canExport),
        visibleWhen: (context: ListCapabilityContext<PurchaseReceiptDetailLedgerCapabilities>) =>
          context.capabilities !== undefined &&
          (host.export?.visibleWhen === undefined || host.export.visibleWhen(context) === true),
      },
      print: visible('print', c.canPrint),
      'clear-source-filter': visible(
        'clear-source-filter',
        Boolean(c.initialPurchaseOrderItemId),
      ),
    };
  }, [c.actionAvailability, c.canCreate, c.canExport, c.canPrint, c.initialPurchaseOrderItemId, onCreate]);

  const toolbarLeadingContent = (
    <Space wrap>
      {onViewChange ? <PurchaseReceiptViewSwitch value="detail" onChange={onViewChange} /> : null}
      {c.amountDisplayToggle}
      {c.initialPurchaseOrderItemId ? (
        <Typography.Text type="secondary">
          已按来源明细精确筛选，并兼容历史无明细关联的入库记录；历史重复物料行按订单、物料和品质等级归组展示。
        </Typography.Text>
      ) : null}
      {c.batchPrintActionNode}
    </Space>
  );

  const exportFileName = c.exportFileName ?? `采购入库单明细_${Date.now()}.xlsx`;

  const initialQuery = {
    values: initialDateRange ? { receiptDateRange: initialDateRange } : undefined,
    sort: [{ fieldKey: 'receiptDate', sortKey: 'receiptDate', direction: 'descend' as const }],
  };

  const onQueryChange: PurchaseReceiptDetailLedgerProTableConfig['onQueryChange'] = (
    query,
  ) => c.onKeywordSearch(query.applied.keyword ?? '');

  const onToolbarAction: PurchaseReceiptDetailLedgerProTableConfig['onToolbarAction'] =
    async (actionKey) => {
      if (actionKey === 'create') onCreate?.();
      if (actionKey === 'clear-source-filter') {
        c.onClearSourceItemFilter();
        await reload();
      }
    };

  const onRowAction: PurchaseReceiptDetailLedgerProTableConfig['onRowAction'] =
    async (actionKey, row, context) => {
      if (actionKey === 'edit' && !isReturnRow(row) && row.receiptOrderId && onEdit) {
        onEdit(row.receiptOrderId);
        return;
      }
      await c.onRowAction(actionKey, row, context, reload);
    };

  const onBatchAction: PurchaseReceiptDetailLedgerProTableConfig['onBatchAction'] =
    async (actionKey, context) => {
      if (actionKey !== 'print') return;
      if (context.selection.selectedRowsCoverage !== 'all-selected') {
        return {
          status: 'rejected',
          message: '所选明细尚未完整加载，请重新选择后打印。',
        };
      }
      const printParams = deduplicatePrintParams(
        context.selection.selectedRows ?? [],
        c.printParams,
      );
      if (printParams.length) c.openPrintBatch(printParams);
      return {
        status: 'completed',
        message: `已提交 ${printParams.length} 张单据打印`,
      };
    };

  const onExport: PurchaseReceiptDetailLedgerProTableConfig['onExport'] = async (
    context,
  ) => {
    if (context.scope !== 'current-query') {
      return {
        status: 'rejected',
        message: '采购入库明细导出按当前筛选结果执行。',
      };
    }
    const query = adapter.buildExportQuery(context.applied);
    const blob = await c.exportExcel(query, { columns: context.columns });
    if (!(blob instanceof Blob)) {
      throw new Error('采购入库单明细导出响应不是文件');
    }
    await c.downloadExport(blob, exportFileName);
    return { status: 'completed', message: '采购入库明细已导出' };
  };

  return {
    ref: workbenchRef,
    schema: adapter.schema,
    request: adapter.request,
    optionSources: c.optionSources,
    renderers: adapter.renderers!,
    viewController: c.viewController,
    selectionController: adapter.selectionController,
    initialQuery,
    toolbarLeadingContent,
    actionAvailability,
    onQueryChange,
    onToolbarAction,
    onRowAction,
    onBatchAction,
    onExport,
    buildExportQuery: adapter.buildExportQuery,
    print: {
      canPrint: c.canPrint,
      getPrintParams: (row) => buildPrintParams(row, c.printParams),
      openPrintBatch: c.openPrintBatch,
    },
    refresh: reload,
    lifecycleNode: c.renderLifecycle?.(reload),
  };
}
