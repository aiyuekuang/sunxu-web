import type { ReactNode } from 'react';

/** Hosts can augment this with their generated targetType union. */
export interface ImportWorkbenchBindings {
  readonly targetTypeHint?: never;
}
export type ImportTargetType = ImportWorkbenchBindings extends {
  targetType: infer T extends string;
}
  ? T
  : string;

export type ImportWorkbenchMode =
  | 'create'
  | 'update'
  | 'upsert'
  | 'opening'
  | 'fill';

export interface ImportWorkbenchContext {
  warehouseId?: string;
  locationId?: string;
  businessDate?: string;
  orderId?: string;
  snapshotVersion?: number;
  countedAt?: string;
  blind?: boolean;
}

export interface ImportWorkbenchScope {
  targetType: ImportTargetType;
  profileId?: string;
  mode?: ImportWorkbenchMode;
  context?: ImportWorkbenchContext;
  updateFields?: string[];
}

export type ImportWorkbenchTargetOption = {
  value: ImportTargetType;
  label: string;
  templateFileName?: string;
  description?: string;
  allowWarningsByDefault?: boolean;
  requiredPermission?: string;
};

export interface ImportWorkbenchField {
  key: string;
  label: string;
  writable?: boolean;
}

export interface ImportWorkbenchRow {
  id?: string;
  sourceRowNo: number;
  status?: string;
  errors?: string[];
  warnings?: string[];
  errorJson?: string[];
  warningJson?: string[];
  rawJson?: Record<string, unknown>;
  mappedJson?: Record<string, unknown>;
}

export interface ImportWorkbenchColumnMapping {
  source: string;
  target: string;
}

export interface ImportWorkbenchPreview {
  jobId?: string;
  redirectOrder?: { id: string; countNo: string };
  summary?: {
    totalRows?: number;
    validRows?: number;
    warningRows?: number;
    errorRows?: number;
  };
  rows?: ImportWorkbenchRow[];
  planVersion?: number;
  expiresAt?: string;
  headers?: string[];
  fields?: ImportWorkbenchField[];
  mappings?: ImportWorkbenchColumnMapping[];
  sheetNames?: string[];
  warningGroups?: { code: string; label: string; sourceRowNos: number[] }[];
  needsMapping?: boolean;
  needsCountedAt?: boolean;
  needsCountConfirmation?: boolean;
}

export interface ImportWorkbenchResult {
  importedRows?: number;
  errors?: string[];
  receipts?: { sourceRowNo: number; businessId: string; businessNo?: string }[];
}

export interface ImportWorkbenchAppliedRows {
  jobId: string;
  planVersion?: number;
  rows: ImportWorkbenchRow[];
  countedAt?: string;
}

export interface ImportWorkbenchRecent {
  id: string;
  fileName: string;
  updatedAt: string;
  processing?: boolean;
  totalRows?: number;
  result?: ImportWorkbenchResult;
  unsubmitted?: boolean;
}

export interface ImportWorkbenchCapabilities {
  requestRecent?: (
    params: Pick<ImportWorkbenchScope, 'targetType' | 'context'> & {
      jobId?: string;
    },
    signal?: AbortSignal,
  ) => Promise<ImportWorkbenchRecent | undefined>;
  acknowledgeResult?: (id: string, scope: ImportWorkbenchScope) => void;
  requestTemplate: (
    params: ImportWorkbenchScope & {
      templateKind?: 'update';
      updatePart?: number;
      scopeIds?: string[];
    },
  ) => Promise<unknown>;
  preview: (
    params: ImportWorkbenchScope & {
      scopeIds?: string[];
      base64: string;
      fileName: string;
      columnMappings?: ImportWorkbenchColumnMapping[];
      sheetName?: string;
    },
  ) => Promise<ImportWorkbenchPreview>;
  requestRows: (params: {
    jobId: string;
    page: number;
    pageSize: number;
  }) => Promise<{ list?: ImportWorkbenchRow[]; total?: number }>;
  execute: (
    params: {
      id: string;
      allowWarnings: boolean;
      confirmedWarningCodes?: string[];
      planVersion?: number;
      clientRequestId?: string;
    },
    scope?: ImportWorkbenchScope,
  ) => Promise<ImportWorkbenchResult>;
  requestFeedback?: (params: { id: string }) => Promise<unknown>;
  requestFields?: (params: {
    targetType: ImportTargetType;
  }) => Promise<ImportWorkbenchField[]>;
}

export interface ImportWorkbenchOptions {
  modes?: readonly ImportWorkbenchMode[];
  context?: ImportWorkbenchContext;
  contextFields?: ReactNode;
  updateFilter?: ImportWorkbenchBindings extends {
    updateFilter: infer T extends object;
  }
    ? T
    : object;
  updateTotal?: number;
  updatePartSize?: number;
  scopeIds?: string[];
  onComplete?: (result: ImportWorkbenchResult) => void;
  renderReceiptActions?: (result: ImportWorkbenchResult) => ReactNode;
}
