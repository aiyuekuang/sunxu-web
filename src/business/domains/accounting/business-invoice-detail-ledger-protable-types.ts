import type { ReactNode } from 'react';
import type {
  DateRangeValue,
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
  /** Single and multiple selections preserve the existing `status` / `statuses` resource fields. */
  status?: BusinessInvoiceStatus | readonly BusinessInvoiceStatus[];
  category?: BusinessInvoiceCategory;
  matchStatus?: BusinessInvoiceMatchStatus;
  materialId?: string;
  itemCode?: string;
  dateRange?: DateRangeValue;
};

export type BusinessInvoiceDetailLedgerSavedColumn = {
  show?: boolean;
  order?: number;
  fixed?: 'left' | 'right';
};

/** Existing purchase/sales detail-ledger resource payload, without its host-owned resource ID. */
export type BusinessInvoiceDetailLedgerSavedViewConfig = {
  filters: Record<string, string>;
  sort: { field: string; order: 'ascend' | 'descend' };
  columns: Record<string, BusinessInvoiceDetailLedgerSavedColumn>;
};

export type BusinessInvoiceDetailLedgerSavedViewCodec<StorageConfig extends object = Record<string, unknown>> = {
  mode: BusinessInvoiceMode;
  schemaVersion: string | number;
  serverSortFields: readonly string[];
  fromConfig: (
    config: unknown,
  ) => SavedViewSnapshot<BusinessInvoiceDetailLedgerFilters>;
  toConfig: (
    snapshot: SavedViewSnapshot<BusinessInvoiceDetailLedgerFilters>,
  ) => StorageConfig;
};

export type BusinessInvoiceDetailLedgerFieldKey =
  | Extract<
      keyof BusinessInvoiceDetailRow | keyof BusinessInvoiceDetailLedgerFilters,
      string
    >
  | `line-custom-${string}`;

export type BusinessInvoiceDetailLedgerActionKey =
  | 'invoice.create'
  | 'invoice.export';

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
export type BusinessInvoiceDetailLedgerProTableOptions<StorageConfig extends object = Record<string, unknown>> =
  BusinessInvoiceDetailLedgerFormatters & {
    mode: BusinessInvoiceMode;
    canViewInvoice: boolean;
    canViewPrices: boolean;
    canExport: boolean;
    canCreate: boolean;
    statusEnum: StatusMap;
    categoryEnum: StatusMap;
    matchStatusEnum: StatusMap;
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
    onCreate?: () => void;
    /** Host-owned mode switch or other list-level control, positioned by ProTableSun. */
    toolbarLeadingContent?: ReactNode;
    /** Host controller owns persistence and continues to target the existing per-mode resource. */
    viewController: SavedViewController<BusinessInvoiceDetailLedgerFilters>;
    /** The same codec used by the host controller for its selected purchase/sales resource. */
    savedViewCodec: BusinessInvoiceDetailLedgerSavedViewCodec<StorageConfig>;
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

export type BusinessInvoiceDetailLedgerProTableConfig<StorageConfig extends object = Record<string, unknown>> = {
  schema: BusinessInvoiceDetailLedgerSchema;
  request: BusinessInvoiceDetailLedgerListRequest;
  renderers: BusinessInvoiceDetailLedgerRenderers;
  optionSources: Readonly<
    Record<string, ListOptionSource<BusinessInvoiceDetailLedgerFilters>>
  >;
  viewController: SavedViewController<BusinessInvoiceDetailLedgerFilters>;
  /** Same codec instance supplied to the host controller; returned for host reuse. */
  savedViewCodec: BusinessInvoiceDetailLedgerSavedViewCodec<StorageConfig>;
  toolbarLeadingContent?: ReactNode;
  actionAvailability: Readonly<Partial<Record<BusinessInvoiceDetailLedgerActionKey, ListActionAvailability<BusinessInvoiceDetailLedgerCapabilities>>>>;
  onToolbarAction: BusinessInvoiceDetailLedgerToolbarHandler;
  onExport: BusinessInvoiceDetailLedgerExportHandler;
};
