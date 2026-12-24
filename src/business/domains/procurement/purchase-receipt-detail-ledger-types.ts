import type { ReactNode, RefObject } from 'react';
import type {
  DateRangeValue,
  DynamicFieldSet,
  ListActionAvailability,
  ListActionContext,
  ListColumnSnapshot,
  ListInitialQuery,
  ListOptionSource,
  ListRequestParams,
  ListRendererRegistry,
  ListRowActionSchemaItem,
  ListWorkbenchHandle,
  ProTableSunProps,
  SavedViewController,
} from '../../../components/listSchema.types';
import type {
  DocumentDetailLedgerApiResponse,
  DocumentDetailLedgerRequestContext,
} from '../documents/document-detail-ledger-list';
import type { StatusMap } from '../../../components/StatusDisplay';
import type { DocumentViewMode } from '../documents/DocumentViewSwitch';
import type { PrintJobActionParams } from '../printing/print-job-action-types';

export interface PurchaseReceiptReturnRow {
  ledgerRowId: string;
  ledgerType: string;
  sourceReceiptItemId?: string;
  returnOrderId: string;
  returnNo: string;
  returnStatus?: string | null;
  returnDate?: string | null;
  returnQty: number;
  returnAmount?: number | null;
  ledgerQty: number;
  ledgerAmount?: number | null;
}

export interface PurchaseReceiptLedgerMaterial {
  id?: string;
  name?: string | null;
  code?: string | null;
  spec?: string | null;
  unit?: string | null;
  [key: string]: unknown;
}

export interface PurchaseReceiptLedgerPurchaseOrder {
  id: string;
  orderNo?: string | null;
  [key: string]: unknown;
}

export interface PurchaseReceiptDetailLedgerRow {
  id: string;
  ledgerRowId?: string;
  ledgerType?: string;
  receiptOrderId?: string;
  receiptNo?: string;
  returnLedgerRow?: PurchaseReceiptReturnRow;
  returnLedgerRows?: PurchaseReceiptReturnRow[];
  material?: PurchaseReceiptLedgerMaterial | null;
  purchaseOrderItem?: {
    id?: string;
    order?: PurchaseReceiptLedgerPurchaseOrder | null;
    [key: string]: unknown;
  } | null;
  receiptOrder?: {
    id?: string;
    purchaseOrder?: PurchaseReceiptLedgerPurchaseOrder | null;
    sourceOrderNos?: string[] | null;
    [key: string]: unknown;
  } | null;
  status?: string;
  receiptDate?: string;
  ledgerDate?: string;
  receiptQty?: number | string;
  quantity?: number | string;
  originalQty?: number | string;
  returnedQty?: number | string;
  reversedQty?: number | string;
  effectiveQty?: number | string;
  rejectedQty?: number | string;
  unitPrice?: number | null;
  ledgerAmount?: number | null;
  amount?: number | null;
  originalAmount?: number | null;
  effectiveAmount?: number | null;
  totalAmount?: number | null;
  taxAmount?: number | null;
  supplierName?: string;
  purchaseOrderNo?: string;
  warehouseName?: string;
  qualityGateStatus?: string;
  qualityGateReason?: string | null;
  qualityInspection?: { id: string; inspectionNo: string; status: string } | null;
  receiptUnit?: string | null;
  baseUnit?: string | null;
  batchNo?: string;
  supplierBatchNo?: string;
  location?: { pathName?: string | null; name?: string | null; [key: string]: unknown } | string | null;
  storageLocationSnapshot?: string;
  grade?: string;
  remarks?: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  [key: string]: unknown;
}

export type PurchaseReceiptDetailLedgerFilterValues = {
  supplierId?: string;
  materialId?: string;
  purchaseOrderId?: string;
  warehouseId?: string;
  statuses?: readonly string[];
  batchNo?: string;
  receiptDateRange?: DateRangeValue;
};

export interface PurchaseReceiptDetailLedgerQuery extends Record<string, unknown> {
  keyword?: string;
  status?: string;
  statuses?: readonly string[];
  supplierId?: string;
  purchaseOrderId?: string;
  purchaseOrderItemId?: string;
  materialId?: string;
  warehouseId?: string;
  batchNo?: string;
  startDate?: string;
  endDate?: string;
  orderBy?: string;
  orderDir?: 'ASC' | 'DESC';
  current?: number;
  pageSize?: number;
  cursor?: string;
}

export interface PurchaseReceiptDetailLedgerSummary extends Record<string, number | null | undefined> {
  receiptCount?: number;
  itemCount?: number;
  originalQty?: number;
  totalQty?: number;
  returnedQty?: number;
  reversedQty?: number;
  effectiveQty?: number;
  pricedItemCount?: number;
  unpricedItemCount?: number;
  amount?: number;
  discountAmount?: number;
  discountedAmount?: number;
  taxAmount?: number;
  totalAmount?: number;
  originalAmount?: number;
  effectiveAmount?: number;
}

export interface PurchaseReceiptDetailLedgerCapabilities {
  priceVisible: boolean;
}

export interface PurchaseReceiptDetailLedgerResponse
  extends DocumentDetailLedgerApiResponse<
    PurchaseReceiptDetailLedgerRow,
    PurchaseReceiptDetailLedgerSummary,
    PurchaseReceiptDetailLedgerCapabilities
  > {
  summary: PurchaseReceiptDetailLedgerSummary;
  priceVisible: boolean;
}

export type PurchaseReceiptDetailLedgerRequestContext = DocumentDetailLedgerRequestContext<
  PurchaseReceiptDetailLedgerRow,
  PurchaseReceiptDetailLedgerFilterValues,
  PurchaseReceiptDetailLedgerSummary,
  PurchaseReceiptDetailLedgerCapabilities
>;

export interface PurchaseReceiptDetailLedgerProps {
  capabilities: {
    requestList: (
      query: PurchaseReceiptDetailLedgerQuery,
      context: PurchaseReceiptDetailLedgerRequestContext,
    ) => Promise<PurchaseReceiptDetailLedgerResponse>;
    exportExcel: (
      query: PurchaseReceiptDetailLedgerQuery,
      context: { columns: readonly ListColumnSnapshot[] },
    ) => Promise<Blob>;
    downloadExport: (blob: Blob, fileName: string) => void | Promise<void>;
    optionSources: Readonly<Record<string, ListOptionSource<PurchaseReceiptDetailLedgerFilterValues>>>;
    statusEnum: StatusMap;
    returnStatusEnum: StatusMap;
    ledgerTypeEnum: StatusMap;
    qualityGateEnum?: StatusMap;
    dateRangePresets: readonly { label: string; value: DateRangeValue }[];
    unitLabelMap?: Readonly<Record<string, string>>;
    dynamicFieldSets?: readonly DynamicFieldSet<PurchaseReceiptDetailLedgerRow, PurchaseReceiptDetailLedgerFilterValues, PurchaseReceiptDetailLedgerCapabilities>[];
    renderers?: ListRendererRegistry<PurchaseReceiptDetailLedgerRow, PurchaseReceiptDetailLedgerFilterValues, PurchaseReceiptDetailLedgerSummary, string, PurchaseReceiptDetailLedgerCapabilities>;
    format: {
      formatNumber(value: unknown): string;
      formatCurrency(value: unknown): string;
      formatDate(value?: string | null): string;
      formatDateTime(value?: string | null): string;
      formatSignedNumber(value: unknown): string;
      formatUnit(value?: string | null): string;
    };
    maskAmount: (value: string | number) => string;
    canViewReceipt: boolean;
    canViewOrder: boolean;
    canViewReturn: boolean;
    canViewInspection: boolean;
    canExport: boolean;
    canCreate: boolean;
    canCreateLandedCost: boolean;
    exportPermission?: string;
    createPermission?: string;
    navigateToReceipt: (id: string) => void;
    navigateToPurchaseOrder: (id: string) => void;
    navigateToReturn: (id: string) => void;
    actionAvailability?: Readonly<Record<string, ListActionAvailability>>;
    getRowActions: (row: PurchaseReceiptDetailLedgerRow) => readonly ListRowActionSchemaItem[];
    onRowAction: (
      actionKey: string,
      row: PurchaseReceiptDetailLedgerRow,
      context: ListActionContext<PurchaseReceiptDetailLedgerRow, PurchaseReceiptDetailLedgerFilterValues, PurchaseReceiptDetailLedgerCapabilities>,
      reload: () => void,
    ) => void | Promise<void>;
    exportFileName?: string;
    defaultPageSize?: number;
    pageSizeOptions?: readonly number[];
    viewController: SavedViewController<PurchaseReceiptDetailLedgerFilterValues>;
    renderQualityGate: (row: PurchaseReceiptDetailLedgerRow) => ReactNode;
    canPrint: boolean;
    openPrintBatch: (requests: readonly PrintJobActionParams[]) => void;
    printParams?: (row: PurchaseReceiptDetailLedgerRow) => PrintJobActionParams | null;
    batchPrintActionNode?: ReactNode;
    amountDisplayToggle?: ReactNode;
    initialPurchaseOrderId?: string;
    initialPurchaseOrderItemId?: string;
    onKeywordSearch: (value: string) => void;
    onClearSourceItemFilter: () => void;
    renderLifecycle?: (reload: () => void) => ReactNode;
  };
  initialDateRange?: [string, string];
  onCreate?: () => void;
  onEdit?: (receiptId: string) => void;
  onViewChange?: (view: DocumentViewMode) => void;
  workbenchRef?: RefObject<ListWorkbenchHandle<PurchaseReceiptDetailLedgerFilterValues> | null>;
}

type PurchaseReceiptDetailLedgerSunTableProps = ProTableSunProps<
  PurchaseReceiptDetailLedgerRow,
  PurchaseReceiptDetailLedgerFilterValues,
  PurchaseReceiptDetailLedgerSummary,
  string,
  {},
  PurchaseReceiptDetailLedgerCapabilities
>;

/** Headless domain configuration consumed directly by ProTableSun or a host-owned renderer. */
export type PurchaseReceiptDetailLedgerProTableConfig = {
  ref: NonNullable<PurchaseReceiptDetailLedgerProps['workbenchRef']>;
  schema: PurchaseReceiptDetailLedgerSunTableProps['schema'];
  request: NonNullable<PurchaseReceiptDetailLedgerSunTableProps['request']>;
  optionSources: NonNullable<PurchaseReceiptDetailLedgerSunTableProps['optionSources']>;
  renderers: NonNullable<PurchaseReceiptDetailLedgerSunTableProps['renderers']>;
  viewController: NonNullable<PurchaseReceiptDetailLedgerSunTableProps['viewController']>;
  selectionController?: PurchaseReceiptDetailLedgerSunTableProps['selectionController'];
  initialQuery: ListInitialQuery<PurchaseReceiptDetailLedgerFilterValues>;
  toolbarLeadingContent: NonNullable<PurchaseReceiptDetailLedgerSunTableProps['toolbarLeadingContent']>;
  actionAvailability: NonNullable<PurchaseReceiptDetailLedgerSunTableProps['actionAvailability']>;
  onQueryChange: NonNullable<PurchaseReceiptDetailLedgerSunTableProps['onQueryChange']>;
  onToolbarAction: NonNullable<PurchaseReceiptDetailLedgerSunTableProps['onToolbarAction']>;
  onRowAction: NonNullable<PurchaseReceiptDetailLedgerSunTableProps['onRowAction']>;
  onBatchAction: NonNullable<PurchaseReceiptDetailLedgerSunTableProps['onBatchAction']>;
  onExport: NonNullable<PurchaseReceiptDetailLedgerSunTableProps['onExport']>;
  buildExportQuery: (
    applied: ListRequestParams<PurchaseReceiptDetailLedgerFilterValues>['applied'],
  ) => PurchaseReceiptDetailLedgerQuery;
  print: {
    canPrint: boolean;
    getPrintParams: (row: PurchaseReceiptDetailLedgerRow) => PrintJobActionParams | null;
    openPrintBatch: (requests: readonly PrintJobActionParams[]) => void;
  };
  refresh: () => Promise<void> | undefined;
  lifecycleNode?: ReactNode;
};
