import type { FormRule } from 'antd';
import type { Key as ReactKey, ReactNode, Ref } from 'react';

export type FilterControlKind =
  | 'text'
  | 'number'
  | 'select'
  | 'multiSelect'
  | 'treeSelect'
  | 'date'
  | 'dateRange'
  | 'dateTime'
  | 'boolean'
  | 'custom';

export type CellDisplayKind =
  | 'text'
  | 'number'
  | 'date'
  | 'dateTime'
  | 'quantity'
  | 'currency'
  | 'status'
  | 'tag'
  | 'custom';

export type FieldKey<Values> = Extract<keyof Values, string>;
export type DynamicFieldKey = `dynamic:${string}:${string}`;
export type FieldFilterValue<Values, Key extends string> = Key extends keyof Values
  ? Values[Key]
  : unknown;
export type ListQueryScalar = string | number | boolean;
export type DateOnlyValue = string;
export type DateTimeValue = string;
export type DateRangeValue = readonly [
  start: DateOnlyValue,
  end: DateOnlyValue,
];
export type MultiSelectValue<
  Value extends ListQueryScalar = ListQueryScalar,
> = readonly Value[];
export type BuiltInFilterValue =
  | ListQueryScalar
  | MultiSelectValue
  | DateRangeValue
  | undefined;
export type DynamicFilterValues = {
  customFilters?: Readonly<Record<string, BuiltInFilterValue>>;
};

export type RowDataPath<Row> = Extract<keyof Row, string> | readonly (string | number)[];

export type CellDisplayFormat<Row> = {
  precision?: number | 'auto';
  unit?: string | { field: RowDataPath<Row> };
  currencyCode?: string | { field: RowDataPath<Row> };
  dateFormat?: string;
  timeZone?: 'local' | string;
  emptyText?: string;
};

export type ListOption<Value extends ListQueryScalar = ListQueryScalar> = {
  label: string;
  value: Value;
  count?: number;
  disabled?: boolean;
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'processing';
  children?: readonly ListOption<Value>[];
};

export type FieldGroup = { key: string; label: string };

export type SafeFilterControlProps = {
  allowClear?: boolean;
  showSearch?: boolean;
  optionFilterProp?: 'label' | 'value';
  filterOption?: boolean;
  min?: number;
  precision?: number;
  presets?: readonly { label: string; value: DateRangeValue }[];
};

export type FilterFormItemSchema = {
  tooltip?: string;
  extra?: string;
  colon?: boolean;
  validateTrigger?: string | readonly string[];
};

export type ListFieldUnion<
  Row,
  Values extends object,
  Keys extends string,
> = { [Key in Keys]: ListFieldSchema<Row, Values, Key> }[Keys];

export type ListFieldTableSchema<Row> = {
  visible?: boolean;
  exportable?: boolean;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  fixed?: 'start' | 'end';
  align?: 'left' | 'center' | 'right';
  ellipsis?: boolean;
  wrap?: boolean;
  copyable?: boolean;
  settingsVisible?: boolean;
  resizable?: boolean;
  sortable?: false | 'local' | 'remote';
  /** Priority for multi-column sorting. Larger values take precedence. */
  sortPriority?: number;
  sortKey?: string;
  valueMap?: readonly ListOption[] | ((row: Row) => readonly ListOption[]);
  rendererKey?: string;
};

export type ListFieldFilterSchema<
  Values extends object,
  Key extends string,
> = {
  label?: string;
  surface?: 'quick' | 'advanced' | 'both';
  frequency?: 'high' | 'medium' | 'low';
  groupKey?: string;
  dependencies?: readonly (FieldKey<Values> | DynamicFieldKey)[];
  valuePath?: readonly (string | number)[];
  clearOnDependencyChange?: boolean;
  visibleWhen?: (values: Readonly<Values>) => boolean;
  disabledWhen?: (values: Readonly<Values>) => boolean;
  placeholder?: string;
  controlProps?: SafeFilterControlProps;
  formItem?: FilterFormItemSchema;
  valueCodec?: {
    toControlValue?: (
      value: FieldFilterValue<Values, Key>,
      values: Readonly<Values>,
    ) => unknown;
    fromControlValue?: (
      value: unknown,
      values: Readonly<Values>,
    ) => FieldFilterValue<Values, Key>;
  };
  rules?: readonly FormRule[];
} & (
  | {
      control: 'custom';
      rendererKey: string;
      options?: never;
      optionSourceKey?: never;
    }
  | ({
      control?: Exclude<FilterControlKind, 'custom'>;
      rendererKey?: never;
    } & (
      | { options?: readonly ListOption[]; optionSourceKey?: never }
      | { options?: never; optionSourceKey?: string }
    ))
  );

type ListFieldBase<Row, Values extends object, Key extends string> = {
  key: Key;
  title: string;
  getSortValue?: (row: Row) => string | number | boolean | null | undefined;
  display?: CellDisplayKind;
  displayFormat?: CellDisplayFormat<Row>;
  filter?: ListFieldFilterSchema<Values, Key>;
};

type ListFieldValueGetter<Row, Key extends string> = (
  row: Row,
  context: { fieldKey: Key; rowIndex: number },
) => unknown;

type ListFieldValueSource<Row, Key extends string> =
  | {
      table: ListFieldTableSchema<Row>;
      dataIndex: RowDataPath<Row>;
      getValue?: never;
    }
  | {
      table: ListFieldTableSchema<Row>;
      dataIndex?: never;
      getValue: ListFieldValueGetter<Row, Key>;
    }
  | {
      table?: undefined;
      dataIndex: RowDataPath<Row>;
      getValue?: never;
    }
  | {
      table?: undefined;
      dataIndex?: never;
      getValue: ListFieldValueGetter<Row, Key>;
    }
  | {
      table?: undefined;
      dataIndex?: never;
      getValue?: never;
    };

export type ListFieldSchema<
  Row,
  Values extends object,
  Key extends string = string,
> = ListFieldBase<Row, Values, Key> & ListFieldValueSource<Row, Key>;

export type ListSchema<
  Row,
  FilterValues extends object,
  Summary = unknown,
  Key extends string = Extract<keyof Row | keyof FilterValues, string>,
> = {
  id: string;
  schemaVersion: string | number;
  layout?: 'page' | 'embedded';
  height?: 'content' | 'fill';
  rowKey: keyof Row | ((row: Row) => ReactKey);
  fields: readonly ListFieldUnion<Row, FilterValues, Key>[];
  dynamicFieldSets?: readonly DynamicFieldSet<Row, FilterValues>[];
  query?: FilterFormSchema<
    FilterValues,
    Extract<Key, FieldKey<FilterValues>>
  >;
  scopes?: ListScopesSchema;
  table: TableSchema<Row, Summary>;
  pagination?: PaginationSchema;
  selection?: SelectionSchema;
  rowActions?: RowActionsSchema<Row>;
  toolbar?: ToolbarSchema;
  views?: SavedViewsSchema;
  states?: ListStateSchema;
};

export type DynamicFieldSet<Row, FilterValues extends object> = {
  key: string;
  schemaVersion: string | number;
  fields: readonly ListFieldSchema<Row, FilterValues, DynamicFieldKey>[];
};

export type FacetNode<Value = string> = {
  key: string;
  label: string;
  value: Value;
  count?: number;
  disabled?: boolean;
  children?: readonly FacetNode<Value>[];
};

export type FacetSchema<Value = string> = {
  key: string;
  label: string;
  ariaLabel: string;
  placement?: 'sidebar' | 'drawer';
  searchable?: boolean;
  defaultExpandedKeys?: readonly string[];
  items: readonly FacetNode<Value>[];
} & (
  | { selection?: 'single'; defaultValue?: Value }
  | { selection: 'multiple'; defaultValue?: readonly Value[] }
);

export type ListScopeSchema<Value extends ListQueryScalar = ListQueryScalar> = {
  key: string;
  ariaLabel: string;
  items: readonly ListOption<Value>[];
  defaultValue?: Value;
  persistence?: 'view' | 'transient';
};

export type ListScopesSchema = {
  primaryTabs?: ListScopeSchema;
  statusFilters?: ListScopeSchema;
  facet?: FacetSchema & { persistence?: 'view' | 'transient' };
};

export type FilterFormSchema<
  FilterValues extends object,
  Key extends FieldKey<FilterValues> = FieldKey<FilterValues>,
> = {
  mode: 'inline' | 'advanced' | 'hybrid';
  ariaLabel: string;
  fields: readonly (Key | DynamicFieldKey)[];
  groups?: readonly FieldGroup[];
  keyword?: {
    initialValue?: string;
    placeholder?: string;
    ariaLabel: string;
    mode?: 'expanded' | 'collapsible';
  };
  /** Search and group-jump controls appear automatically from 21 query fields unless disabled. */
  searchable?: boolean | {
    enabled?: boolean;
    threshold?: number;
    placeholder?: string;
    ariaLabel?: string;
  };
  columns?: { default: number; breakpoints?: Readonly<Record<string, number>> };
  applyMode?: 'submit' | 'change';
  resetTo?: 'empty' | 'initialValues';
  resetScope?: 'allQuery' | 'formOnly';
  initialValues?: Partial<FilterValues>;
};

export type ListSort = {
  fieldKey: string;
  /** Optional server field mapping; fieldKey remains the stable schema identity. */
  sortKey?: string;
  direction: 'ascend' | 'descend';
  priority?: number;
};

export type ListPaginationParams =
  | { mode: 'none' }
  | { mode: 'offset'; current: number; pageSize: number }
  | {
      mode: 'cursor';
      cursor?: string;
      direction?: 'next' | 'previous';
      pageSize: number;
    };

export type ListRequestParams<FilterValues extends object> = {
  applied: {
    values: Readonly<FilterValues>;
    keyword?: string;
    fixedContext: Readonly<Record<string, unknown>>;
    scopes: Readonly<Record<string, unknown>>;
    sort: readonly ListSort[];
  };
  pagination: ListPaginationParams;
};

export type ListRequestResult<Row, Summary = unknown> = {
  data: readonly Row[];
  success?: boolean;
  total?: number;
  nextCursor?: string;
  previousCursor?: string;
  summary?: Summary;
};

export type ListRequest<
  Row,
  FilterValues extends object,
  Summary = unknown,
> = (
  params: ListRequestParams<FilterValues>,
  context: {
    signal: AbortSignal;
    reason:
      | 'initial'
      | 'filter'
    | 'keyword'
      | 'scope'
      | 'view'
      | 'sort'
      | 'pagination'
      | 'refresh';
  },
) => Promise<ListRequestResult<Row, Summary>>;

export type QueryStateController<FilterValues extends object> = {
  value: ListRequestParams<FilterValues>;
  onChange: (next: ListRequestParams<FilterValues>) => void;
};

export type ListDataMode<
  Row,
  FilterValues extends object,
  Summary = unknown,
> =
  | {
      request: ListRequest<Row, FilterValues, Summary>;
      fixedContext?: Readonly<Record<string, unknown>>;
      dataSource?: never;
      queryController?: never;
    }
  | {
      request?: never;
      dataSource: readonly Row[];
      loading?: boolean;
      error?: unknown;
      onRetry?: () => void;
      total?: number;
      summary?: Summary;
      queryController?: QueryStateController<FilterValues>;
    };

export type ListInitialQuery<FilterValues extends object> = {
  values?: Partial<FilterValues>;
  keyword?: string;
  scopes?: Readonly<Record<string, unknown>>;
  sort?: readonly ListSort[];
};

export type ListColumnSnapshot = {
  fieldKey: string;
  title: string;
  dataIndex?: string | readonly (string | number)[];
  visible: boolean;
  order: number;
  width?: number;
  fixed?: 'start' | 'end';
  exportable: boolean;
};

export type ListActionContext<
  Row,
  FilterValues extends object,
> = {
  applied: ListRequestParams<FilterValues>['applied'];
  pagination: ListPaginationParams;
  selection?: SelectionState<Row>;
  columns: readonly ListColumnSnapshot[];
};

export type ExportActionContext<
  Row,
  FilterValues extends object,
> =
  | {
      scope: 'current-query';
      applied: ListRequestParams<FilterValues>['applied'];
      columns: readonly ListColumnSnapshot[];
    }
  | {
      scope: 'selected-rows';
      applied: ListRequestParams<FilterValues>['applied'];
      columns: readonly ListColumnSnapshot[];
      selection: SelectionState<Row>;
    };

export type SelectionState<Row> = {
  selectedRowKeys: readonly ReactKey[];
  selectedRows?: readonly Row[];
  selectedRowsCoverage: 'all-selected' | 'current-page-only' | 'keys-only';
};

export type SelectionController<Row> = {
  selectedRowKeys: readonly ReactKey[];
  selectedRows?: readonly Row[];
  selectedRowsCoverage?: SelectionState<Row>['selectedRowsCoverage'];
  getRowState?: (row: Row) => { selectable: boolean; reason?: string };
  onChange: (
    next: SelectionState<Row>,
    reason: 'row' | 'page' | 'all-visible' | 'clear',
  ) => void;
  onInvalidated?: (
    keys: readonly ReactKey[],
    reason: 'deleted' | 'missing' | 'scope-changed' | 'permission-changed',
  ) => void;
};

export type ListActionItemResult = {
  rowKey: ReactKey;
  outcome: 'succeeded' | 'failed' | 'skipped';
  message?: string;
  retryable?: boolean;
};

export type ListActionResult =
  | { status: 'completed'; message?: string }
  | { status: 'partial'; message?: string; items: readonly ListActionItemResult[] }
  | { status: 'processing'; message?: string; taskId: string }
  | { status: 'rejected'; message?: string };

export type BatchActionContext<
  Row,
  FilterValues extends object,
> = ListActionContext<Row, FilterValues> & {
  selection: SelectionState<Row>;
  attempt: 'initial' | 'retry-failures';
  preparation?: BatchActionPreparation;
};

export type BatchActionPrepareContext<
  Row,
  FilterValues extends object,
> = Omit<BatchActionContext<Row, FilterValues>, 'preparation'>;

export type BatchActionPreparation = {
  title: string;
  description?: string;
  affectedCount: number;
  items?: readonly {
    rowKey: ReactKey;
    label: string;
    status: 'ready' | 'blocked' | 'skipped';
    reason?: string;
    details?: readonly { label: string; value: string }[];
  }[];
  opaqueToken?: unknown;
};

export type ListSchemaDiagnostic = {
  severity: 'error' | 'warning';
  code: string;
  path: string;
  message: string;
};

export type ListOptionSource<FilterValues extends object> = (context: {
  fieldKey: string;
  search?: string;
  cursor?: string;
  values: Readonly<FilterValues>;
  signal: AbortSignal;
}) => Promise<{ items: readonly ListOption[]; nextCursor?: string }>;

export type ListPreferenceState = {
  columns?: readonly {
    fieldKey: string;
    visible?: boolean;
    order?: number;
    width?: number;
    fixed?: 'start' | 'end';
  }[];
  pageSize?: number;
  density?: 'compact' | 'middle' | 'comfortable';
};

export type ListPreferenceController = {
  value: ListPreferenceState;
  onChange: (next: Partial<ListPreferenceState>) => void | Promise<void>;
  onReset?: () => void | Promise<void>;
};

export type ListWorkbenchHandle<Values extends object> = {
  refresh(): Promise<void>;
  submitQuery(values?: Partial<Values>): Promise<void>;
  resetQuery(scope?: 'allQuery' | 'formOnly'): Promise<void>;
  getAppliedQuery(): ListRequestParams<Values>;
  clearSelection(): void;
  focusFilter(fieldKey: string): void;
};

export type CrudListWorkbenchProps<
  Row,
  FilterValues extends object,
  Summary = unknown,
> = {
  schema: ListSchema<Row, FilterValues, Summary>;
  /** Semantic container element; defaults to section. */
  as?: 'main' | 'section';
  className?: string;
  ref?: Ref<ListWorkbenchHandle<FilterValues>>;
  initialQuery?: ListInitialQuery<FilterValues>;
  optionSources?: Readonly<Record<string, ListOptionSource<FilterValues>>>;
  renderers?: ListRendererRegistry<Row, FilterValues, Summary>;
  viewController?: SavedViewController<FilterValues>;
  selectionController?: SelectionController<Row>;
  preferences?: ListPreferenceController;
  actionAvailability?: Readonly<Record<string, ListActionAvailability>>;
  onAction?: (
    actionKey: string,
    context: ListActionContext<Row, FilterValues>,
  ) => void | ListActionResult | Promise<void | ListActionResult>;
  onRowAction?: (
    actionKey: string,
    row: Row,
    context: ListActionContext<Row, FilterValues>,
  ) => void | ListActionResult | Promise<void | ListActionResult>;
  onToolbarAction?: (
    actionKey: string,
    context: ListActionContext<Row, FilterValues>,
  ) => void | ListActionResult | Promise<void | ListActionResult>;
  onBatchAction?: (
    actionKey: string,
    context: BatchActionContext<Row, FilterValues>,
  ) => void | ListActionResult | Promise<void | ListActionResult>;
  onPrepareBatchAction?: (
    actionKey: string,
    context: BatchActionPrepareContext<Row, FilterValues>,
  ) => Promise<BatchActionPreparation>;
  onExport?: (
    context: ExportActionContext<Row, FilterValues>,
  ) => void | ListActionResult | Promise<void | ListActionResult>;
  onQueryChange?: (
    query: ListRequestParams<FilterValues>,
    source:
      | 'initial'
      | 'filter'
      | 'keyword'
      | 'scope'
      | 'view'
      | 'sort'
      | 'pagination'
      | 'reset'
      | 'refresh',
  ) => void;
  onRequestError?: (
    error: unknown,
    query: ListRequestParams<FilterValues>,
  ) => void;
  onSchemaDiagnostic?: (issues: readonly ListSchemaDiagnostic[]) => void;
} & ListDataMode<Row, FilterValues, Summary>;

export type TableSchema<Row, Summary = unknown> = {
  ariaLabel?: string;
  density?: 'compact' | 'middle' | 'comfortable';
  rowIndex?: boolean;
  resizableColumns?: boolean;
  columnSettings?: boolean;
  columnState?: {
    orderable?: boolean;
    lockedKeys?: readonly string[];
  };
  columnGroups?: readonly {
    key: string;
    title: string;
    fieldKeys: readonly string[];
  }[];
  defaultSort?: readonly ListSort[];
  sortDirections?: readonly ('ascend' | 'descend')[];
  childrenColumnName?: string;
  stickyHeader?: boolean;
  virtual?: boolean;
  bordered?: boolean;
  showHeader?: boolean;
  tableLayout?: 'auto' | 'fixed';
  scroll?: { x?: number | string; y?: number | string };
  rowTone?: (row: Row, index: number) => 'default' | 'muted' | 'warning' | 'danger';
  rowClickActionKey?: string;
  expandable?: {
    childrenField?: keyof Row;
    rowExpandable?: (row: Row) => boolean;
    rendererKey?: string;
  };
  summary?: SummarySchema<Row, Summary>;
};

export type ListStateSchema = {
  loading?: { label?: string; delayMs?: number };
  requestError?: { title?: string; retryLabel?: string; retryActionKey?: string };
  staleResult?: { label: string; refreshActionKey?: string };
  empty?: Partial<Record<EmptyStateSchema['kind'], EmptyStateSchema>>;
};

export type SummaryField<Values> = {
  key: string;
  label: string;
  valueKey: RowDataPath<Values>;
  format?: 'number' | 'currency' | 'quantity' | 'text';
  formatOptions?: Pick<
    CellDisplayFormat<Values>,
    'precision' | 'unit' | 'currencyCode' | 'emptyText'
  >;
};

export type SummarySchema<Row, Summary> = {
  currentPage?: {
    label?: string;
    fields: readonly (SummaryField<Row> & {
      aggregate: 'sum' | 'count' | 'min' | 'max';
    })[];
  };
  result?: {
    label?: string;
    fields: readonly SummaryField<Summary>[];
  };
  rendererKey?: string;
};

export type PaginationSchema = {
  /** `none` returns all rows in one request and omits pagination controls. Defaults to `offset`. */
  mode?: 'none' | 'offset' | 'cursor';
  defaultPageSize?: number;
  pageSizeOptions?: readonly number[];
  position?: 'top' | 'bottom' | 'both';
  showSizeChanger?: boolean;
  showQuickJumper?: boolean;
  showTotal?: boolean;
  hideOnSinglePage?: boolean;
  totalLabel?: string;
};

export type ListActionAvailability = {
  visible: boolean;
  disabled?: boolean;
  disabledReason?: string;
};

export type SelectionSchema = {
  type?: 'checkbox' | 'radio';
  preserveAcrossPages?: boolean;
  retention?: 'preserve-valid' | 'clear-with-notice';
  columnWidth?: number;
  batchActions?: readonly BatchActionSchema[];
};

export type BatchActionSchema = {
  key: string;
  actionKey: string;
  label: string;
  iconKey?: string;
  danger?: boolean;
  preparation?: 'none' | 'required';
  retryFailures?: boolean;
};

export type ExportSchema = {
  actionKey: string;
  label?: string;
  iconKey?: string;
  scope: 'current-query' | 'selected-rows';
  columns?: 'visible' | 'all-exportable';
};

export type ToolbarActionSchema = {
  key: string;
  actionKey: string;
  label: string;
  iconKey?: string;
  danger?: boolean;
};

export type ToolbarSchema = {
  controls?: readonly (
    | 'refresh'
    | 'density'
    | 'columnSettings'
    | 'fullscreen'
  )[];
  primary?: ToolbarActionSchema;
  secondary?: readonly ToolbarActionSchema[];
  overflow?: readonly ToolbarActionSchema[];
  export?: ExportSchema;
};

export type SavedViewsSchema = {
  enabled: boolean;
  mode?: 'personal-only' | 'system-and-personal';
  snapshot: readonly (
    | 'scope'
    | 'filters'
    | 'keyword'
    | 'sort'
    | 'columns'
    | 'density'
    | 'pageSize'
  )[];
  maxVisible?: number;
  overflow?: 'menu' | 'select';
};

export type SavedViewSnapshot<FilterValues extends object> = {
  schemaVersion: string | number;
  dynamicFieldVersions?: Readonly<Record<string, string | number>>;
  scopes?: Readonly<Record<string, unknown>>;
  filters?: Readonly<FilterValues>;
  keyword?: string;
  sort?: readonly ListSort[];
  columns?: readonly {
    fieldKey: string;
    visible?: boolean;
    order?: number;
    width?: number;
    fixed?: 'start' | 'end';
  }[];
  density?: 'compact' | 'middle' | 'comfortable';
  pageSize?: number;
};

export type SavedViewRecord<FilterValues extends object> = {
  id: string;
  name: string;
  scope: 'system' | 'personal';
  isDefault?: boolean;
  version: number;
  snapshot: SavedViewSnapshot<FilterValues>;
};

export type SavedViewMutationResult<FilterValues extends object> =
  | { status: 'success'; record?: SavedViewRecord<FilterValues> }
  | { status: 'conflict'; currentVersion?: number; message?: string }
  | { status: 'rejected'; message?: string };

export type SavedViewController<FilterValues extends object> = {
  items: readonly SavedViewRecord<FilterValues>[];
  activeId?: string;
  loading?: boolean;
  error?: unknown;
  onApply: (id: string) => void | Promise<void>;
  onSave: (input: {
    id?: string;
    expectedVersion?: number;
    name: string;
    snapshot: SavedViewSnapshot<FilterValues>;
  }) =>
    | SavedViewMutationResult<FilterValues>
    | Promise<SavedViewMutationResult<FilterValues>>;
  onRename?: (input: {
    id: string;
    expectedVersion: number;
    name: string;
  }) =>
    | SavedViewMutationResult<FilterValues>
    | Promise<SavedViewMutationResult<FilterValues>>;
  onDelete?: (input: { id: string; expectedVersion: number }) =>
    | SavedViewMutationResult<FilterValues>
    | Promise<SavedViewMutationResult<FilterValues>>;
  onSetDefault?: (input: { id: string; expectedVersion: number }) =>
    | SavedViewMutationResult<FilterValues>
    | Promise<SavedViewMutationResult<FilterValues>>;
  onReorder?: (ids: readonly string[]) => void | Promise<void>;
  onRetry?: () => void;
};

export type EmptyStateSchema = {
  kind: 'no-data' | 'no-match' | 'not-configured' | 'filtered-or-empty' | 'custom';
  title?: string;
  description?: string;
  actionLabel?: string;
  actionKey?: string;
  rendererKey?: string;
};

export type ListRendererRegistry<
  Row,
  FilterValues extends object,
  Summary = unknown,
> = {
  icons?: Readonly<Record<string, ReactNode>>;
  cells?: Readonly<
    Record<
      string,
      (context: { value: unknown; row: Row; index: number }) => ReactNode
    >
  >;
  filters?: Readonly<
    Record<
      string,
      (context: {
        fieldKey: FieldKey<FilterValues> | DynamicFieldKey;
        value: unknown;
        onChange: (value: unknown) => void;
        disabled?: boolean;
        id: string;
        errorId?: string;
      }) => ReactNode
    >
  >;
  expandedRows?: Readonly<
    Record<string, (row: Row, index: number) => ReactNode>
  >;
  summaries?: Readonly<
    Record<string, (context: { rows: readonly Row[]; result?: Summary }) => ReactNode>
  >;
  emptyStates?: Readonly<
    Record<string, (state: EmptyStateSchema) => ReactNode>
  >;
};

export type ListRowActionSchemaItem = {
  key: string;
  actionKey: string;
  label: string;
  iconKey?: string;
  tone?: 'default' | 'danger';
  placement?: 'inline' | 'overflow' | 'auto';
  priority?: number;
  group?: string;
  disabled?: boolean;
  disabledReason?: string;
};

export type RowActionsSchema<Row> = {
  getActions: (row: Row) => readonly ListRowActionSchemaItem[];
  maxInline?: number;
  overflowLabel?: string;
  columnWidth?: number | 'auto';
  headerLabel?: string;
};
