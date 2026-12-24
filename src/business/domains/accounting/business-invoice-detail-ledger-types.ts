import type {
  BusinessInvoiceCategory,
  BusinessInvoiceStatus,
} from './business-invoice-types';

export type BusinessInvoiceSourceMode =
  | 'standard'
  | 'opening_unmatched'
  | 'pre_invoice';
export type BusinessInvoiceMatchStatus =
  | 'not_applicable'
  | 'unmatched'
  | 'partial_matched'
  | 'matched';

export interface BusinessInvoiceDetailRow {
  id: string;
  createdAt: string;
  updatedAt: string;
  invoiceId: string;
  lineNo: number;
  materialId?: string | null;
  itemName: string;
  itemCode?: string | null;
  itemSpec?: string | null;
  unit?: string | null;
  quantity: number;
  documentNo: string;
  invoiceNo?: string | null;
  invoiceDate: string;
  status: BusinessInvoiceStatus;
  availableActions?: readonly string[];
  category: BusinessInvoiceCategory;
  sourceMode: BusinessInvoiceSourceMode;
  matchStatus: BusinessInvoiceMatchStatus;
  partnerName: string;
  externalDocumentNo?: string | null;
  unitPrice?: number | null;
  amountWithoutTax?: number | null;
  taxRate?: number | null;
  taxAmount?: number | null;
  totalAmount?: number | null;
  customFieldSchemaVersion?: number | null;
  customValues?: Record<string, unknown>;
  customComputedValues?: Record<string, unknown>;
  customComputedErrors?: Record<string, unknown>;
}

export interface BusinessInvoiceDetailSummary {
  itemCount: number;
  invoiceCount: number;
  materialCount: number;
  quantity: number;
  amountWithoutTax?: number | null;
  taxAmount?: number | null;
  totalAmount?: number | null;
}

export interface BusinessInvoiceDetailListResponse {
  list: BusinessInvoiceDetailRow[];
  total: number;
  page: number;
  pageSize: number;
  summary: BusinessInvoiceDetailSummary;
  /** Server-side visibility for invoice prices. */
  priceVisible: boolean;
}

export interface BusinessInvoiceDetailQuery {
  page?: number;
  pageSize?: number;
  orderBy?: string;
  orderDir?: 'ASC' | 'DESC';
  keyword?: string;
  status?: BusinessInvoiceStatus;
  statuses?: BusinessInvoiceStatus[];
  category?: BusinessInvoiceCategory;
  sourceMode?: BusinessInvoiceSourceMode;
  matchStatus?: BusinessInvoiceMatchStatus;
  startDate?: string;
  endDate?: string;
  materialId?: string;
  itemCode?: string;
  /** Explicit invoice detail row IDs for selection-based export. */
  lineIds?: string[];
  supplierId?: string;
  customerId?: string;
  exportColumns?: Array<{ dataIndex: string; title?: string }>;
}
