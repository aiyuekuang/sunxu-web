import type { ProFormSelectProps } from '@ant-design/pro-components';
import type { FormInstance } from 'antd';
import type { ReactNode } from 'react';
import type { DocumentLineCustomFieldSchema } from '../documents/document-line-custom-field-types';
import type { BatchMaterialRecord } from './batch-material-add-types';

export type StockCountLineSelectRequest = NonNullable<
  ProFormSelectProps['request']
>;

export type StockCountLineConfigTarget =
  | 'material'
  | 'customer'
  | 'supplier'
  | 'warehouseLocations';

export interface StockCountLineFormRow {
  customValues?: Record<string, unknown>;
  version?: number;
  actualQty?: number;
  countedAt?: string;
  importJobId?: string;
  importDisplay?: {
    materialName?: string;
    materialCode?: string;
    materialSpec?: string;
    unit?: string;
    locationCode?: string;
    owner?: string;
  };
  id?: string;
  materialId?: string;
  /** Full picker record is only a form-display snapshot and is not submitted. */
  materialRecord?: BatchMaterialRecord;
  /** Compact display snapshot used when the full material record is unavailable. */
  materialOption?: { label: string; value: string; title?: string };
  ownerType?: string;
  ownerRefId?: string;
  ownerCode?: string;
  locationId?: string;
  storageLocation?: string;
  batchNo?: string;
  productionDate?: string;
  expiryDate?: string;
  remarks?: string;
}

export interface StockCountLineConfigEntryLabelProps {
  target: StockCountLineConfigTarget;
  children: ReactNode;
  show: boolean;
  onOpen: () => void;
}

export interface StockCountLineOwnerTypeOptions {
  options: NonNullable<ProFormSelectProps['options']>;
  customerValue: string;
  supplierValue: string;
}

export interface StockCountLineFormCapabilities<
  TLine extends StockCountLineFormRow = StockCountLineFormRow,
> {
  /** The host runs the active-material probe used to reveal configuration entry. */
  hasActiveMaterialOptions: () => Promise<boolean>;
  /** Host-owned owner types and values determine the conditional reference fields. */
  ownerTypes: StockCountLineOwnerTypeOptions;
  /** Builds the host's new blank line plus material display snapshots. */
  createRowFromMaterial: (material: BatchMaterialRecord) => TLine;
  requestCustomerOwnerOptions: StockCountLineSelectRequest;
  requestSupplierOwnerOptions: StockCountLineSelectRequest;
  requestStockLocationOptions: (params: {
    warehouseId: string;
    keyWords?: string;
  }) => Promise<NonNullable<ProFormSelectProps['options']>>;
  /** Host resolves the route and permission for each missing-master-data entry. */
  renderConfigEntryLabel: (
    props: StockCountLineConfigEntryLabelProps,
  ) => ReactNode;
  /** Keep the source row-empty semantics in the host. */
  isEmptyRow: (line: TLine) => boolean;
}

export interface StockCountLineFormListProps<
  TLine extends StockCountLineFormRow = StockCountLineFormRow,
> {
  form: FormInstance;
  warehouseId?: string;
  showLocationControl: boolean;
  lineCustomFieldSchema: DocumentLineCustomFieldSchema | null | undefined;
  titlePrefix: string;
  importArea?: ReactNode;
  minLineCount?: number;
  capabilities: StockCountLineFormCapabilities<TLine>;
}
