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
  statuses?: readonly BusinessInvoiceStatus[];
  category?: BusinessInvoiceCategory;
  matchStatus?: BusinessInvoiceMatchStatus;
  materialId?: string;
  itemCode?: string;
  dateRange?: DateRangeValue;
};

export type BusinessInvoiceDetailLedgerFieldKey =
  | Extract<
      keyof BusinessInvoiceDetailRow | keyof BusinessInvoiceDetailLedgerFilters,
      string
    >
  | `line-custom-${string}`;

export type BusinessInvoiceDetailLedgerSchema = ListSchema<
  BusinessInvoiceDetailRow,
  BusinessInvoiceDetailLedgerFilters,
  BusinessInvoiceDetailSummary,
  BusinessInvoiceDetailLedgerFieldKey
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
export type BusinessInvoiceDetailLedgerProTableOptions =
  BusinessInvoiceDetailLedgerFormatters & {
    mode: BusinessInvoiceMode;
    canViewInvoice: boolean;
    canViewPrices: boolean;
    /** Latest server response value; the host updates it through onPriceVisibilityChange. */
    serverPriceVisible?: boolean;
    canExport: boolean;
    canCreate: boolean;
    statusEnum: StatusMap;
    categoryEnum: StatusMap;
    matchStatusEnum: StatusMap;
    dateRangePresets?: readonly BusinessInvoiceDetailLedgerDateRangePreset[];
    customFieldSchema?: DocumentLineCustomFieldSchema | null;
    serverSortFields: readonly string[];
    optionSources: BusinessInvoiceDetailLedgerOptionSources;
    listApi: (
      query: BusinessInvoiceDetailQuery,
      context: { signal: AbortSignal },
    ) => Promise<BusinessInvoiceDetailListResponse>;
    exportApi: (query: BusinessInvoiceDetailQuery) => Promise<Blob>;
    downloadExport: (file: Blob, fileName: string) => void | Promise<void>;
    openInvoice: (invoiceId: string) => void;
    onPriceVisibilityChange?: (visible: boolean) => void;
    onCreate?: () => void;
    /** Host-owned mode switch or other list-level control, positioned by ProTableSun. */
    toolbarLeadingContent?: ReactNode;
    /** Host controller owns persistence and continues to target the existing per-mode resource. */
    viewController: SavedViewController<BusinessInvoiceDetailLedgerFilters>;
  };

export type BusinessInvoiceDetailLedgerListRequest = ListRequest<
  BusinessInvoiceDetailRow,
  BusinessInvoiceDetailLedgerFilters,
  BusinessInvoiceDetailSummary
>;

export type BusinessInvoiceDetailLedgerRequestResult = ListRequestResult<
  BusinessInvoiceDetailRow,
  BusinessInvoiceDetailSummary
>;

export type BusinessInvoiceDetailLedgerRenderers = ListRendererRegistry<
  BusinessInvoiceDetailRow,
  BusinessInvoiceDetailLedgerFilters,
  BusinessInvoiceDetailSummary,
  BusinessInvoiceDetailLedgerFieldKey
>;

export type BusinessInvoiceDetailLedgerQueryParams = ListRequestParams<
  BusinessInvoiceDetailLedgerFilters
>;

export type BusinessInvoiceDetailLedgerExportHandler = (
  context: ExportActionContext<
    BusinessInvoiceDetailRow,
    BusinessInvoiceDetailLedgerFilters
  >,
) => void | ListActionResult | Promise<void | ListActionResult>;

export type BusinessInvoiceDetailLedgerToolbarHandler = (
  actionKey: string,
  context: ListActionContext<
    BusinessInvoiceDetailRow,
    BusinessInvoiceDetailLedgerFilters
  >,
) => void | ListActionResult | Promise<void | ListActionResult>;

export type BusinessInvoiceDetailLedgerProTableConfig = {
  schema: BusinessInvoiceDetailLedgerSchema;
  request: BusinessInvoiceDetailLedgerListRequest;
  renderers: BusinessInvoiceDetailLedgerRenderers;
  optionSources: Readonly<
    Record<string, ListOptionSource<BusinessInvoiceDetailLedgerFilters>>
  >;
  viewController: SavedViewController<BusinessInvoiceDetailLedgerFilters>;
  toolbarLeadingContent?: ReactNode;
  actionAvailability: Readonly<Record<string, ListActionAvailability>>;
  onToolbarAction: BusinessInvoiceDetailLedgerToolbarHandler;
  onExport: BusinessInvoiceDetailLedgerExportHandler;
};
