import type { FormRule } from 'antd';
import type { Key as ReactKey, ReactNode, Ref } from 'react';
import type { PageHeaderProps } from './PageHeader';
import type { RegisteredRendererKey } from './registeredRendererKey';
import type { RegisteredListFilter } from './listSchema/listCustomFilters';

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
export type ListFilterValuePath = readonly [string | number, ...(string | number)[]];
/** Dynamic keys use `dynamic:<setKey>:<fieldKey>`; both non-empty segments must not contain `:`. */
export type DynamicFieldKey = `dynamic:${string}:${string}`;
export type FieldFilterValue<Values, Key extends string> = Key extends keyof Values
  ? Values[Key]
  : unknown;
export type ValueAtPath<Source, Path extends readonly (string | number)[]> =
  Path extends readonly [infer Head, ...infer Tail]
    ? Head extends keyof NonNullable<Source>
      ? ValueAtPath<NonNullable<Source>[Head], Extract<Tail, readonly (string | number)[]>>
      : unknown
    : Path extends readonly [] ? Source : unknown;
export type FieldFilterValueAtPath<
  Values,
  Key extends string,
  Path extends ListFilterValuePath | undefined,
> = Path extends ListFilterValuePath ? ValueAtPath<Values, Path> : FieldFilterValue<Values, Key>;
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
  customFilters?: Readonly<
    Record<string, Readonly<Record<string, BuiltInFilterValue>>>
  >;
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
  /** Callback values are evaluated when the user picks a relative range. */
  presets?: readonly { label: string; value: DateRangeValue | (() => DateRangeValue) }[];
};

export type FilterFormItemSchema = {
  tooltip?: string;
  extra?: string;
  colon?: boolean;
  validateTrigger?: string | readonly string[];
};

export type ListCapabilityContext<Capabilities extends object = object> = {
  capabilities?: Readonly<Capabilities>;
};

export type ListFieldUnion<
  Row,
  Values extends object,
  Keys extends string,
  ValuePaths extends Partial<Record<Keys, ListFilterValuePath>> = {},
  Capabilities extends object = object,
> = {
  [Key in Keys]: ListFieldSchema<
    Row,
    Values,
    Key,
    FieldFilterValueAtPath<Values, Key, Key extends keyof ValuePaths ? ValuePaths[Key] : undefined>,
    Key extends keyof ValuePaths ? ValuePaths[Key] : undefined,
    Keys,
    Capabilities
  >;
}[Keys];

export type ListFieldTableSchema<
  Row,
  Capabilities extends object = object,
> = {
  visible?: boolean;
  /** Capability gate; hidden fields stay out of the table and export, and saved-view application/save omit their column state and sort. */
  visibleWhen?: (context: ListCapabilityContext<Capabilities>) => boolean;
  /** Marks a business-owned action cell explicitly; renderer names and field keys carry no behavior. */
  kind?: 'data' | 'actions';
  exportable?: boolean;
  /** Default column width in pixels; omit only when the column should adapt to remaining table space. */
  width?: number;
  /** Lower resize and persisted-width bound in pixels. */
  minWidth?: number;
  /** Upper resize and persisted-width bound in pixels. */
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

type BooleanFilterValueBinding<Value, Values extends object> = unknown extends Value
  ? object
  : boolean extends NonNullable<Value>
    ? object
    : {
        valueCodec: {
          fromControlValue: (value: unknown, values: Readonly<Values>) => Value;
        };
      };

export type ListFieldFilterOptions<
  Values extends object,
  CodecValue,
  Path extends ListFilterValuePath | undefined = undefined,
  Dependencies extends string = string,
> = {
  label?: string;
  /** Set false for required query context that must remain visible when clear-all runs. */
  clearable?: boolean;
  surface?: 'quick' | 'advanced' | 'both';
  frequency?: 'high' | 'medium' | 'low';
  groupKey?: string;
  dependencies?: readonly (Dependencies | DynamicFieldKey)[];
  /** Overrides the root field path; dynamic keys always use customFilters[setKey][fieldKey]. */
  valuePath?: Path extends ListFilterValuePath ? Path : ListFilterValuePath;
  clearOnDependencyChange?: boolean;
  visibleWhen?: (values: Readonly<Values>) => boolean;
  disabledWhen?: (values: Readonly<Values>) => boolean;
  placeholder?: string;
  controlProps?: SafeFilterControlProps;
  formItem?: FilterFormItemSchema;
  /** Formats the whole applied value for display. Return undefined to use the default label. */
  formatValueLabel?: (value: CodecValue) => string | undefined;
  valueCodec?: {
    toControlValue?: (
      value: CodecValue,
      values: Readonly<Values>,
    ) => unknown;
    fromControlValue?: (
      value: unknown,
      values: Readonly<Values>,
    ) => CodecValue;
  };
  rules?: readonly FormRule[];
};

export type ListFieldFilterSchema<
  Values extends object,
  Key extends string,
  CodecValue = FieldFilterValue<Values, Key>,
  Path extends ListFilterValuePath | undefined = undefined,
  Dependencies extends string = string,
> = ListFieldFilterOptions<Values, CodecValue, Path, Dependencies> & (
  | {
      control: 'custom';
      rendererKey: string;
      options?: never;
      optionSourceKey?: never;
    }
  | {
      control?: Exclude<FilterControlKind, 'custom' | 'boolean'>;
      rendererKey?: never;
      options?: readonly ListOption[];
      optionSourceKey?: never;
    }
  | {
      control: 'select' | 'multiSelect' | 'treeSelect';
      rendererKey?: never;
      options?: never;
      optionSourceKey: string;
    }
  | ({
      control: 'boolean';
      rendererKey?: never;
    } & BooleanFilterValueBinding<CodecValue, Values> & (
      | { options?: readonly ListOption<boolean>[]; optionSourceKey?: never }
      | { options?: never; optionSourceKey: string }
    ))
);

type ListFieldBase<
  Row,
  Values extends object,
  Key extends string,
  CodecValue,
  Path extends ListFilterValuePath | undefined,
  Dependencies extends string,
> = {
  key: Key;
  title: string;
  getSortValue?: (row: Row) => string | number | boolean | null | undefined;
  display?: CellDisplayKind;
  displayFormat?: CellDisplayFormat<Row>;
  filter?: ListFieldFilterSchema<Values, Key, CodecValue, Path, Dependencies>;
};

type ListFieldValueGetter<Row, Key extends string> = (
  row: Row,
  context: { fieldKey: Key; rowIndex: number },
) => unknown;

type ListFieldValueSource<
  Row,
  Key extends string,
  Capabilities extends object,
> =
  | {
      table: ListFieldTableSchema<Row, Capabilities>;
      dataIndex: RowDataPath<Row>;
      getValue?: never;
    }
  | {
      table: ListFieldTableSchema<Row, Capabilities>;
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
  CodecValue = FieldFilterValue<Values, Key>,
  Path extends ListFilterValuePath | undefined = undefined,
  Dependencies extends string = string,
  Capabilities extends object = object,
> = ListFieldBase<Row, Values, Key, CodecValue, Path, Dependencies> & ListFieldValueSource<Row, Key, Capabilities>;

export type ListSchema<
  Row,
  FilterValues extends object,
  Summary = unknown,
  Key extends string = Extract<keyof Row | keyof FilterValues, string>,
  ValuePaths extends Partial<Record<Key, ListFilterValuePath>> = {},
  Capabilities extends object = object,
  ActionKey extends string = string,
> = {
  id: string;
  schemaVersion: string | number;
  layout?: 'page' | 'embedded';
  height?: 'content' | 'fill';
  rowKey: keyof Row | ((row: Row) => ReactKey);
  fields: readonly ListFieldUnion<Row, FilterValues, Key, ValuePaths, Capabilities>[];
  dynamicFieldSets?: readonly DynamicFieldSet<Row, FilterValues, Capabilities>[];
  query?: FilterFormSchema<FilterValues, Key>;
  scopes?: ListScopesSchema<Key>;
  table: TableSchema<Row, Summary, Capabilities, ActionKey>;
  pagination?: PaginationSchema;
  selection?: SelectionSchema<ActionKey>;
  rowActions?: RowActionsSchema<Row, ActionKey>;
  toolbar?: ToolbarSchema<ActionKey>;
  views?: SavedViewsSchema;
  states?: ListStateSchema<ActionKey>;
};

export type DynamicFieldSet<
  Row,
  FilterValues extends object,
  Capabilities extends object = object,
> = {
  key: string;
  schemaVersion: string | number;
  fields: readonly ListFieldSchema<Row, FilterValues, DynamicFieldKey, unknown, undefined, string, Capabilities>[];
};

export type FacetNode<Value = string> = {
  key: string;
  label: string;
  value: Value;
  /** Additional text matched by the facet search. */
  searchText?: string;
  /** Supplementary information shown on hover and read with the tree item. */
  description?: string;
  count?: number;
  disabled?: boolean;
  selectable?: boolean;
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
  /** Visible form label when the scope is rendered as a select field. */
  label?: string;
  ariaLabel: string;
  items: readonly ListOption<Value>[];
  defaultValue?: Value;
  persistence?: 'view' | 'transient';
};

export type PrimaryTabsScopeSchema<Key extends string = string> = ListScopeSchema & {
  /** Defaults to the scope row. The toolbar placement leads the result action group. */
  placement?: 'scope-row' | 'toolbar';
  /** Query fields cleared atomically when the selected primary tab changes. */
  clearFilterKeys?: readonly (Key | DynamicFieldKey)[];
};

export type ListScopesSchema<Key extends string = string> = {
  primaryTabs?: PrimaryTabsScopeSchema<Key>;
  statusFilters?: ListScopeSchema;
  facet?: FacetSchema & { persistence?: 'view' | 'transient' };
};

export type FilterFormSchema<
  FilterValues extends object,
  Key extends string = FieldKey<FilterValues>,
> = {
  mode: 'inline' | 'advanced' | 'hybrid';
  /** @deprecated ProTableSun now always renders the compact filter toolbar; retained temporarily for source compatibility and ignored. */
  filterPresentation?: 'form' | 'light';
  ariaLabel: string;
  fields: readonly (Key | DynamicFieldKey)[];
  groups?: readonly FieldGroup[];
  keyword?: {
    initialValue?: string;
    placeholder?: string;
    ariaLabel: string;
    /** Width profile used by the shared list query bar. Light presentation defaults to adaptive. */
    size?: 'adaptive' | 'compact' | 'standard';
  };
  /** Search and group-jump controls appear automatically from 21 query fields unless disabled. */
  searchable?: boolean | {
    enabled?: boolean;
    threshold?: number;
    placeholder?: string;
    ariaLabel?: string;
  };
  /** Maximum advanced-filter drawer width in CSS pixels; defaults to 720 and is capped to the viewport. */
  drawerWidth?: number;
  /** Overrides the built-in layout of one column below 768 CSS pixels and three columns from 768 CSS pixels. */
  columns?: { default: number; breakpoints?: Readonly<Record<string, number>> };
  /** @deprecated Quick filters render inline; retained for source compatibility and ignored. */
  quickFilterDismissal?: 'preserve' | 'discard';
  resetTo?: 'empty' | 'initialValues' | 'activeView';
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

export type ListEmptyScopeEntry = {
  /** Match a schema field key to replace its displayed value with the effective request value. */
  key: string;
  label: string;
  value: string;
};

export type ListRequestResult<
  Row,
  Summary = unknown,
  Capabilities extends object = object,
> = {
  data: readonly Row[];
  success?: boolean;
  total?: number;
  nextCursor?: string;
  previousCursor?: string;
  /** Host signal for an empty result caused by missing setup or upstream data. */
  emptyKind?: 'not-configured';
  /** Effective request constraints, including business defaults applied by the host. Shown on empty results. */
  emptyScope?: readonly ListEmptyScopeEntry[];
  summary?: Summary;
  /** Readonly capabilities committed atomically with this successful response. */
  capabilities?: Readonly<Capabilities>;
};

export type ListRequest<
  Row,
  FilterValues extends object,
  Summary = unknown,
  Capabilities extends object = object,
> = (
  params: ListRequestParams<FilterValues>,
  context: ListRequestContext<Capabilities>,
) => Promise<ListRequestResult<Row, Summary, Capabilities>>;

export type ListRequestContext<Capabilities extends object = object> = {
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
  /** Capabilities from the last successful response; use only to map this request, never as authorization. */
  currentCapabilities?: Readonly<Capabilities>;
};

export type QueryStateController<FilterValues extends object> = {
  value: ListRequestParams<FilterValues>;
  onChange: (next: ListRequestParams<FilterValues>) => void;
};

export type ListDataMode<
  Row,
  FilterValues extends object,
  Summary = unknown,
  Capabilities extends object = object,
> =
  | {
      request: ListRequest<Row, FilterValues, Summary, Capabilities>;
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
  Capabilities extends object = object,
> = {
  applied: ListRequestParams<FilterValues>['applied'];
  pagination: ListPaginationParams;
  selection?: SelectionState<Row>;
  columns: readonly ListColumnSnapshot[];
  capabilities?: Readonly<Capabilities>;
};

export type ExportActionContext<
  Row,
  FilterValues extends object,
  Capabilities extends object = object,
> =
  | {
      scope: 'current-query';
      applied: ListRequestParams<FilterValues>['applied'];
      columns: readonly ListColumnSnapshot[];
      capabilities?: Readonly<Capabilities>;
    }
  | {
      scope: 'selected-rows';
      applied: ListRequestParams<FilterValues>['applied'];
      columns: readonly ListColumnSnapshot[];
      selection: SelectionState<Row>;
      capabilities?: Readonly<Capabilities>;
    };

/** Query keys identify a host-owned, validated result scope. They must not include pagination. */
export type BulkSelection<Key> =
  | { mode: 'explicit'; keys: readonly Key[] }
  | { mode: 'all-matching'; queryKey: string; excludedKeys: readonly Key[] };

/** Transport contract. The host maps the applied query to its domain's list filters. */
export type ListBulkRequestSelection<Filters> =
  | { mode: 'explicit'; ids: string[] }
  | { mode: 'all-matching'; filters: Filters; excludedIds: string[] };

export type SelectionState<Row> = {
  selectedRowKeys: readonly ReactKey[];
  selectedRows?: readonly Row[];
  selectedRowsCoverage: 'all-selected' | 'current-page-only' | 'keys-only';
  /** Present for the opt-in bulk selection contract. In all-matching mode row keys are empty. */
  bulkSelection?: BulkSelection<ReactKey>;
};

export type SelectionController<Row> = {
  /** Host-provided summary displayed beside the selected count. */
  summary?: ReactNode;
  selectedRowKeys: readonly ReactKey[];
  selectedRows?: readonly Row[];
  selectedRowsCoverage?: SelectionState<Row>['selectedRowsCoverage'];
  getRowState?: (row: Row) => { selectable: boolean; reason?: string };
  /** Opt in to query-wide selection. This becomes the authoritative selection value. */
  bulkSelection?: BulkSelection<ReactKey>;
  /** Supply a selectable count, or a raw match count when eligibility is checked by the server. */
  matchingSelection?:
    | { queryKey: string; selectableCount: number; matchingCount?: never }
    | { queryKey: string; matchingCount: number; selectableCount?: never };
  onBulkSelectionChange?: (next: BulkSelection<ReactKey>, reason: 'row' | 'page' | 'all-matching' | 'clear') => void;
  /** @deprecated Prefer bulkSelection with a query-based server action. */
  onSelectAllMatching?: () => void;
  selectAllMatchingLoading?: boolean;
  allMatchingSelected?: boolean;
  onChange: (
    next: SelectionState<Row>,
    reason: 'row' | 'page' | 'all-visible' | 'clear',
  ) => void;
  onInvalidated?: (
    keys: readonly ReactKey[],
    reason: 'scope-changed',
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
  Capabilities extends object = object,
> = ListActionContext<Row, FilterValues, Capabilities> & {
  selection: SelectionState<Row>;
  attempt: 'initial' | 'retry-failures';
  preparation?: BatchActionPreparation;
};

export type BatchActionPrepareContext<
  Row,
  FilterValues extends object,
  Capabilities extends object = object,
> = Omit<BatchActionContext<Row, FilterValues, Capabilities>, 'preparation'>;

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
  /** Host-owned tenant, route, or other stable source context used to scope candidates. */
  fixedContext?: Readonly<Record<string, unknown>>;
  signal: AbortSignal;
}) => Promise<{ items: readonly ListOption[]; nextCursor?: string }>;

/** Resolve saved or externally supplied values without searching through candidate pages. */
export type ListOptionLabelResolver<FilterValues extends object> = (context: {
  fieldKey: string;
  selectedValues: readonly ListQueryScalar[];
  values: Readonly<FilterValues>;
  fixedContext?: Readonly<Record<string, unknown>>;
  signal: AbortSignal;
}) => Promise<readonly ListOption[]>;

export type ListPreferenceState = {
  columns?: readonly {
    fieldKey: string;
    visible?: boolean;
    order?: number;
    width?: number;
    /** `false` explicitly clears a schema default fixed position. */
    fixed?: 'start' | 'end' | false;
  }[];
  pageSize?: number;
  density?: 'compact' | 'middle' | 'comfortable';
};

export type ListPreferenceController = {
  value: ListPreferenceState;
  onChange: (next: Partial<ListPreferenceState>) => void | Promise<void>;
  onReset?: (keys: readonly ('columns' | 'density')[]) => void | Promise<void>;
};

export type ListWorkbenchHandle<Values extends object> = {
  refresh(): Promise<void>;
  submitQuery(values?: Partial<Values>): Promise<void>;
  resetQuery(scope?: 'allQuery' | 'formOnly'): Promise<void>;
  getAppliedQuery(): ListRequestParams<Values>;
  clearSelection(): void;
  focusFilter(fieldKey: string): void;
};

export type ProTableSunProps<
  Row,
  FilterValues extends object,
  Summary = unknown,
  Key extends string = Extract<keyof Row | keyof FilterValues, string>,
  ValuePaths extends Partial<Record<Key, ListFilterValuePath>> = {},
  Capabilities extends object = object,
  ActionKey extends string = string,
> = {
  schema: ListSchema<Row, FilterValues, Summary, Key, ValuePaths, Capabilities, ActionKey>;
  /** Route-page header. Supplying it makes ProTableSun own the page-level list container; do not wrap it in another ListScreenContainer. */
  pageHeader?: Pick<PageHeaderProps, 'title' | 'headingLevel' | 'titleVisuallyHidden' | 'description' | 'breadcrumbs' | 'actions'>;
  /** Route-level controls rendered between the page header and the list toolbar. */
  pageToolbar?: ReactNode;
  /** Route-level notices or summary content rendered before the list toolbar. */
  pageContentBefore?: ReactNode;
  /** Host-owned list actions or non-query view switches; query controls belong in the ListSchema query. */
  toolbarLeadingContent?: ReactNode;
  /** Semantic container element; defaults to section. */
  as?: 'main' | 'section';
  className?: string;
  ref?: Ref<ListWorkbenchHandle<FilterValues>>;
  initialQuery?: ListInitialQuery<FilterValues>;
  optionSources?: Readonly<Record<string, ListOptionSource<FilterValues>>>;
  /** Optional resolvers keyed by optionSourceKey, for paginated sources or values outside the first page. */
  optionLabelResolvers?: Readonly<Record<string, ListOptionLabelResolver<FilterValues>>>;
  renderers?: ListRendererRegistry<Row, FilterValues, Summary, Key, Capabilities>;
  viewController?: SavedViewController<FilterValues>;
  selectionController?: SelectionController<Row>;
  /** Optional host-owned preference persistence. When omitted, display preferences persist locally by schema.id. */
  preferences?: ListPreferenceController;
  actionAvailability?: Readonly<Partial<Record<ActionKey, ListActionAvailability<Capabilities>>>>;
  onAction?: (
    actionKey: ActionKey,
    context: ListActionContext<Row, FilterValues, Capabilities>,
  ) => void | ListActionResult | Promise<void | ListActionResult>;
  onRowAction?: (
    actionKey: ActionKey,
    row: Row,
    context: ListActionContext<Row, FilterValues, Capabilities>,
  ) => void | ListActionResult | Promise<void | ListActionResult>;
  onToolbarAction?: (
    actionKey: ActionKey,
    context: ListActionContext<Row, FilterValues, Capabilities>,
  ) => void | ListActionResult | Promise<void | ListActionResult>;
  onBatchAction?: (
    actionKey: ActionKey,
    context: BatchActionContext<Row, FilterValues, Capabilities>,
  ) => void | ListActionResult | Promise<void | ListActionResult>;
  onPrepareBatchAction?: (
    actionKey: ActionKey,
    context: BatchActionPrepareContext<Row, FilterValues, Capabilities>,
  ) => Promise<BatchActionPreparation>;
  onExport?: (
    context: ExportActionContext<Row, FilterValues, Capabilities>,
  ) => void | ListActionResult | Promise<void | ListActionResult>;
  /** Derive related draft fields after a user edit and dependency clears, before applying the query. */
  getFilterPatch?: (
    changed: Readonly<Partial<FilterValues>>,
    draft: Readonly<Partial<FilterValues>>,
  ) => Partial<FilterValues> | undefined;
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
} & ListDataMode<Row, FilterValues, Summary, Capabilities>;

export type TableSchema<
  Row,
  Summary = unknown,
  Capabilities extends object = object,
  ActionKey extends string = string,
> = {
  /** Accessible name for the result table and its keyboard-scroll region. */
  ariaLabel: string;
  density?: 'compact' | 'middle' | 'comfortable';
  rowIndex?: boolean;
  /** Enables drag resizing; the runtime adds an internal flexible spacer when no visible column can adapt. */
  resizableColumns?: boolean;
  /** Stable localStorage key for manually resized widths. Defaults to a key derived from schema.id. Set false to disable browser persistence. */
  columnWidthPersistenceKey?: string | false;
  columnSettings?: boolean;
  columnState?: {
    /** Defaults to true. Set false to disable column reordering in settings. */
    orderable?: boolean;
    lockedKeys?: readonly string[];
  };
  columnGroups?: readonly {
    key: string;
    title: string;
    /** Membership only; group position and child order follow effective column order. */
    fieldKeys: readonly string[];
  }[];
  defaultSort?: readonly ListSort[];
  /** Defaults to `multiple`; `single` keeps the highest-priority sort, or the first item when priorities are absent. */
  sortMode?: 'single' | 'multiple';
  sortDirections?: readonly ('ascend' | 'descend')[];
  childrenColumnName?: string;
  /** Open all nested child rows when the tree table first renders. Defaults to the `children` field. */
  defaultExpandAllRows?: boolean;
  stickyHeader?: boolean;
  virtual?: boolean;
  /** Defaults to true so data columns stay visually aligned; set false to remove the cell grid. */
  bordered?: boolean;
  showHeader?: boolean;
  tableLayout?: 'auto' | 'fixed';
  scroll?: {
    x?: number | string | ((context: ListCapabilityContext<Capabilities>) => number | string);
    y?: number | string;
  };
  rowTone?: (row: Row, index: number) => 'default' | 'muted' | 'warning' | 'danger';
  rowClickActionKey?: ActionKey;
  expandable?: {
    childrenField?: keyof Row;
    rowExpandable?: (row: Row) => boolean;
    rendererKey?: string;
  };
  summary?: SummarySchema<Row, Summary, Capabilities>;
};

export type ListStateSchema<ActionKey extends string = string> = {
  loading?: {
    label?: string;
    delayMs?: number;
    /** Wait for the first successful response before showing capability-dependent table headers. */
    deferHeaderUntilFirstResult?: boolean;
  };
  requestError?: { title?: string; retryLabel?: string; retryActionKey?: ActionKey };
  staleResult?: { label: string; refreshActionKey?: ActionKey };
  empty?: Partial<Record<'no-data' | 'no-match' | 'not-configured' | 'filtered-or-empty', EmptyStateSchema<ActionKey>>>;
};

export type SummaryField<Values, Capabilities extends object = object> = {
  key: string;
  label: string;
  valueKey: RowDataPath<Values>;
  format?: 'number' | 'currency' | 'quantity' | 'text';
  visibleWhen?: (context: ListCapabilityContext<Capabilities>) => boolean;
  formatOptions?: Pick<
    CellDisplayFormat<Values>,
    'precision' | 'unit' | 'currencyCode' | 'emptyText'
  >;
};

export type SummarySchema<Row, Summary, Capabilities extends object = object> = {
  currentPage?: {
    label?: string;
    fields: readonly (SummaryField<Row, Capabilities> & {
      aggregate: 'sum' | 'count' | 'min' | 'max';
    })[];
  };
  result?: {
    label?: string;
    fields: readonly SummaryField<Summary, Capabilities>[];
  };
  rendererKey?: string;
};

export type PaginationSchema = {
  /** `none` returns all rows in one request and omits pagination controls. Defaults to `offset`. */
  mode?: 'none' | 'offset' | 'cursor';
  defaultPageSize?: number;
  pageSizeOptions?: readonly number[];
  position?: 'top' | 'bottom' | 'both';
  /** Hides the page-size control in both offset and cursor modes when false. */
  showSizeChanger?: boolean;
  showQuickJumper?: boolean;
  showTotal?: boolean;
  hideOnSinglePage?: boolean;
  totalLabel?: string;
};

export type ListActionAvailability<Capabilities extends object = object> = {
  visible: boolean;
  visibleWhen?: (context: ListCapabilityContext<Capabilities>) => boolean;
  /** Overrides the toolbar or export label using the same committed result as visibleWhen. */
  label?: (context: ListCapabilityContext<Capabilities>) => string;
  disabled?: boolean;
  disabledWhen?: (context: ListCapabilityContext<Capabilities>) => boolean;
  disabledReason?: string;
};

export type SelectionSchema<ActionKey extends string = string> = {
  type?: 'checkbox' | 'radio';
  preserveAcrossPages?: boolean;
  retention?: 'preserve-valid' | 'clear-with-notice';
  columnWidth?: number;
  batchActions?: readonly BatchActionSchema<ActionKey>[];
};

export type BatchActionSchema<ActionKey extends string = string> = {
  key: string;
  actionKey: ActionKey;
  label: string;
  iconKey?: string;
  danger?: boolean;
  /** Disable the action and explain the limit when too many rows are selected. */
  maxSelectedCount?: number;
  preparation?: 'none' | 'required';
  retryFailures?: boolean;
  /** Enable only when the host handler accepts a validated query-wide selection. */
  supportsAllMatching?: boolean;
};

export type ExportSchema<ActionKey extends string = string> = {
  actionKey: ActionKey;
  label?: string;
  iconKey?: string;
  /** Standard exports are icon-only; label remains the tooltip and accessible name. */
  labelMode?: 'visible' | 'icon-only';
  scope: 'current-query' | 'selected-rows';
  supportsAllMatching?: boolean;
  columns?: 'visible' | 'all-exportable';
};

export type ToolbarActionSchema<ActionKey extends string = string> = {
  key: string;
  actionKey: ActionKey;
  label: string;
  iconKey?: string;
  /** Secondary, low-risk actions may show only a familiar icon; label remains the tooltip and accessible name. */
  labelMode?: 'visible' | 'icon-only';
  danger?: boolean;
};

export type ToolbarSchema<ActionKey extends string = string> = {
  controls?: readonly (
    | 'refresh'
    | 'density'
    | 'columnSettings'
    | 'fullscreen'
  )[];
  primary?: ToolbarActionSchema<ActionKey>;
  secondary?: readonly ToolbarActionSchema<ActionKey>[];
  overflow?: readonly ToolbarActionSchema<ActionKey>[];
  export?: ExportSchema<ActionKey>;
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
    /** `false` explicitly clears a schema default fixed position. */
    fixed?: 'start' | 'end' | false;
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

export type SavedViewApplyContext = {
  /** Aborted when a newer query or view replaces this pending application. */
  signal: AbortSignal;
};

export type SavedViewController<FilterValues extends object> = {
  items: readonly SavedViewRecord<FilterValues>[];
  /** Store column widths in browser preferences across views. The default includes widths in view snapshots. */
  columnWidths?: 'device';
  /** Host-requested applied view; later changes apply the matching compatible snapshot. */
  activeId?: string;
  loading?: boolean;
  error?: unknown;
  /** Accepts a user-selected view before local query/results commit; set activeId on success and honor signal. */
  onApply: (id: string, context: SavedViewApplyContext) => void | Promise<void>;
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
  /** Persist this exact ID order, update items before resolving, and reject on conflict. */
  onReorder?: (ids: readonly string[]) => void | Promise<void>;
  onRetry?: () => void;
};

export type EmptyStateSchema<ActionKey extends string = string> = {
  kind: 'no-data' | 'no-match' | 'not-configured' | 'filtered-or-empty' | 'custom';
  title?: string;
  description?: string;
  actionLabel?: string;
  actionKey?: ActionKey;
  rendererKey?: string;
};

export type ListFilterRendererContext<
  Key extends string = string,
  Capabilities extends object = object,
> = {
  fieldKey: Key | DynamicFieldKey;
  value: unknown;
  onChange: (value: unknown) => void;
  disabled?: boolean;
  id: string;
  errorId?: string;
  capabilities?: Readonly<Capabilities>;
};

export type ListRendererRegistry<
  Row,
  FilterValues extends object,
  Summary = unknown,
  Key extends string = FieldKey<FilterValues>,
  Capabilities extends object = object,
> = {
  icons?: Readonly<Record<string, ReactNode>>;
  cells?: Readonly<
    Record<
      string,
      (context: { value: unknown; row: Row; index: number } & ListCapabilityContext<Capabilities>) => ReactNode
    >
  >;
  filters?: Readonly<
    Record<
      string,
      (context: ListFilterRendererContext<Key, Capabilities>) => ReactNode
    >
  >;
  expandedRows?: Readonly<
    Record<string, (context: { row: Row; index: number } & ListCapabilityContext<Capabilities>) => ReactNode>
  >;
  summaries?: Readonly<
    Record<string, (context: { rows: readonly Row[]; result?: Summary } & ListCapabilityContext<Capabilities>) => ReactNode>
  >;
  emptyStates?: Readonly<
    Record<string, (state: EmptyStateSchema) => ReactNode>
  >;
};

type ListRendererKey<Registry, Section extends string> = Section extends keyof Registry
  ? undefined extends Registry[Section] ? never : RegisteredRendererKey<Registry[Section]>
  : never;

type ListFieldRendererReferences<Registry> = {
  key: string;
  filter?: RegisteredListFilter | { rendererKey?: ListRendererKey<Registry, 'filters'> };
  table?: { rendererKey?: ListRendererKey<Registry, 'cells'> };
};

type IconReference<Registry, BuiltIn extends string = never> = Partial<Omit<
  ToolbarActionSchema & BatchActionSchema & ExportSchema & ListRowActionSchemaItem,
  'iconKey'
>> & { iconKey?: ListRendererKey<Registry, 'icons'> | BuiltIn };

/** Checks each schema extension against the concrete keys of its renderer map. */
export type ListSchemaForRenderers<Schema, Registry> = Schema & {
  fields: readonly ListFieldRendererReferences<Registry>[];
  dynamicFieldSets?: readonly { fields: readonly ListFieldRendererReferences<Registry>[] }[];
  table: {
    expandable?: { rendererKey?: ListRendererKey<Registry, 'expandedRows'> };
    summary?: { rendererKey?: ListRendererKey<Registry, 'summaries'> };
  };
  states?: {
    empty?: Partial<Record<Exclude<EmptyStateSchema['kind'], 'custom'>, {
      rendererKey?: ListRendererKey<Registry, 'emptyStates'>;
    }>>;
  };
  toolbar?: {
    primary?: IconReference<Registry, 'plus'>;
    secondary?: readonly IconReference<Registry, 'plus'>[];
    overflow?: readonly IconReference<Registry, 'plus'>[];
    export?: IconReference<Registry, 'plus'>;
  };
  selection?: { batchActions?: readonly IconReference<Registry, 'plus'>[] };
  rowActions?: {
    getActions: (...args: never[]) => readonly IconReference<Registry>[];
  };
};

export type ListRowActionSchemaItem<ActionKey extends string = string> = {
  key: string;
  actionKey: ActionKey;
  label: string;
  iconKey?: string;
  tone?: 'default' | 'danger';
  group?: string;
  disabled?: boolean;
  disabledReason?: string;
};

export type RowActionsSchema<Row, ActionKey extends string = string> = {
  /** Resolves menu items synchronously from a result row, including collapsed tree rows. */
  getActions: (row: Row) => readonly ListRowActionSchemaItem<ActionKey>[];
  overflowLabel?: string;
  headerLabel?: string;
};
