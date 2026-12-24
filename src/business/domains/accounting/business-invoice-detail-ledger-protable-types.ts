import type { ReactNode } from 'react';
import type {
  DateRangeValue,
  BatchActionContext,
  ExportActionContext,
  ListActionAvailability,
  ListActionContext,
  ListActionResult,
  ListOptionSource,
  ListRendererRegistry,
  ListRequest,
  ListRequestParams,
  ListRequestResult,
  ListSchema,
  SelectionController,
  SavedViewController,
  SavedViewSnapshot,
} from '../../../components/listSchema.types';
import type { StatusMap } from '../../../components/StatusDisplay';
import type { DocumentLineCustomFieldSchema } from '../documents/document-line-custom-field-types';
import type {
  BusinessInvoiceDetailListResponse,
  BusinessInvoiceDetailQuery,
  BusinessInvoiceDetailRow,
  BusinessInvoiceDetailSummary,
  BusinessInvoiceMatchStatus,
  BusinessInvoiceSourceMode,
} from './business-invoice-detail-ledger-types';
import type {
  BusinessInvoiceCategory,
  BusinessInvoiceMode,
  BusinessInvoiceStatus,
} from './business-invoice-types';

/** Values displayed by the invoice detail ledger's standard ProTableSun filters. */
export type BusinessInvoiceDetailLedgerFilters = {
  supplierId?: string;
  customerId?: string;
  /** Multiple selections remain an array under the canonical `status` filter. */
  status?: BusinessInvoiceStatus | readonly BusinessInvoiceStatus[];
  category?: BusinessInvoiceCategory;
  sourceMode?: BusinessInvoiceSourceMode;
  matchStatus?: BusinessInvoiceMatchStatus;
  materialId?: string;
  itemCode?: string;
  dateRange?: DateRangeValue;
};

export const BUSINESS_INVOICE_DETAIL_LEDGER_SAVED_VIEW_SCHEMA_VERSION =
  'business-invoice-detail-ledger-v2' as const;

/** Persisted by the existing purchase/sales resource as a native ProTableSun v2 snapshot. */
export type BusinessInvoiceDetailLedgerSavedViewConfig = Omit<
  SavedViewSnapshot<BusinessInvoiceDetailLedgerFilters>,
  'schemaVersion' | 'dynamicFieldVersions' | 'scopes' | 'keyword' | 'density' | 'pageSize'
> & {
  schemaVersion: typeof BUSINESS_INVOICE_DETAIL_LEDGER_SAVED_VIEW_SCHEMA_VERSION;
};

/** `Config` lets a host name its native v2 resource payload without changing the codec instance. */
export type BusinessInvoiceDetailLedgerSavedViewCodec<
  Config extends BusinessInvoiceDetailLedgerSavedViewConfig = BusinessInvoiceDetailLedgerSavedViewConfig,
> = {
  mode: BusinessInvoiceMode;
  schemaVersion: typeof BUSINESS_INVOICE_DETAIL_LEDGER_SAVED_VIEW_SCHEMA_VERSION;
  serverSortFields: readonly string[];
  fromConfig: (
    config: unknown,
  ) => SavedViewSnapshot<BusinessInvoiceDetailLedgerFilters>;
  toConfig: (
    snapshot: SavedViewSnapshot<BusinessInvoiceDetailLedgerFilters>,
  ) => Config;
};

export type BusinessInvoiceDetailLedgerFieldKey =
  | Extract<
      keyof BusinessInvoiceDetailRow | keyof BusinessInvoiceDetailLedgerFilters,
      string
    >
  | `line-custom-${string}`;

export type BusinessInvoiceDetailLedgerActionKey =
  | 'invoice.create'
  | 'invoice.export'
  | 'invoice.open'
  | 'invoice.export-selected'
  | 'invoice.confirm'
  | 'invoice.cancel'
  | 'invoice.edit'
  | 'invoice.match';

export type BusinessInvoiceDetailLedgerCapabilities = {
  priceVisible: boolean;
};

export type BusinessInvoiceDetailLedgerSchema = ListSchema<
  BusinessInvoiceDetailRow,
  BusinessInvoiceDetailLedgerFilters,
  BusinessInvoiceDetailSummary,
  BusinessInvoiceDetailLedgerFieldKey,
  {},
  BusinessInvoiceDetailLedgerCapabilities,
  BusinessInvoiceDetailLedgerActionKey
>;

export type BusinessInvoiceDetailLedgerDateRangePreset = {
  label: string;
  value: DateRangeValue;
};

export type BusinessInvoiceDetailLedgerOptionSources = {
  partner: ListOptionSource<BusinessInvoiceDetailLedgerFilters>;
  material: ListOptionSource<BusinessInvoiceDetailLedgerFilters>;
};

export type BusinessInvoiceDetailLedgerFormatters = {
  formatNumber: (value: number | null | undefined) => string;
  formatCurrency: (value: number | null | undefined) => string;
  formatDate: (value: string | null | undefined) => string;
  formatDateTime: (value: string | null | undefined) => string;
  formatUnit: (unit?: string | null) => string;
};

/** Host supplied API and capability results; this module owns no requests or permissions. */
export type BusinessInvoiceDetailLedgerProTableOptions<
  Config extends BusinessInvoiceDetailLedgerSavedViewConfig = BusinessInvoiceDetailLedgerSavedViewConfig,
> =
  BusinessInvoiceDetailLedgerFormatters & {
    mode: BusinessInvoiceMode;
    canViewInvoice: boolean;
    canViewPrices: boolean;
    canExport: boolean;
    canCreate: boolean;
    canConfirm?: boolean;
    canCancel?: boolean;
    canEdit?: boolean;
    canMatch?: boolean;
    statusEnum: StatusMap;
    categoryEnum: StatusMap;
    matchStatusEnum: StatusMap;
    sourceModeEnum: StatusMap;
    dateRangePresets?: readonly BusinessInvoiceDetailLedgerDateRangePreset[];
    customFieldSchema?: DocumentLineCustomFieldSchema | null;
    optionSources: BusinessInvoiceDetailLedgerOptionSources;
    listApi: (
      query: BusinessInvoiceDetailQuery,
      context: { signal: AbortSignal },
    ) => Promise<BusinessInvoiceDetailListResponse>;
    exportApi: (query: BusinessInvoiceDetailQuery) => Promise<Blob>;
    downloadExport: (file: Blob, fileName: string) => void | Promise<void>;
    openInvoice: (invoiceId: string) => void;
    onDocumentAction?: (
      actionKey: 'confirm' | 'cancel' | 'edit' | 'match',
      row: BusinessInvoiceDetailRow,
    ) => void | Promise<void>;
    onBatchDocumentAction?: (
      actionKey: 'invoice.confirm' | 'invoice.cancel',
      invoiceIds: readonly string[],
    ) => void | Promise<void>;
    selectionController?: SelectionController<BusinessInvoiceDetailRow>;
    onCreate?: () => void;
    /** Host-owned mode switch or other list-level control, positioned by ProTableSun. */
    toolbarLeadingContent?: ReactNode;
    /** Host controller owns persistence and continues to target the existing per-mode resource. */
    viewController: SavedViewController<BusinessInvoiceDetailLedgerFilters>;
    /** The same codec used by the host controller for its selected purchase/sales resource. */
    savedViewCodec: BusinessInvoiceDetailLedgerSavedViewCodec<Config>;
  };

export type BusinessInvoiceDetailLedgerListRequest = ListRequest<
  BusinessInvoiceDetailRow,
  BusinessInvoiceDetailLedgerFilters,
  BusinessInvoiceDetailSummary,
  BusinessInvoiceDetailLedgerCapabilities
>;

export type BusinessInvoiceDetailLedgerRequestResult = ListRequestResult<
  BusinessInvoiceDetailRow,
  BusinessInvoiceDetailSummary,
  BusinessInvoiceDetailLedgerCapabilities
>;

export type BusinessInvoiceDetailLedgerRenderers = ListRendererRegistry<
  BusinessInvoiceDetailRow,
  BusinessInvoiceDetailLedgerFilters,
  BusinessInvoiceDetailSummary,
  BusinessInvoiceDetailLedgerFieldKey,
  BusinessInvoiceDetailLedgerCapabilities
>;

export type BusinessInvoiceDetailLedgerQueryParams = ListRequestParams<
  BusinessInvoiceDetailLedgerFilters
>;

export type BusinessInvoiceDetailLedgerExportHandler = (
  context: ExportActionContext<
    BusinessInvoiceDetailRow,
    BusinessInvoiceDetailLedgerFilters,
    BusinessInvoiceDetailLedgerCapabilities
  >,
) => void | ListActionResult | Promise<void | ListActionResult>;

export type BusinessInvoiceDetailLedgerToolbarHandler = (
  actionKey: BusinessInvoiceDetailLedgerActionKey,
  context: ListActionContext<
    BusinessInvoiceDetailRow,
    BusinessInvoiceDetailLedgerFilters,
    BusinessInvoiceDetailLedgerCapabilities
  >,
) => void | ListActionResult | Promise<void | ListActionResult>;

export type BusinessInvoiceDetailLedgerProTableConfig<
  Config extends BusinessInvoiceDetailLedgerSavedViewConfig = BusinessInvoiceDetailLedgerSavedViewConfig,
> = {
  schema: BusinessInvoiceDetailLedgerSchema;
  request: BusinessInvoiceDetailLedgerListRequest;
  renderers: BusinessInvoiceDetailLedgerRenderers;
  optionSources: Readonly<
    Record<string, ListOptionSource<BusinessInvoiceDetailLedgerFilters>>
  >;
  viewController: SavedViewController<BusinessInvoiceDetailLedgerFilters>;
  /** Same codec instance supplied to the host controller; returned for host reuse. */
  savedViewCodec: BusinessInvoiceDetailLedgerSavedViewCodec<Config>;
  toolbarLeadingContent?: ReactNode;
  actionAvailability: Readonly<Partial<Record<BusinessInvoiceDetailLedgerActionKey, ListActionAvailability<BusinessInvoiceDetailLedgerCapabilities>>>>;
  onToolbarAction: BusinessInvoiceDetailLedgerToolbarHandler;
  onExport: BusinessInvoiceDetailLedgerExportHandler;
  onRowAction: (
    actionKey: BusinessInvoiceDetailLedgerActionKey,
    row: BusinessInvoiceDetailRow,
  ) => void;
  onBatchAction: (
    actionKey: BusinessInvoiceDetailLedgerActionKey,
    context: BatchActionContext<
      BusinessInvoiceDetailRow,
      BusinessInvoiceDetailLedgerFilters,
      BusinessInvoiceDetailLedgerCapabilities
    >,
  ) => Promise<ListActionResult | void>;
  selectionController?: SelectionController<BusinessInvoiceDetailRow>;
};
