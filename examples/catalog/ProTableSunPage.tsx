import { RowActions } from '../../src/components/RowActions';
import { EyeInvisibleOutlined, EyeOutlined } from '@ant-design/icons';
import { useMemo, useRef, useState } from 'react';
import type { Key } from 'react';
import {
  App as AntdApp,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Segmented,
  Select,
  Space,
  Typography,
  ProTableSun,
  toListBulkRequestSelection,
  createListCustomFilter,
  SectionCard,
} from '../../src';
import type {
  ListFilterRendererContext,
  ListFilterRendererRegistry,
  ListRendererRegistry,
  ListSchema,
  ListSchemaForRenderers,
} from '../../src';
import type {
  ListActionAvailability,
  ListCapabilityContext,
  BatchActionPreparation,
  BatchActionContext,
  BulkSelection,
  SelectionState,
  DateRangeValue,
  ListOption,
  ListOptionLabelResolver,
  ListPreferenceState,
  ListOptionSource,
  ListRequestParams,
  ListRequestResult,
  ListWorkbenchHandle,
  SavedViewController,
  SavedViewRecord,
  SavedViewSnapshot,
} from '../../src/components/listSchema.types';

type ProductBaseType = 'raw' | 'semi' | 'finished';
type ProductStatus = 'active' | 'inactive';
type ProductCategory = 'all' | ProductBaseType;
type StatusFilter = 'all' | ProductStatus;
type ProductSource = 'all' | 'inHouse' | 'purchased';
type LayoutMode = 'light' | 'category' | 'complex' | 'advanced';
type DemoStateScenario = 'normal' | 'tree-expanded' | 'scope-only' | 'single-sort' | 'empty' | 'empty-stale-error' | 'row-action-visibility' | 'custom-action-column' | 'not-configured' | 'error' | 'error-retry-disabled' | 'permission-blocked' | 'cross-page-selection' | 'all-matching-selection' | 'filter-contract' | 'no-pagination-export' | 'slow' | 'validation' | 'quick-only' | 'filter-cancel' | 'batch-partial' | 'view-conflict' | 'view-race' | 'device-column-widths';

function demoSelectionQueryKey(applied: ListRequestParams<ProductFilters>['applied']) {
  return JSON.stringify([applied.values, applied.keyword, applied.scopes, applied.fixedContext]);
}

function resolveDemoSelection(
  selection: SelectionState<DemoProduct>,
  applied: ListRequestParams<ProductFilters>['applied'],
  products: readonly DemoProduct[],
): Key[] {
  const bulk = selection.bulkSelection;
  if (bulk?.mode !== 'all-matching') return [...(bulk?.keys ?? selection.selectedRowKeys)];
  if (bulk.queryKey !== demoSelectionQueryKey(applied)) throw new Error('选择范围已变化，请重新选择。');
  // The catalog simulates the server using local data. Real hosts send this
  // request to the business endpoint without loading matching rows.
  const request = toListBulkRequestSelection(bulk, {
    values: applied.values,
    keyword: applied.keyword,
    scopes: applied.scopes,
    fixedContext: applied.fixedContext,
  });
  if (request.mode === 'explicit') return request.ids;
  const excluded = new Set(request.excludedIds);
  return filterProductsForQuery(products, applied).map((product) => product.id).filter((key) => !excluded.has(key));
}

type DemoProduct = {
  id: string;
  name: string;
  code: string;
  baseType: ProductBaseType;
  specification: string;
  unit: string;
  status: ProductStatus;
  source: Exclude<ProductSource, 'all'>;
  price: number | string | null;
  children?: DemoProduct[];
};

type ProductFilters = {
  unit?: string[];
  code?: string;
  createdDate?: string;
  createdDateRange?: DateRangeValue;
  createdDateTime?: string;
  missingSpecification?: boolean;
  nestedCategory?: ProductCategory;
  nestedUnit?: string;
  nestedLeaf?: string;
  nestedPinned?: string;
  criteria?: {
    category?: ProductCategory;
    unit?: string;
    material?: string;
    pinned?: string;
  };
};

type ProductListSummary = {
  priceTotal: number;
  priceCount: number;
};
type ProductListCapabilities = { priceVisible: boolean };

type ProductActionKey =
  | 'products.create'
  | 'products.dictionary'
  | 'products.details'
  | 'products.deactivate'
  | 'products.edit'
  | 'products.copy-code'
  | 'products.delete'
  | 'products.export'
  | 'products.export-detail'
  | 'products.retry'
  | 'products.toggle-price-visibility';
type ProductSchemaKey = Extract<keyof DemoProduct | keyof ProductFilters | 'actions', string>;
type ProductFilterPaths = {
  nestedCategory: readonly ['criteria', 'category'];
  nestedUnit: readonly ['criteria', 'unit'];
  nestedLeaf: readonly ['criteria', 'material'];
  nestedPinned: readonly ['criteria', 'pinned'];
};
type ProductListSchema = ListSchema<DemoProduct, ProductFilters, unknown, ProductSchemaKey, ProductFilterPaths, ProductListCapabilities, ProductActionKey>;
type ProductSummarySchema = ListSchemaForRenderers<
  ListSchema<DemoProduct, ProductFilters, ProductListSummary, ProductSchemaKey, ProductFilterPaths, ProductListCapabilities, ProductActionKey>,
  ReturnType<typeof createProductRenderers>
>;

function createProductRenderers(onViewProduct: (row: DemoProduct) => void) {
  return {
    icons: {
      eye: <EyeOutlined aria-hidden="true" />,
      'eye-invisible': <EyeInvisibleOutlined aria-hidden="true" />,
    },
    cells: {
      'product-name-cell': ({ value, row, index }) => (
        <span data-protable-renderer="product-name" data-renderer-row={row.id} data-renderer-index={index}>
          {String(value ?? '—')}
        </span>
      ),
      'product-price-cell': ({ value, capabilities }) => {
        const price = value === null || value === undefined || value === '' ? undefined : Number(value);
        if (capabilities?.priceVisible !== true) return null;
        return (
          <span>
            {price !== undefined && Number.isFinite(price)
              ? `¥${price.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : '—'}
          </span>
        );
      },
      'product-actions': ({ row }) => (
        <RowActions
          ariaLabel={`产品操作 ${row.code}`}
          actions={[{
            key: 'view',
            kind: 'view',
            onClick: () => onViewProduct(row),
          }]}
        />
      ),
    },
  } satisfies ListRendererRegistry<DemoProduct, ProductFilters, ProductListSummary, ProductSchemaKey, ProductListCapabilities>;
}

const productFilterRenderers = {
  productCode: (
    { id, value, onChange, disabled, errorId }: ListFilterRendererContext,
    { placeholder }: { placeholder: string },
  ) => (
    <Input
      id={id}
      value={typeof value === 'string' ? value : ''}
      placeholder={placeholder}
      disabled={disabled}
      aria-describedby={errorId}
      aria-invalid={Boolean(errorId)}
      allowClear
      onChange={(event) => onChange(event.target.value)}
    />
  ),
} satisfies ListFilterRendererRegistry;

const priceCapabilityVisible = ({ capabilities }: ListCapabilityContext<ProductListCapabilities>) =>
  capabilities?.priceVisible === true;

type ProductViewRecord = SavedViewRecord<ProductFilters>;

const baseTypeLabels: Record<ProductBaseType, string> = {
  raw: '原材料',
  semi: '半成品',
  finished: '成品',
};

const sourceLabels: Record<ProductSource, string> = {
  all: '全部来源',
  inHouse: '自制',
  purchased: '外购',
};

const demoCreatedDate = '2026-11-23';
const demoCreatedDateTime = `${demoCreatedDate} 09:00:00`;

const seedProducts: DemoProduct[] = [
  { id: 'p-001', name: '上肢关节康复器', code: 'CRM-P-000002', baseType: 'finished', specification: '单关节', unit: '个', status: 'active', source: 'inHouse', price: null },
  { id: 'p-002', name: '上肢综合训练器', code: 'CRM-P-000003', baseType: 'finished', specification: '标准型', unit: '台', status: 'active', source: 'inHouse', price: 3680 },
  { id: 'p-003', name: '下肢关节康复运动器', code: 'CRM-P-000004', baseType: 'finished', specification: '双关节', unit: '台', status: 'active', source: 'inHouse', price: 2860 },
  { id: 'p-004', name: '倾斜床', code: 'CRM-P-000005', baseType: 'finished', specification: '—', unit: '台', status: 'inactive', source: 'purchased', price: 5200 },
  { id: 'p-005', name: '康复训练器支架', code: 'CRM-S-000012', baseType: 'semi', specification: '钢制 1.2m', unit: '件', status: 'active', source: 'inHouse', price: 320 },
  { id: 'p-006', name: '控制面板组件', code: 'CRM-S-000013', baseType: 'semi', specification: '触控版', unit: '件', status: 'active', source: 'purchased', price: 460 },
  { id: 'p-007', name: '不锈钢管材', code: 'CRM-R-000018', baseType: 'raw', specification: '304 / 30mm', unit: '米', status: 'active', source: 'purchased', price: '  ' },
  { id: 'p-008', name: '包装纸箱', code: 'CRM-R-000021', baseType: 'raw', specification: '—', unit: '个', status: 'inactive', source: 'purchased', price: 8 },
  { id: 'p-009', name: '医用诊疗床', code: 'CRM-P-000008', baseType: 'finished', specification: '电动三段', unit: '台', status: 'active', source: 'inHouse', price: 7800 },
];

const baseTypeOptions: ListOption<ProductCategory>[] = [
  { label: '全部', value: 'all' },
  { label: '原材料', value: 'raw' },
  { label: '半成品', value: 'semi' },
  { label: '成品', value: 'finished' },
];

const statusOptions: ListOption<StatusFilter>[] = [
  { label: '全部状态', value: 'all' },
  { label: '启用中', value: 'active', tone: 'success' },
  { label: '已停用', value: 'inactive', tone: 'neutral' },
];

const unitOptions: ListOption<string>[] = ['个', '台', '件', '米'].map((unit) => ({
  label: unit,
  value: unit,
}));

const tableFields = [
  {
    key: 'name',
    title: '产品名称',
    dataIndex: 'name',
    table: {
      width: 170,
      minWidth: 140,
      maxWidth: 320,
      fixed: 'start',
      ellipsis: true,
      sortable: 'remote',
    },
  },
  {
    key: 'code',
    title: '产品编码',
    dataIndex: 'code',
    table: { width: 156, fixed: 'start', copyable: true, sortable: 'remote' },
    filter: createListCustomFilter(productFilterRenderers, {
      rendererKey: 'productCode',
      rendererProps: { placeholder: '输入编码片段' },
      label: '产品编码',
      surface: 'advanced',
      groupKey: 'basic',
    }),
  },
  {
    key: 'specification',
    title: '规格型号',
    dataIndex: 'specification',
    table: { ellipsis: true },
  },
  {
    key: 'unit',
    title: '单位',
    dataIndex: 'unit',
    table: { width: 78, align: 'center' },
    filter: {
      control: 'multiSelect',
      label: '单位',
      groupKey: 'basic',
      surface: 'quick',
      frequency: 'high',
      options: unitOptions,
      controlProps: { allowClear: true },
    },
  },
  {
    key: 'baseType',
    title: '系统分类',
    dataIndex: 'baseType',
    table: {
      width: 110,
      valueMap: [
        { label: '原材料', value: 'raw' },
        { label: '半成品', value: 'semi' },
        { label: '成品', value: 'finished' },
      ],
    },
  },
  {
    key: 'status',
    title: '状态',
    dataIndex: 'status',
    display: 'status',
    table: {
      width: 88,
      copyable: true,
      sortable: 'remote',
      valueMap: [
        { label: '启用', value: 'active', tone: 'success' },
        { label: '停用', value: 'inactive', tone: 'neutral' },
      ],
    },
  },
  {
    key: 'source',
    title: '供应来源',
    dataIndex: 'source',
    table: {
      width: 100,
      valueMap: [
        { label: '自制', value: 'inHouse' },
        { label: '外购', value: 'purchased' },
      ],
    },
  },
  {
    key: 'price',
    title: '参考售价',
    dataIndex: 'price',
    display: 'currency',
    displayFormat: { currencyCode: 'CNY', precision: 2 },
    // Resizable tables need at least one unconstrained column to use remaining width.
    table: { align: 'right', sortable: 'remote', visibleWhen: priceCapabilityVisible },
  },
  {
    key: 'missingSpecification',
    title: '规格待补',
    filter: {
      control: 'boolean',
      label: '规格完整度',
      surface: 'advanced',
      groupKey: 'completeness',
      options: [
        { label: '未维护规格', value: true },
        { label: '已维护规格', value: false },
      ],
    },
  },
  {
    key: 'nestedCategory',
    title: '路径分类',
    filter: {
      control: 'select',
      label: '嵌套分类',
      groupKey: 'criteria',
      surface: 'advanced',
      options: baseTypeOptions,
      valuePath: ['criteria', 'category'],
    },
  },
  {
    key: 'nestedUnit',
    title: '路径单位',
    filter: {
      control: 'select',
      label: '嵌套单位',
      groupKey: 'criteria',
      surface: 'advanced',
      optionSourceKey: 'product-units',
      valuePath: ['criteria', 'unit'],
      dependencies: ['nestedCategory'],
      valueCodec: {
        toControlValue: (value: string | undefined) => value,
        fromControlValue: (value) => typeof value === 'string' ? value : undefined,
      },
    },
  },
  {
    key: 'nestedLeaf',
    title: '路径规格',
    filter: {
      control: 'text',
      label: '嵌套规格关键字',
      groupKey: 'criteria',
      surface: 'advanced',
      valuePath: ['criteria', 'material'],
      dependencies: ['nestedUnit'],
    },
  },
  {
    key: 'nestedPinned',
    title: '固定路径值',
    filter: {
      control: 'text',
      label: '保留的嵌套值',
      groupKey: 'criteria',
      surface: 'advanced',
      valuePath: ['criteria', 'pinned'],
      dependencies: ['nestedCategory'],
      clearOnDependencyChange: false,
    },
  },
] satisfies ProductListSchema['fields'];

const baseFilters: ProductFilters = {
  unit: undefined,
  code: '',
};

function makeView(
  id: string,
  name: string,
  scope: ProductViewRecord['scope'],
  snapshot: SavedViewSnapshot<ProductFilters>,
  isDefault = false,
): ProductViewRecord {
  return { id, name, scope, isDefault, version: 1, snapshot };
}

function getViewSnapshot(
  patch: Partial<SavedViewSnapshot<ProductFilters>> = {},
): SavedViewSnapshot<ProductFilters> {
  const defaultScopes = { baseType: 'all', status: 'all', source: 'all' };
  const defaultFilters = { code: '' };
  const defaultColumns = tableFields
    .filter((field) => field.table)
    .map((field, order) => ({
      fieldKey: field.key,
      visible: true,
      order,
      width: field.table?.width,
      fixed: field.table?.fixed,
    }));
  return {
    schemaVersion: patch.schemaVersion ?? 'product-list-v1',
    ...patch,
    scopes: { ...defaultScopes, ...patch.scopes },
    filters: { ...defaultFilters, ...patch.filters },
    sort: patch.sort ?? [{ fieldKey: 'code', direction: 'ascend', priority: 1 }],
    columns: patch.columns ?? defaultColumns,
    density: patch.density ?? 'middle',
    pageSize: patch.pageSize ?? 5,
  };
}

const initialViews: ProductViewRecord[] = [
  makeView('enabled-products', '启用产品', 'system', getViewSnapshot({ scopes: { baseType: 'all', status: 'active', source: 'all' } }), true),
  makeView('all-products', '全部产品', 'system', getViewSnapshot()),
  makeView('needs-spec', '待补规格', 'system', getViewSnapshot({ scopes: { baseType: 'all', status: 'all', source: 'all' }, filters: { missingSpecification: true } })),
  makeView('finished-check', '成品核对', 'personal', {
    ...getViewSnapshot({ scopes: { baseType: 'finished', status: 'all', source: 'all' } }),
    columns: undefined,
    density: undefined,
  }),
  makeView('recent-changes', '近期变更', 'system', getViewSnapshot({ scopes: { baseType: 'all', status: 'all', source: 'all' }, sort: [{ fieldKey: 'code', direction: 'descend', priority: 1 }] })),
  makeView('raw-materials', '原料检查', 'system', getViewSnapshot({ scopes: { baseType: 'raw', status: 'all', source: 'all' } })),
  makeView('inactive-review', '停用复核', 'system', getViewSnapshot({ scopes: { baseType: 'all', status: 'inactive', source: 'all' } })),
  makeView('specification-review', '产品规格复核', 'system', getViewSnapshot({ scopes: { baseType: 'all', status: 'all', source: 'all' }, filters: { missingSpecification: true } })),
];

const singleSortFixture = makeView('single-sort-fixture', '单列排序验收', 'personal', getViewSnapshot({
  sort: [
    { fieldKey: 'code', direction: 'ascend', priority: 1 },
    { fieldKey: 'price', direction: 'descend', priority: 2 },
  ],
}));

function compareProductValues(left: unknown, right: unknown): number {
  if (left === right) return 0;
  if (left === undefined || left === null) return -1;
  if (right === undefined || right === null) return 1;
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  return String(left).localeCompare(String(right), 'zh-CN', { numeric: true, sensitivity: 'base' });
}

function parseDemoPrice(value: DemoProduct['price']): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

function buildDemoProductTree(rows: readonly DemoProduct[]): DemoProduct[] {
  return (['raw', 'semi', 'finished'] as const).flatMap((baseType) => {
    const children = rows.filter((product) => product.baseType === baseType);
    const first = children[0];
    if (!first) return [];
    return [{
      ...first,
      id: `group-${baseType}`,
      name: `${baseTypeLabels[baseType]}产品`,
      code: `GROUP-${baseType.toUpperCase()}`,
      specification: `${children.length} 个产品`,
      unit: '—',
      children,
    }];
  });
}

function filterProductsForQuery(
  rows: readonly DemoProduct[],
  applied: ListRequestParams<ProductFilters>['applied'],
): DemoProduct[] {
  const { values, keyword, scopes, sort } = applied;
  const normalizedKeyword = keyword?.trim().toLocaleLowerCase() ?? '';
  const category = scopes.baseType as ProductCategory | undefined;
  const status = scopes.status as StatusFilter | undefined;
  const source = scopes.source as ProductSource | undefined;
  const codeFilter = values.code?.trim().toLocaleLowerCase() ?? '';
  const [createdFrom, createdThrough] = values.createdDateRange ?? [];
  const filtered = rows.filter((product) =>
    (!category || category === 'all' || product.baseType === category) &&
    (!status || status === 'all' || product.status === status) &&
    (!source || source === 'all' || product.source === source) &&
    (!values.unit?.length || values.unit.includes(product.unit)) &&
    (!values.criteria?.category || values.criteria.category === 'all' || product.baseType === values.criteria.category) &&
    (!values.criteria?.unit || product.unit === values.criteria.unit) &&
    (!values.criteria?.material || product.specification.toLocaleLowerCase().includes(values.criteria.material.toLocaleLowerCase())) &&
    (!codeFilter || product.code.toLocaleLowerCase().includes(codeFilter)) &&
    (!values.createdDate || demoCreatedDate === values.createdDate) &&
    (!createdFrom || demoCreatedDate >= createdFrom) &&
    (!createdThrough || demoCreatedDate <= createdThrough) &&
    (!values.createdDateTime || demoCreatedDateTime === values.createdDateTime) &&
    (values.missingSpecification === undefined || (values.missingSpecification ? product.specification === '—' : product.specification !== '—')) &&
    (!normalizedKeyword || [product.name, product.code, product.specification].some((value) => value.toLocaleLowerCase().includes(normalizedKeyword))),
  );
  const sorted = [...filtered];
  if (sort.length) {
    sorted.sort((left, right) => {
      for (const item of [...sort].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))) {
        const comparison = compareProductValues(left[item.fieldKey as keyof DemoProduct], right[item.fieldKey as keyof DemoProduct]);
        if (comparison) return item.direction === 'ascend' ? comparison : -comparison;
      }
      return 0;
    });
  }
  return sorted;
}

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function getProductColumnValue(product: DemoProduct, dataIndex: string | readonly (string | number)[] | undefined, fallbackKey: string): unknown {
  const path = dataIndex ?? fallbackKey;
  if (!Array.isArray(path)) return product[path as keyof DemoProduct];
  return path.reduce<unknown>((value, segment) => {
    if (value === null || value === undefined || typeof value !== 'object') return undefined;
    return (value as Record<string | number, unknown>)[segment];
  }, product);
}

const controlledDraftSchema: ProductListSchema = {
  id: 'product-controlled-query-draft',
  schemaVersion: 'product-list-v1',
  layout: 'embedded',
  rowKey: 'id',
  fields: tableFields,
  query: {
    mode: 'advanced',
    ariaLabel: '受控查询草稿筛选',
    fields: ['nestedCategory', 'nestedUnit', 'nestedLeaf', 'nestedPinned'],
    groups: [{ key: 'criteria', label: '嵌套条件' }],
    searchable: true,
    drawerWidth: 560,
    columns: { default: 2 },
  },
  table: { ariaLabel: '产品查询草稿结果', rowIndex: true, tableLayout: 'fixed', scroll: { x: 1040 } },
  pagination: { mode: 'none' },
};

const controlledDraftOptionSources: Readonly<Record<string, ListOptionSource<ProductFilters>>> = {
  'product-units': async () => ({ items: unitOptions }),
};

function ControlledQueryDraftPreview() {
  const workbenchRef = useRef<ListWorkbenchHandle<ProductFilters> | null>(null);
  const [value, setValue] = useState<ListRequestParams<ProductFilters>>({
    applied: {
      values: { criteria: { category: 'raw', unit: '米', material: '304', pinned: '保留值' } },
      fixedContext: {},
      scopes: {},
      sort: [],
    },
    pagination: { mode: 'none' },
  });
  const queryController = useMemo(() => ({ value, onChange: (next: ListRequestParams<ProductFilters>) => setValue(next) }), [value]);

  return (
    <SectionCard title="受控查询草稿回归">
      <Space wrap style={{ marginBottom: 12 }}>
        <Button onClick={() => workbenchRef.current?.focusFilter('nestedLeaf')}>定位嵌套规格</Button>
        <Button onClick={() => setValue((current) => ({
          ...current,
          applied: { ...current.applied, values: { ...current.applied.values, criteria: { ...current.applied.values.criteria } } },
        }))}>重建同值查询对象</Button>
      </Space>
      <ProTableSun<DemoProduct, ProductFilters, unknown, ProductSchemaKey, ProductFilterPaths, ProductListCapabilities, ProductActionKey>
        ref={workbenchRef}
        schema={controlledDraftSchema}
        dataSource={seedProducts}
        total={seedProducts.length}
        queryController={queryController}
        optionSources={controlledDraftOptionSources}
      />
    </SectionCard>
  );
}

export function ProTableSunPage() {
  const { message, modal } = AntdApp.useApp();
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('category');
  const [lightFilterCount, setLightFilterCount] = useState(7);
  const [lightFilterWidth, setLightFilterWidth] = useState<'wide' | 'medium' | 'narrow'>('wide');
  const [stateScenario, setStateScenario] = useState<DemoStateScenario>('normal');
  const [fillRowsMode, setFillRowsMode] = useState<'many' | 'one' | 'empty'>('many');
  const [abortedRequestCount, setAbortedRequestCount] = useState(0);
  const [failNextRequest, setFailNextRequest] = useState(false);
  const emptyStaleInitialQueryKeyRef = useRef<string | undefined>(undefined);
  const [failNextCursorRequest, setFailNextCursorRequest] = useState(false);
  const [abortedOptionRequestCount, setAbortedOptionRequestCount] = useState(0);
  const [cursorShowSizeChanger, setCursorShowSizeChanger] = useState(true);
  const [products, setProducts] = useState(seedProducts);
  const [priceVisible, setPriceVisible] = useState(true);
  const priceVisibleRef = useRef(true);
  const [views, setViews] = useState(initialViews);
  const [activeViewId, setActiveViewId] = useState<string | undefined>('enabled-products');
  const [preferences, setPreferences] = useState<ListPreferenceState>({
    pageSize: 5,
    density: 'middle',
    columns: [
      { fieldKey: 'code', fixed: false },
      { fieldKey: 'price', width: 220 },
    ],
  });
  const [selectedKeys, setSelectedKeys] = useState<Key[]>([]);
  const [bulkSelection, setBulkSelection] = useState<BulkSelection<Key>>({ mode: 'explicit', keys: [] });
  const [appliedSelectionQuery, setAppliedSelectionQuery] = useState<ListRequestParams<ProductFilters>['applied']>();
  const [fixedContextParent, setFixedContextParent] = useState<'parent-a' | 'parent-b'>('parent-a');
  const [lastQueryTransition, setLastQueryTransition] = useState('等待首次查询');
  const [lastSavedSortSummary, setLastSavedSortSummary] = useState('尚未保存');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [form] = Form.useForm<Omit<DemoProduct, 'id'>>();
  const workbenchRef = useRef<ListWorkbenchHandle<ProductFilters> | null>(null);

  const isComplex = layoutMode === 'complex';
  const isRowActionVisibility = stateScenario === 'row-action-visibility';
  const isCustomActionColumn = stateScenario === 'custom-action-column';
  const isEmptyStaleError = stateScenario === 'empty-stale-error';
  const isCrossPageSelection = stateScenario === 'cross-page-selection';
  const isAllMatchingSelection = stateScenario === 'all-matching-selection';
  const isPermissionBlocked = stateScenario === 'permission-blocked';
  const isRetryDisabled = stateScenario === 'error-retry-disabled';
  const isNoPaginationExport = stateScenario === 'no-pagination-export';
  const isTreeExpanded = stateScenario === 'tree-expanded';
  const isSingleSortMode = stateScenario === 'single-sort';
  const showCategoryScopes = !isTreeExpanded && (layoutMode === 'category' || isComplex || stateScenario === 'filter-contract');
  const showStatusScope = !isTreeExpanded && (showCategoryScopes || layoutMode === 'light');
  const queryFields = useMemo<Array<keyof ProductFilters>>(() => {
    if (layoutMode === 'light') {
      return (['unit', 'code', 'missingSpecification', 'nestedCategory', 'nestedUnit', 'nestedLeaf', 'nestedPinned'] as const).slice(0, lightFilterCount);
    }
    if (stateScenario === 'scope-only') return [];
    if (stateScenario === 'filter-contract') {
      return [
        'unit', 'code', 'missingSpecification', 'nestedCategory', 'nestedUnit',
        'nestedLeaf', 'nestedPinned', 'createdDate', 'createdDateRange', 'createdDateTime',
      ];
    }
    return ['unit', 'code', 'missingSpecification'];
  }, [layoutMode, lightFilterCount, stateScenario]);
  const schemaFields = useMemo<ProductSummarySchema['fields']>(() => {
    const fields = tableFields.map((field) => {
      const withRenderer = isComplex && field.key === 'name'
        ? { ...field, table: { ...field.table, rendererKey: 'product-name-cell' } }
        : isComplex && field.key === 'price'
          ? { ...field, table: { ...field.table, rendererKey: 'product-price-cell' } }
          : field;
      const lightConfiguredField = layoutMode === 'light' && withRenderer.filter
        ? {
            ...withRenderer,
            filter: {
              ...withRenderer.filter,
              surface: field.key === 'nestedPinned' ? 'advanced' as const : 'quick' as const,
              frequency: field.key === 'unit' || field.key === 'nestedCategory' ? 'high' as const : field.key === 'nestedPinned' || field.key === 'nestedLeaf' ? 'low' as const : 'medium' as const,
            },
          }
        : withRenderer;
      if (isRowActionVisibility && (lightConfiguredField.key === 'name' || lightConfiguredField.key === 'code')) {
        return { ...lightConfiguredField, table: { ...lightConfiguredField.table, fixed: undefined } };
      }
      if (stateScenario !== 'validation' || field.key !== 'code') return lightConfiguredField;
      return {
        ...lightConfiguredField,
        filter: {
          ...lightConfiguredField.filter,
          rules: [{ required: true, message: '请输入产品编码后再查询' }],
        },
      };
    });
    if (stateScenario === 'filter-contract') {
      const createdDateRange: ProductSummarySchema['fields'][number] = {
        key: 'createdDateRange',
        title: '建档日期',
        filter: {
          control: 'dateRange',
          groupKey: 'dates',
          surface: 'advanced',
          dependencies: ['createdDate'],
          clearOnDependencyChange: true,
          formatValueLabel: (value) => value
            ?.map((date) => date.replace(/-(\d{2})-(\d{2})$/, '年$1月$2日'))
            .join(' 至 '),
          controlProps: {
            presets: [{ label: '2026年11月', value: ['2026-11-01', '2026-11-30'] }],
          },
        },
      };
      return [
        ...fields,
        {
          key: 'createdDate',
          title: '指定建档日期',
          filter: {
            control: 'date',
            groupKey: 'dates',
            surface: 'advanced',
            dependencies: ['createdDateRange'],
            clearOnDependencyChange: true,
          },
        },
        createdDateRange,
        { key: 'createdDateTime', title: '建档时间', filter: { control: 'dateTime', groupKey: 'dates', surface: 'advanced' } },
      ] as ProductSummarySchema['fields'];
    }
    return (isCustomActionColumn ? [
      ...fields,
      {
        key: 'actions',
        title: '操作',
        getValue: () => undefined,
        table: { kind: 'actions', exportable: false, rendererKey: 'product-actions' },
      },
    ] : fields) as ProductSummarySchema['fields'];
  }, [isComplex, isCustomActionColumn, isRowActionVisibility, layoutMode, stateScenario]);

  const optionSources = useMemo<Readonly<Record<string, ListOptionSource<ProductFilters>>>>(() => ({
    'product-units': async ({ search, cursor, signal }) => {
      const delay = search === '慢' ? 900 : 40;
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          signal.removeEventListener('abort', onAbort);
          resolve();
        };
        const onAbort = () => {
          setAbortedOptionRequestCount((count) => count + 1);
          finish();
        };
        const timer = window.setTimeout(finish, delay);
        signal.addEventListener('abort', onAbort, { once: true });
        if (signal.aborted) onAbort();
      });
      if (signal.aborted) {
        const error = new Error('候选项请求已取消');
        error.name = 'AbortError';
        throw error;
      }
      if (cursor) return { items: [{ label: '米（分页更新）', value: '米' }, { label: '个', value: '个' }] };
      if (search?.includes('更新')) return { items: [{ label: '米（更新）', value: '米' }, { label: '台（更新）', value: '台' }], nextCursor: 'units-next' };
      const items = search ? unitOptions.filter((option) => option.label.includes(search)) : unitOptions;
      return { items, nextCursor: 'units-next' };
    },
  }), []);
  const optionLabelResolvers = useMemo<Readonly<Record<string, ListOptionLabelResolver<ProductFilters>>>>(() => ({
    'product-units': async ({ selectedValues }) =>
      unitOptions.filter((option) => selectedValues.some((value) => Object.is(value, option.value))),
  }), []);

  const schema = useMemo<ProductSummarySchema>(() => ({
    id: `product-catalog-${layoutMode}-${stateScenario}${layoutMode === 'light' ? `-${lightFilterCount}` : ''}`,
    schemaVersion: 'product-list-v1',
    layout: 'embedded',
    height: 'content',
    rowKey: 'id',
    fields: schemaFields,
    ...(!isTreeExpanded ? { query: {
      mode: layoutMode === 'advanced' ? 'advanced' : 'hybrid',
      ariaLabel: '产品筛选',
      fields: queryFields,
      groups: [
        { key: 'basic', label: '基础信息' },
        { key: 'completeness', label: '资料完整度' },
        { key: 'criteria', label: '嵌套条件' },
        { key: 'dates', label: '建档时间' },
      ],
      keyword: stateScenario === 'quick-only' ? undefined : {
        ariaLabel: '搜索产品名称、编码或规格',
        placeholder: '产品名称、编码或规格',
      },
      searchable: { enabled: true, threshold: 3, placeholder: '搜索筛选字段' },
      resetScope: 'allQuery',
      initialValues: stateScenario === 'filter-contract'
        ? { ...baseFilters, criteria: { unit: '米', material: '304', pinned: '保留值' } }
        : baseFilters,
    } } : {}),
    scopes: {
      ...(showCategoryScopes ? {
        primaryTabs: {
          key: 'baseType',
          label: '产品分类',
          ariaLabel: '按产品分类筛选',
          defaultValue: 'all',
          ...(stateScenario === 'scope-only' ? { placement: 'toolbar' as const } : {}),
          ...(stateScenario === 'filter-contract' ? { clearFilterKeys: ['nestedCategory'] as const } : {}),
          persistence: 'view',
          items: baseTypeOptions,
        },
      } : {}),
      ...(showStatusScope ? {
        statusFilters: {
          key: 'status',
          label: '产品状态',
          ariaLabel: '按产品状态筛选',
          defaultValue: 'active',
          persistence: 'view',
          items: statusOptions,
        },
      } : {}),
      ...(isComplex ? {
        facet: {
          key: 'source',
          label: '供应来源',
          ariaLabel: '按供应来源筛选',
          placement: 'sidebar',
          searchable: true,
          selection: 'single' as const,
          defaultValue: 'all' as ProductSource,
          persistence: 'view' as const,
          defaultExpandedKeys: ['all'],
          items: [
            {
              key: 'all', label: sourceLabels.all, value: 'all',
              children: [
                { key: 'inHouse', label: sourceLabels.inHouse, value: 'inHouse', searchText: 'inHouse', description: 'inHouse' },
                { key: 'purchased', label: sourceLabels.purchased, value: 'purchased', searchText: 'purchased', description: 'purchased' },
              ],
            },
          ],
        },
      } : {}),
    },
    table: {
      ariaLabel: isComplex ? '复杂产品列表结果' : '产品列表结果',
      rowIndex: !isTreeExpanded,
      density: 'middle',
      stickyHeader: true,
      tableLayout: 'fixed',
      scroll: { x: 'max-content' },
      resizableColumns: isComplex,
      columnSettings: isComplex || layoutMode === 'light',
      columnState: { lockedKeys: isRowActionVisibility ? ['name', 'code'] : ['name'] },
      ...(isComplex ? {
        columnGroups: [
          { key: 'identity', title: '产品识别', fieldKeys: ['name', 'code', 'specification'] },
          { key: 'attributes', title: '产品属性', fieldKeys: ['unit', 'baseType', 'status', 'source'] },
          { key: 'pricing', title: '参考售价', fieldKeys: ['price'] },
        ],
        summary: {
          currentPage: {
            label: '当前页',
            fields: [
              { key: 'price-total', label: '售价合计', valueKey: 'price', aggregate: 'sum', format: 'currency', formatOptions: { currencyCode: 'CNY', precision: 2 }, visibleWhen: priceCapabilityVisible },
              { key: 'price-count', label: '有售价产品', valueKey: 'price', aggregate: 'count', format: 'number', visibleWhen: priceCapabilityVisible },
              { key: 'price-min', label: '最低售价', valueKey: 'price', aggregate: 'min', format: 'currency', formatOptions: { currencyCode: 'CNY', precision: 2 }, visibleWhen: priceCapabilityVisible },
            ],
          },
          result: {
            label: '筛选结果',
            fields: [
              { key: 'price-total', label: '售价合计', valueKey: 'priceTotal', format: 'currency', formatOptions: { currencyCode: 'CNY', precision: 2 }, visibleWhen: priceCapabilityVisible },
              { key: 'price-count', label: '有售价产品', valueKey: 'priceCount', format: 'number', visibleWhen: priceCapabilityVisible },
            ],
          },
        },
      } : {}),
      defaultSort: [{ fieldKey: 'code', direction: 'ascend', priority: 1 }],
      ...(isSingleSortMode ? { sortMode: 'single' as const } : {}),
      sortDirections: ['ascend', 'descend'],
      ...(isTreeExpanded ? { childrenColumnName: 'children', defaultExpandAllRows: true } : {}),
      ...(isComplex ? { rowClickActionKey: 'products.details' } : {}),
    },
    pagination: {
      mode: isNoPaginationExport || isTreeExpanded ? 'none' : 'offset',
      defaultPageSize: 5,
      pageSizeOptions: [5, 10, 20],
      position: 'bottom',
      showSizeChanger: true,
      showQuickJumper: true,
    },
    ...(isComplex ? {
      selection: {
        preserveAcrossPages: isCrossPageSelection || isAllMatchingSelection,
        retention: isCrossPageSelection ? 'preserve-valid' : 'clear-with-notice',
        ...(!isCrossPageSelection ? {
          batchActions: [
            { key: 'deactivate', actionKey: 'products.deactivate', label: '批量停用', danger: true, preparation: 'required', retryFailures: true, maxSelectedCount: 5, supportsAllMatching: isAllMatchingSelection },
          ],
        } : {}),
      },
      ...(!isCustomActionColumn ? { rowActions: {
        overflowLabel: '更多操作',
        getActions: (product) => {
          const edit = { key: 'edit', actionKey: 'products.edit', label: '编辑' } as const;
          const viewCode = { key: 'copy-code', actionKey: 'products.copy-code', label: '查看编码' } as const;
          if (isRowActionVisibility) {
            if (product.status === 'inactive') return [];
            if (product.baseType === 'raw') return [edit];
            if (product.baseType === 'semi') {
              return [{ ...viewCode, disabled: true, disabledReason: '编码维护中。' }];
            }
            return [viewCode];
          }
          return [edit, viewCode, { key: 'delete', actionKey: 'products.delete', label: '删除', tone: 'danger' }];
        },
      } } : {}),
    } : {}),
    toolbar: {
      controls: ['refresh', 'density', ...(isComplex || layoutMode === 'light' ? ['columnSettings'] as const : []), ...(isComplex ? ['fullscreen'] as const : [])],
      primary: { key: 'create', actionKey: 'products.create', label: '新增', iconKey: 'plus' },
      ...(layoutMode === 'category' || isComplex ? {
        secondary: [
          { key: 'dictionary', actionKey: 'products.dictionary', label: '分类与单位字典' },
          ...(isComplex ? [{
            key: 'price-visibility',
            actionKey: 'products.toggle-price-visibility' as const,
            label: priceVisible ? '隐藏金额' : '显示金额',
            iconKey: priceVisible ? ('eye' as const) : ('eye-invisible' as const),
            labelMode: 'icon-only' as const,
          }] : []),
        ],
      } : {}),
      ...(isComplex ? {
        export: {
          actionKey: 'products.export',
          label: '导出',
          labelMode: 'icon-only',
          scope: isCrossPageSelection ? 'selected-rows' as const : 'current-query' as const,
          columns: 'visible' as const,
        },
        overflow: [
          {
            key: 'export-detail',
            actionKey: 'products.export-detail',
            label: '导出明细（含价格）',
          },
        ],
      } : {}),
    },
    ...(isComplex ? {
      views: {
        enabled: true,
        mode: 'system-and-personal' as const,
        snapshot: isNoPaginationExport
          ? ['scope', 'filters', 'keyword', 'sort', 'columns', 'density'] as const
          : ['scope', 'filters', 'keyword', 'sort', 'columns', 'density', 'pageSize'] as const,
      },
    } : {}),
    states: {
      loading: { label: '正在加载产品' },
      requestError: {
        title: '产品列表加载失败',
        retryLabel: '重试',
        ...(['error', 'error-retry-disabled'].includes(stateScenario) ? { retryActionKey: 'products.retry' } : {}),
      },
      staleResult: { label: '当前保留的是上一次成功加载的结果。', refreshActionKey: 'products.retry' },
      empty: {
        'no-data': { kind: 'no-data', title: '暂无产品', actionKey: 'products.create', actionLabel: '新增产品' },
        'no-match': { kind: 'no-match', title: '没有符合条件的产品' },
        'not-configured': { kind: 'not-configured', title: '产品目录尚未配置', description: '先维护分类与单位字典，再导入产品。', actionKey: 'products.dictionary', actionLabel: '维护产品字典' },
      },
    },
  }), [isComplex, isCrossPageSelection, isAllMatchingSelection, isNoPaginationExport, isRowActionVisibility, layoutMode, priceVisible, queryFields, schemaFields, showCategoryScopes, showStatusScope, stateScenario]);

  const requestProducts = async (
    params: ListRequestParams<ProductFilters>,
    { signal }: { signal: AbortSignal },
  ): Promise<ListRequestResult<DemoProduct, ProductListSummary, ProductListCapabilities>> => {
    if (isEmptyStaleError) {
      const queryKey = JSON.stringify({
        values: params.applied.values,
        keyword: params.applied.keyword,
        scopes: params.applied.scopes,
        sort: params.applied.sort,
        pagination: params.pagination,
      });
      const initialQueryKey = emptyStaleInitialQueryKeyRef.current;
      if (initialQueryKey === undefined) {
        emptyStaleInitialQueryKeyRef.current = queryKey;
      }
      if (queryKey !== emptyStaleInitialQueryKeyRef.current) throw new Error('目录示例模拟关键词查询失败。');
      return {
        data: [], total: 0, summary: { priceTotal: 0, priceCount: 0 },
        capabilities: { priceVisible: priceVisibleRef.current }, success: true,
        emptyScope: [{ key: 'createdDateRange', label: '建档日期', value: '2026-12-01 至 2026-12-02' }],
      };
    }
    if ((stateScenario === 'error' || isRetryDisabled) && failNextRequest) {
      setFailNextRequest(false);
      throw new Error('目录示例模拟请求失败；点击重试可重新发起。');
    }
    if (stateScenario === 'empty') return { data: [], total: 0, summary: { priceTotal: 0, priceCount: 0 }, capabilities: { priceVisible: priceVisibleRef.current }, success: true };
    if (stateScenario === 'not-configured') return { data: [], total: 0, capabilities: { priceVisible: priceVisibleRef.current }, success: true, emptyKind: 'not-configured' };
    if (stateScenario === 'slow') {
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          signal.removeEventListener('abort', onAbort);
          resolve();
        };
        const onAbort = () => {
          setAbortedRequestCount((count) => count + 1);
          finish();
        };
        const timer = window.setTimeout(finish, 1000);
        signal.addEventListener('abort', onAbort, { once: true });
        if (signal.aborted) onAbort();
      });
      if (signal.aborted) {
        const error = new Error('请求已取消');
        error.name = 'AbortError';
        throw error;
      }
    }
    if (isTreeExpanded) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 250));
      if (signal.aborted) {
        const error = new Error('树形目录请求已取消');
        error.name = 'AbortError';
        throw error;
      }
      const data = buildDemoProductTree(seedProducts);
      return { data, total: data.length, capabilities: { priceVisible: priceVisibleRef.current }, success: true };
    }
    const sorted = filterProductsForQuery(products, params.applied);
    const prices = sorted.flatMap((product) => {
      const price = parseDemoPrice(product.price);
      return price === undefined ? [] : [price];
    });
    const summary = {
      priceTotal: prices.reduce((total, price) => total + price, 0),
      priceCount: prices.length,
    };

    if (params.pagination.mode === 'none') return { data: sorted, total: sorted.length, summary, capabilities: { priceVisible: priceVisibleRef.current }, success: true };
    const page = params.pagination.mode === 'offset' ? params.pagination.current : 1;
    const pageSize = params.pagination.pageSize;
    const offset = (page - 1) * pageSize;
    return { data: sorted.slice(offset, offset + pageSize), total: sorted.length, summary, capabilities: { priceVisible: priceVisibleRef.current }, success: true };
  };

  const viewController: SavedViewController<ProductFilters> | undefined = isComplex ? {
    items: views,
    activeId: activeViewId,
    columnWidths: stateScenario === 'device-column-widths' ? 'device' : undefined,
    onApply: async (id, { signal }) => {
      if (stateScenario === 'view-race') {
        // Resolve after cancellation so the workbench must ignore this stale host completion.
        await new Promise<void>((resolve) => window.setTimeout(resolve, 2500));
      }
      if (signal.aborted) return;
      setActiveViewId(id);
    },
    onSave: async (input) => {
      if (stateScenario === 'single-sort') {
        const savedSort = input.snapshot.sort ?? [];
        setLastSavedSortSummary(`${savedSort.length} 项：${savedSort.map((item) => `${item.fieldKey}:${item.direction}`).join('，') || '无'}`);
      }
      if (stateScenario === 'view-conflict' && input.id) {
        const current = views.find((view) => view.id === input.id);
        return {
          status: 'conflict',
          currentVersion: current ? current.version + 1 : undefined,
          message: '此视图已在另一个会话中更新。当前筛选和列设置已保留，请刷新视图后重试。',
        };
      }
      if (input.id) {
        const current = views.find((view) => view.id === input.id);
        if (!current) return { status: 'rejected', message: '视图不存在，请刷新后重试。' };
        if (input.expectedVersion !== current.version) {
          return { status: 'conflict', currentVersion: current.version, message: '视图已更新，当前查询状态已保留。' };
        }
        const updated = { ...current, name: input.name, snapshot: input.snapshot, version: current.version + 1 };
        setViews((items) => items.map((view) => view.id === updated.id ? updated : view));
        return { status: 'success', record: updated };
      }
      const record = makeView(`personal-${Date.now()}`, input.name, 'personal', input.snapshot);
      setViews((items) => [...items, record]);
      setActiveViewId(record.id);
      return { status: 'success', record };
    },
    onRename: async ({ id, name, expectedVersion }) => {
      const current = views.find((view) => view.id === id);
      if (!current) return { status: 'rejected', message: '视图不存在，请刷新后重试。' };
      if (current.version !== expectedVersion) {
        return { status: 'conflict', currentVersion: current.version, message: '视图已更新，当前内容已保留。' };
      }
      const record = { ...current, name, version: current.version + 1 };
      setViews((items) => items.map((view) => view.id === id ? record : view));
      return { status: 'success', record };
    },
    onDelete: async ({ id, expectedVersion }) => {
      const current = views.find((view) => view.id === id);
      if (!current) return { status: 'rejected', message: '视图不存在，请刷新后重试。' };
      if (current.version !== expectedVersion) {
        return { status: 'conflict', currentVersion: current.version, message: '视图已更新，删除未执行。' };
      }
      if (activeViewId === id) return { status: 'rejected', message: '请先切换到其他视图，再删除当前视图。' };
      setViews((items) => items.filter((view) => view.id !== id));
      return { status: 'success' };
    },
    onSetDefault: async ({ id, expectedVersion }) => {
      const current = views.find((view) => view.id === id);
      if (!current) return { status: 'rejected', message: '视图不存在，请刷新后重试。' };
      if (current.version !== expectedVersion) {
        return { status: 'conflict', currentVersion: current.version, message: '视图已更新，默认设置未变更。' };
      }
      const record = { ...current, isDefault: true, version: current.version + 1 };
      setViews((items) => items.map((view) => ({ ...view, isDefault: view.id === id })));
      return { status: 'success', record };
    },
    onReorder: async (ids) => {
      const currentIds = views.map((view) => view.id);
      const requestedIds = new Set(ids);
      if (ids.length !== currentIds.length || requestedIds.size !== ids.length || currentIds.some((id) => !requestedIds.has(id))) {
        throw new Error('视图列表已更新，排序未保存。');
      }
      const byId = new Map(views.map((view) => [view.id, view]));
      setViews(ids.map((id) => byId.get(id)!));
    },
  } : undefined;

  const selectionController = useMemo(() => ({
    selectedRowKeys: selectedKeys,
    summary: <Typography.Text>已选产品 {products.filter((product) => selectedKeys.some((key) => String(key) === product.id)).length} 种</Typography.Text>,
    selectedRows: products.filter((product) => selectedKeys.some((key) => String(key) === product.id)),
    selectedRowsCoverage: 'all-selected' as const,
    ...(isCrossPageSelection && appliedSelectionQuery ? {
      onSelectAllMatching: () => setSelectedKeys(filterProductsForQuery(products, appliedSelectionQuery).map((product) => product.id)),
      allMatchingSelected: filterProductsForQuery(products, appliedSelectionQuery).every((product) => selectedKeys.includes(product.id)),
    } : {}),
    onChange: (next: { selectedRowKeys: readonly Key[] }) => setSelectedKeys([...next.selectedRowKeys]),
    onInvalidated: (keys: readonly Key[]) => setSelectedKeys((current) => current.filter((key) => !keys.includes(key))),
    ...(isAllMatchingSelection ? {
      bulkSelection,
      onBulkSelectionChange: setBulkSelection,
      matchingSelection: appliedSelectionQuery ? {
        queryKey: demoSelectionQueryKey(appliedSelectionQuery),
        selectableCount: filterProductsForQuery(products, appliedSelectionQuery).length,
      } : undefined,
    } : {}),
  }), [appliedSelectionQuery, bulkSelection, isAllMatchingSelection, isCrossPageSelection, products, selectedKeys]);

  const preferencesController = {
    value: preferences,
    onChange: (next: Partial<ListPreferenceState>) => setPreferences((current) => ({ ...current, ...next })),
  };

  const actionAvailability = {
    'products.create': { visible: !isPermissionBlocked },
    'products.dictionary': {
      visible: true,
      disabled: isPermissionBlocked,
      ...(isPermissionBlocked ? { disabledReason: '当前账号没有维护字典的权限。' } : {}),
    },
    'products.toggle-price-visibility': { visible: true },
    'products.export': {
      visible: true,
      disabled: isPermissionBlocked,
      ...(isPermissionBlocked ? { disabledReason: '当前账号没有导出权限。' } : {}),
    },
    'products.export-detail': {
      visible: true,
      disabled: isPermissionBlocked,
      ...(isPermissionBlocked ? { disabledReason: '当前账号没有导出权限。' } : {}),
    },
    'products.retry': {
      visible: !isEmptyStaleError,
      disabled: isRetryDisabled,
      ...(isRetryDisabled ? { disabledReason: '当前账号暂时不能重试列表请求。' } : {}),
    },
    'products.deactivate': { visible: true },
    'products.edit': {
      visible: !isRowActionVisibility,
      disabled: isPermissionBlocked,
      ...(isPermissionBlocked ? { disabledReason: '当前账号没有编辑权限。' } : {}),
    },
    'products.copy-code': { visible: true },
    'products.details': {
      visible: true,
      disabled: isPermissionBlocked,
      ...(isPermissionBlocked ? { disabledReason: '当前账号不能查看产品详情。' } : {}),
    },
    'products.delete': { visible: !isPermissionBlocked },
  } satisfies Partial<Record<ProductActionKey, ListActionAvailability>>;

  const openEditor = (product?: DemoProduct) => {
    setEditingId(product?.id);
    form.setFieldsValue(product
      ? {
          name: product.name,
          code: product.code,
          baseType: product.baseType,
          specification: product.specification === '—' ? '' : product.specification,
          unit: product.unit,
          status: product.status,
          source: product.source,
          price: product.price,
        }
      : {
          name: '',
          code: '',
          baseType: 'finished',
          specification: '',
          unit: '个',
          status: 'active',
          source: 'inHouse',
          price: 0,
        });
    setEditorOpen(true);
  };

  const saveProduct = async (values: Omit<DemoProduct, 'id'>) => {
    const product = { ...values, specification: values.specification || '—' };
    if (editingId) {
      setProducts((current) => current.map((item) => item.id === editingId ? { ...product, id: editingId } : item));
      message.success('产品已更新');
    } else {
      setProducts((current) => [{ ...product, id: `p-${Date.now()}` }, ...current]);
      message.success('产品已新增');
    }
    setEditorOpen(false);
    setEditingId(undefined);
    form.resetFields();
    window.setTimeout(() => void workbenchRef.current?.refresh(), 0);
  };

  const handleRowAction = (actionKey: ProductActionKey, product: DemoProduct) => {
    if (actionKey === 'products.edit') {
      openEditor(product);
      return;
    }
    if (actionKey === 'products.copy-code') {
      message.info(`产品编码：${product.code}`);
      return;
    }
    if (actionKey === 'products.details') {
      message.info(`规格：${product.specification}；单位：${product.unit}`);
      return;
    }
    if (actionKey === 'products.delete') {
      modal.confirm({
        title: `删除“${product.name}”？`,
        content: '删除后不能恢复。',
        okText: '删除',
        cancelText: '取消',
        okButtonProps: { danger: true },
        onOk: () => {
          setProducts((current) => current.filter((item) => item.id !== product.id));
          setSelectedKeys((current) => current.filter((key) => key !== product.id));
          window.setTimeout(() => void workbenchRef.current?.refresh(), 0);
        },
      });
    }
  };

  const handleBatchAction = (actionKey: ProductActionKey, context: BatchActionContext<DemoProduct, ProductFilters>) => {
    if (actionKey !== 'products.deactivate') return { status: 'rejected' as const, message: '未知的批量动作。' };
    const resolvedKeys = resolveDemoSelection(context.selection, context.applied, products);
    const token = context.preparation?.opaqueToken as {
      actionKey?: string;
      attempt?: 'initial' | 'retry-failures';
      selectedRowKeys?: readonly Key[];
    } | undefined;
    const tokenMatchesSelection = token?.selectedRowKeys?.length === resolvedKeys.length &&
      token.selectedRowKeys.every((key, index) => Object.is(key, resolvedKeys[index]));
    if (!token || token.actionKey !== actionKey || token.attempt !== context.attempt || !tokenMatchesSelection) {
      return { status: 'rejected' as const, message: '预检结果与当前操作不一致，请重新预检。' };
    }
    if (stateScenario === 'batch-partial' && context.attempt === 'initial') {
      const [first, ...rest] = resolvedKeys;
      if (first !== undefined) {
        const succeededKey = String(first);
        setProducts((current) => current.map((product) => product.id === succeededKey ? { ...product, status: 'inactive' } : product));
      }
      return {
        status: 'partial' as const,
        message: '目录示例模拟逐项失败，失败项仍保留，可单独重试。',
        items: [
          ...(first === undefined ? [] : [{ rowKey: first, outcome: 'succeeded' as const, message: '已停用。' }]),
          ...rest.map((rowKey, index) => ({
            rowKey,
            outcome: index === 0 ? 'failed' as const : 'skipped' as const,
            message: index === 0 ? '模拟服务暂时不可用。' : '前置项未完成，已跳过。',
            retryable: index === 0,
          })),
        ],
      };
    }
    const selected = new Set(resolvedKeys.map(String));
    setProducts((current) => current.map((product) => selected.has(product.id) ? { ...product, status: 'inactive' } : product));
    message.success(`已批量停用 ${selected.size} 个产品`);
    return { status: 'completed' as const, message: `已停用 ${selected.size} 个产品。` };
  };

  const sceneOptions = [
    { value: 'light', label: '筛选栅格' },
    { value: 'category', label: '分类与状态' },
    { value: 'complex', label: '复杂视图' },
    { value: 'advanced', label: '高级筛选' },
  ];
  const stateScenarioOptions = [
    { value: 'normal', label: '正常列表' },
    { value: 'tree-expanded', label: '树形行默认全展开' },
    { value: 'scope-only', label: '仅范围筛选（含视图）' },
    { value: 'single-sort', label: '单列排序与视图规范化' },
    { value: 'empty', label: '无记录' },
    { value: 'empty-stale-error', label: '空结果后查询失败' },
    { value: 'row-action-visibility', label: '行操作按结果显示' },
    { value: 'custom-action-column', label: '自定义操作列' },
    { value: 'not-configured', label: '尚未配置' },
    { value: 'error', label: '请求失败' },
    { value: 'error-retry-disabled', label: '无权限重试' },
    { value: 'permission-blocked', label: '权限受限' },
    { value: 'cross-page-selection', label: '跨页选择与导出' },
    { value: 'all-matching-selection', label: '选择全部筛选结果' },
    { value: 'filter-contract', label: '嵌套筛选契约' },
    { value: 'no-pagination-export', label: '无分页全量导出' },
    { value: 'slow', label: '慢请求与取消' },
    { value: 'quick-only', label: '仅快捷筛选' },
    { value: 'validation', label: '筛选校验' },
    { value: 'filter-cancel', label: '筛选取消' },
    { value: 'batch-partial', label: '批量部分失败' },
    { value: 'view-conflict', label: '视图保存冲突' },
    { value: 'view-race', label: '视图应用竞态' },
    { value: 'device-column-widths', label: '本机列宽与个人视图' },
  ];
  const stateScenarioHint: Record<DemoStateScenario, string> = {
    normal: '展示常规列表；下拉选择其他状态可检查请求、筛选和操作反馈。',
    'tree-expanded': '展示按产品大类分组的树形行；异步请求返回后全部展开，之后仍可逐级收起。',
    'scope-only': '产品分类位于右侧操作组开头。切换产品分类或状态会立即更新结果。',
    'single-sort': '单列模式优先保留测试视图中优先级最高的排序；切换表头后只保留一列，保存视图也只写入这一项。',
    empty: '请求返回普通空数据，可检查空态占位内容与表格下方的通栏底线，也可继续用关键词搜索检查“筛选无结果”状态。',
    'empty-stale-error': '空结果显示本次请求使用的建档日期。输入不同关键词并查询后检查过期结果提示和重试权限。',
    'row-action-visibility': '切换「已停用」查看整页无动作；用「原材料」查看权限隐藏，用「半成品」查看禁用项，用「成品」查看可用项。',
    'custom-action-column': '业务字段只标记 kind: actions；组件统一将“操作”列固定在最右侧 48px，忽略 schema、视图和本地保存的列宽。',
    'not-configured': '请求明确标记上游配置缺失；空态动作由宿主 action handler 执行。',
    error: '首个请求模拟失败；错误动作由宿主 onAction 再调用列表刷新。',
    'error-retry-disabled': '首个请求模拟失败；宿主禁用重试并提供原因，组件不会改走内部刷新。',
    'permission-blocked': '隐藏无权限动作，禁用的工具栏、行操作和导出说明原因；行点击支持键盘且受权限阻止。',
    'cross-page-selection': '选中一页记录后翻页再选；导出使用宿主声明的完整跨页 key/row 快照。',
    'all-matching-selection': '全选本页后选择全部筛选结果，翻页取消记录，再执行批量停用预检。',
    'filter-contract': `筛选抽屉顶部导航会随字段滚动更新选中分组。移除「嵌套分类」标签可同时清除嵌套单位与规格，保留「保留的嵌套值」。已取消候选请求 ${abortedOptionRequestCount} 次。受控本地列表可检查同值查询对象重建后的草稿。`,
    'no-pagination-export': '列表使用 mode=none 返回完整查询结果，不显示分页；导出快照不含分页状态。',
    slow: `请求延迟 1 秒；切换分类或状态会取消上一个请求。已取消 ${abortedRequestCount} 次。`,
    'quick-only': '选择单位或输入产品编码，停顿后列表自动更新。缩小容器可将字段移入筛选抽屉。',
    validation: '在筛选抽屉清空产品编码并点击“应用”，检查必填提示和首错聚焦。',
    'filter-cancel': '在筛选抽屉修改产品编码或点击“重置”，再点“取消”，应保留原条件和列表结果。',
    'batch-partial': '选中至少三行并执行“批量停用”，查看逐项结果，再重试失败项。',
    'view-conflict': '切换到个人视图、修改筛选后点“保存”，检查并发冲突提示与状态保留。',
    'view-race': '选择“停用复核”后，在宿主视图回调延迟的 2.5 秒内切换状态并翻到第 2 页；新筛选完成后，旧回调迟到返回也不得恢复旧查询或错误状态。',
    'device-column-widths': '在“成品核对”调整列宽，再切换视图或刷新，检查当前浏览器是否记住列宽。',
  };
  const changeStateScenario = (next: DemoStateScenario) => {
    const needsComplexLayout = ['scope-only', 'slow', 'batch-partial', 'view-conflict', 'view-race', 'permission-blocked', 'cross-page-selection', 'all-matching-selection', 'no-pagination-export', 'single-sort', 'row-action-visibility', 'custom-action-column', 'empty-stale-error', 'device-column-widths'].includes(next);
    const targetLayout: LayoutMode = next === 'quick-only' ? 'light'
      : ['filter-contract', 'validation', 'filter-cancel'].includes(next) ? 'advanced'
      : next === 'tree-expanded' ? 'category' : needsComplexLayout ? 'complex' : layoutMode;
    if (next === 'quick-only') setLightFilterCount(2);
    if (targetLayout !== layoutMode) setLayoutMode(targetLayout);
    if (next === 'empty-stale-error' || stateScenario === 'empty-stale-error') emptyStaleInitialQueryKeyRef.current = undefined;
    if (next === 'error' || next === 'error-retry-disabled') setFailNextRequest(true);
    if (next === 'filter-contract') setFixedContextParent('parent-a');
    if (next === 'cross-page-selection') setSelectedKeys([]);
    setBulkSelection({ mode: 'explicit', keys: [] });
    if (next === 'single-sort') {
      setViews((current) => current.some((view) => view.id === singleSortFixture.id) ? current : [...current, singleSortFixture]);
      setActiveViewId('enabled-products');
      setLastSavedSortSummary('尚未保存');
    } else if (isSingleSortMode) {
      setViews((current) => current.filter((view) => view.id !== singleSortFixture.id));
      setActiveViewId('enabled-products');
    }
    if (next === 'no-pagination-export' || next === 'row-action-visibility') {
      setActiveViewId('all-products');
      setSelectedKeys([]);
    }
    setStateScenario(next);
  };

  const fillSchema: ListSchema<DemoProduct, Record<never, never>> = {
    id: 'product-fill-demo',
    schemaVersion: 'product-fill-v1',
    layout: 'embedded',
    height: 'fill',
    rowKey: 'id',
    fields: tableFields.filter((field) => field.key !== 'missingSpecification') as ListSchema<DemoProduct, Record<never, never>>['fields'],
    dynamicFieldSets: [{
      key: 'catalog-custom',
      schemaVersion: 1,
      fields: [{
        key: 'dynamic:catalog-custom:reference',
        title: '自定义·参考编码',
        getValue: (row) => row.code,
        table: { width: 160, ellipsis: true },
      }],
    }],
    table: {
      ariaLabel: '产品填充布局结果',
      rowIndex: true,
      stickyHeader: true,
      tableLayout: 'fixed',
      resizableColumns: true,
      columnSettings: true,
      scroll: { x: 'max-content' },
    },
    pagination: { mode: 'offset', defaultPageSize: 5, showSizeChanger: false },
    states: { empty: { 'no-data': { kind: 'no-data', title: '暂无产品' } } },
  };
  const fillRows = fillRowsMode === 'empty'
    ? []
    : fillRowsMode === 'one'
      ? products.slice(0, 1)
      : products;

  const cursorSchema: ListSchema<DemoProduct, Record<never, never>> = {
    id: 'product-cursor-demo',
    schemaVersion: 'product-cursor-v1',
    layout: 'embedded',
    rowKey: 'id',
    fields: tableFields.filter((field) => field.key !== 'missingSpecification') as ListSchema<DemoProduct, Record<never, never>>['fields'],
    table: { ariaLabel: '产品游标分页结果', rowIndex: true, stickyHeader: true, tableLayout: 'fixed', scroll: { x: 980 } },
    pagination: { mode: 'cursor', defaultPageSize: 5, pageSizeOptions: [5, 10], showSizeChanger: cursorShowSizeChanger },
    states: { requestError: { title: '游标页加载失败', retryLabel: '重试' } },
  };
  const firstRowToolbarSchema: ListSchema<DemoProduct, Record<never, never>> = {
    id: 'product-first-row-toolbar-demo',
    schemaVersion: 'product-first-row-toolbar-v1',
    layout: 'page',
    height: 'content',
    rowKey: 'id',
    fields: tableFields.filter((field) => field.key === 'code') as ListSchema<DemoProduct, Record<never, never>>['fields'],
    table: { ariaLabel: '页面级列表首行工具栏示例', columnSettings: true, scroll: { x: 240 } },
    toolbar: { controls: ['density'] },
    pagination: { mode: 'offset', defaultPageSize: 5, showSizeChanger: false },
    states: { empty: { 'no-data': { kind: 'no-data', title: '暂无产品' } } },
  };
  const requestCursorProducts = async (
    params: ListRequestParams<Record<never, never>>,
  ): Promise<ListRequestResult<DemoProduct>> => {
    if (params.pagination.mode !== 'cursor') return { data: [], success: true };
    const { cursor, pageSize } = params.pagination;
    if (failNextCursorRequest && cursor) {
      setFailNextCursorRequest(false);
      throw new Error('游标页模拟失败；重试应重放同一游标请求。');
    }
    const offset = cursor ? Number(cursor) : 0;
    const nextOffset = offset + pageSize;
    return {
      data: products.slice(offset, nextOffset),
      success: true,
      nextCursor: nextOffset < products.length ? String(nextOffset) : undefined,
      previousCursor: offset > 0 ? String(Math.max(0, offset - pageSize)) : undefined,
    };
  };

  return (
    <div className="sxw-docs-page-content sxw-crud-workbench-example">
      <SectionCard title="场景预览">
        <Space wrap align="center">
          <Typography.Text>列表场景</Typography.Text>
          <Segmented
            className="sxw-crud-workbench-example__scene-desktop"
            aria-label="切换列表场景示例"
            value={layoutMode}
            options={sceneOptions}
            onChange={(value) => setLayoutMode(value as LayoutMode)}
          />
          <Select
            className="sxw-crud-workbench-example__scene-mobile"
            aria-label="切换列表场景示例"
            value={layoutMode}
            options={sceneOptions}
            onChange={(value) => setLayoutMode(value as LayoutMode)}
          />
          <Typography.Text>验收状态</Typography.Text>
          <Select
            aria-label="切换列表状态验收示例"
            style={{ width: 180 }}
            value={stateScenario}
            options={stateScenarioOptions}
            onChange={(value) => changeStateScenario(value as DemoStateScenario)}
          />
        </Space>
        <Typography.Paragraph type="secondary" style={{ margin: '8px 0 0' }} aria-live="polite">
          {layoutMode === 'complex' && stateScenario === 'normal'
            ? '选择“待补规格”视图可查看有筛选角标的无边框入口。'
            : stateScenarioHint[stateScenario]}
        </Typography.Paragraph>
        {layoutMode === 'light' ? (
          <Space wrap size={12} style={{ marginBlockStart: 12 }}>
            <Typography.Text>筛选项数量</Typography.Text>
            <Select
              aria-label="切换筛选项数量"
              style={{ width: 150 }}
              value={lightFilterCount}
              options={[0, 1, 2, 3, 5, 7].map((count) => ({ label: count >= 6 ? '6 项以上' : `${count} 项`, value: count }))}
              onChange={(value) => setLightFilterCount(Number(value))}
            />
            <Typography.Text>栅格宽度</Typography.Text>
            <Segmented
              aria-label="切换筛选栅格宽度"
              value={lightFilterWidth}
              options={[{ label: '宽', value: 'wide' }, { label: '中', value: 'medium' }, { label: '窄', value: 'narrow' }]}
              onChange={(value) => setLightFilterWidth(value as 'wide' | 'medium' | 'narrow')}
            />
          </Space>
        ) : null}
      </SectionCard>

      {stateScenario === 'filter-contract' ? (
        <SectionCard title="宿主请求上下文">
          <Space wrap>
            <Typography.Text>当前父级：{fixedContextParent}</Typography.Text>
            <Button onClick={() => setFixedContextParent((current) => current === 'parent-a' ? 'parent-b' : 'parent-a')}>
              切换父级并回到第一页
            </Button>
            <Typography.Text>最近转换：{lastQueryTransition}</Typography.Text>
            <Typography.Text type="secondary">切换时保留筛选条件，请求 reason 为 refresh；取消候选请求 {abortedOptionRequestCount} 次。</Typography.Text>
          </Space>
        </SectionCard>
      ) : null}

      {isSingleSortMode ? (
        <SectionCard title="单列排序验收">
          <Space wrap>
            <Button onClick={() => setActiveViewId(singleSortFixture.id)}>应用包含两列排序的测试视图</Button>
            <Typography.Text>最近提交：{lastQueryTransition}</Typography.Text>
            <Typography.Text data-testid="saved-sort-snapshot">最近保存：{lastSavedSortSummary}</Typography.Text>
          </Space>
        </SectionCard>
      ) : null}

      <div className="sxw-crud-workbench-example__surface-host">
        <div
          className="sxw-crud-workbench-example__surface"
          style={layoutMode === 'light' ? {
            maxWidth: lightFilterWidth === 'wide' ? '100%' : lightFilterWidth === 'medium' ? 840 : 560,
          } : undefined}
        >
          <ProTableSun<DemoProduct, ProductFilters, ProductListSummary, ProductSchemaKey, ProductFilterPaths, ProductListCapabilities, ProductActionKey>
            ref={workbenchRef}
            schema={schema}
            toolbarLeadingContent={(
              <Segmented
                aria-label="产品列表展示方式"
                value={isTreeExpanded ? 'tree' : 'list'}
                options={[{ label: '列表', value: 'list' }, { label: '树形', value: 'tree' }]}
                onChange={(value) => changeStateScenario(value === 'tree' ? 'tree-expanded' : 'normal')}
              />
            )}
            request={requestProducts}
            renderers={createProductRenderers((row) => message.info(`查看产品 ${row.code}`))}
            initialQuery={{
              values: stateScenario === 'filter-contract'
                ? { ...baseFilters, criteria: { category: 'raw' } }
                : baseFilters,
              scopes: {
                ...(showCategoryScopes ? { baseType: 'all', status: isNoPaginationExport ? 'all' : 'active' } : {}),
                ...(isComplex ? { source: 'all' } : {}),
              },
            }}
            fixedContext={{ parentId: fixedContextParent }}
            optionSources={optionSources}
            optionLabelResolvers={optionLabelResolvers}
            getFilterPatch={(changed) => {
              if (changed.createdDateTime) return { createdDate: undefined, createdDateRange: undefined };
              if (changed.createdDate || changed.createdDateRange) return { createdDateTime: undefined };
              return undefined;
            }}
            onQueryChange={(next, source) => {
              setAppliedSelectionQuery(next.applied);
              setLastQueryTransition(`${source}；父级 ${String(next.applied.fixedContext.parentId ?? '无')}；筛选 ${JSON.stringify(next.applied.values)}；排序 ${JSON.stringify(next.applied.sort)}`);
            }}
            viewController={viewController}
            selectionController={isComplex ? selectionController : undefined}
            preferences={preferencesController}
            actionAvailability={actionAvailability}
            onAction={async (actionKey) => {
              if (actionKey === 'products.dictionary') message.info('分类与单位字典由宿主页面维护');
              if (actionKey === 'products.create') openEditor();
              if (actionKey === 'products.retry') await workbenchRef.current?.refresh();
            }}
            onToolbarAction={async (actionKey) => {
              if (actionKey === 'products.create') openEditor();
              else if (actionKey === 'products.dictionary') message.info('分类与单位字典由宿主页面维护');
              else if (actionKey === 'products.export-detail') message.info('目录示例展示明细导出入口；实际导出由宿主页面处理');
              else if (actionKey === 'products.toggle-price-visibility') {
                priceVisibleRef.current = !priceVisibleRef.current;
                setPriceVisible(priceVisibleRef.current);
                await workbenchRef.current?.refresh();
              }
            }}
            onRowAction={handleRowAction}
            onBatchAction={handleBatchAction}
            onPrepareBatchAction={async (actionKey, context) => {
              const selectedRowKeys = resolveDemoSelection(context.selection, context.applied, products);
              return {
                title: '批量停用预检',
                description: '请核对预检范围后确认；执行前仍会检查当前记录状态。',
                affectedCount: selectedRowKeys.length,
                items: selectedRowKeys.map((rowKey) => ({
                  rowKey,
                  label: `产品 ${String(rowKey)}`,
                  status: 'ready' as const,
                })),
                opaqueToken: { actionKey, attempt: context.attempt, selectedRowKeys },
              };
            }}
            onExport={(context) => {
              const columns = context.columns;
              if (!columns.length) {
                message.warning('当前没有可导出的列');
                return;
              }
              const queryRows = filterProductsForQuery(products, context.applied);
              const rows = context.scope === 'selected-rows'
                ? context.selection.selectedRowsCoverage === 'all-selected'
                  ? context.selection.selectedRows ?? []
                  : products.filter((product) => context.selection.selectedRowKeys.some((key) => String(key) === product.id))
                : queryRows;
              const csv = [
                columns.map((column) => csvCell(column.title)).join(','),
                ...rows.map((product) => columns.map((column) => csvCell(getProductColumnValue(product, column.dataIndex, column.fieldKey))).join(',')),
              ].join('\r\n');
              const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
              const link = document.createElement('a');
              link.href = url;
              link.download = 'product-catalog.csv';
              link.click();
              window.setTimeout(() => URL.revokeObjectURL(url), 0);
              message.success(`已导出 ${rows.length} 条记录`);
            }}
            className="sxw-crud-workbench-example__list"
          />
        </div>
      </div>

      {stateScenario === 'filter-contract' ? <ControlledQueryDraftPreview /> : null}

      <SectionCard title="列、视图、批量操作由 schema 驱动">
        <Typography.Text type="secondary">
          复杂场景展示 8 个保存视图、字段搜索、来源分面、可配置列和批量动作；视图快照与列偏好由宿主控制器管理。
        </Typography.Text>
      </SectionCard>

      <SectionCard title="fill 模式：单列表视口页">
        <Space orientation="vertical" size={8} style={{ width: '100%' }}>
          <Typography.Text type="secondary">
            切换数据量，或调整自定义列与普通列的宽度，检查固定表头和表体对齐。
          </Typography.Text>
          <Segmented
            aria-label="切换填充表格数据量"
            value={fillRowsMode}
            onChange={(value) => setFillRowsMode(value as typeof fillRowsMode)}
            options={[
              { label: '多条数据', value: 'many' },
              { label: '单条数据', value: 'one' },
              { label: '空数据', value: 'empty' },
            ]}
          />
          <div style={{ display: 'flex', height: 360, minHeight: 0, minWidth: 0 }}>
            <ProTableSun<DemoProduct, Record<never, never>>
              schema={fillSchema}
              optionSources={optionSources}
              dataSource={fillRows}
              total={fillRows.length}
            />
          </div>
        </Space>
      </SectionCard>

      <SectionCard title="页面级列表首行工具栏">
        <Space orientation="vertical" size={8} style={{ width: '100%' }}>
          <Typography.Text type="secondary">
            工具栏直接位于首行时，页面内距保持统一；结果区和工具栏前置行的间距仍由工作台管理。
          </Typography.Text>
          <ProTableSun<DemoProduct, Record<never, never>>
            schema={firstRowToolbarSchema}
            dataSource={seedProducts}
            total={seedProducts.length}
          />
        </Space>
      </SectionCard>

      <SectionCard title="Cursor 分页：成功提交与失败重试">
        <Space orientation="vertical" size={8} style={{ width: '100%' }}>
          <Space wrap>
            <Typography.Text>页大小控件</Typography.Text>
            <Segmented
              aria-label="切换游标页大小控件"
              value={cursorShowSizeChanger ? 'shown' : 'hidden'}
              options={[{ label: '显示', value: 'shown' }, { label: '隐藏', value: 'hidden' }]}
              onChange={(value) => setCursorShowSizeChanger(value === 'shown')}
            />
            <Button onClick={() => setFailNextCursorRequest(true)}>让下一次游标请求失败</Button>
          </Space>
          <Typography.Text type="secondary">
            失败时页码、当前行和游标历史保持不变；重试重放目标游标。页大小控件开关对照 `showSizeChanger`。
          </Typography.Text>
          <ProTableSun<DemoProduct, Record<never, never>> schema={cursorSchema} optionSources={optionSources} request={requestCursorProducts} />
        </Space>
      </SectionCard>

      <SectionCard title="新增与编辑由宿主提供表单">
        <Typography.Text type="secondary">
          工作台统一列表结构；业务表单仍由宿主使用 Ant Design Form 和业务组件实现。
        </Typography.Text>
      </SectionCard>

      <Modal
        title={editingId ? '编辑产品' : '新增产品'}
        open={editorOpen}
        onCancel={() => {
          setEditorOpen(false);
          setEditingId(undefined);
          form.resetFields();
        }}
        onOk={() => form.submit()}
        okText="保存"
        cancelText="取消"
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={saveProduct}>
          <Form.Item name="name" label="产品名称" rules={[{ required: true, message: '请输入产品名称' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="code" label="产品编码" rules={[{ required: true, message: '请输入产品编码' }]}>
            <Input />
          </Form.Item>
          <Space size={12} align="start" className="sxw-crud-workbench-example__form-row">
            <Form.Item name="baseType" label="产品分类" rules={[{ required: true }]}>
              <Select options={Object.entries(baseTypeLabels).map(([value, label]) => ({ value, label }))} style={{ width: 180 }} />
            </Form.Item>
            <Form.Item name="status" label="状态" rules={[{ required: true }]}>
              <Select options={[{ value: 'active', label: '启用' }, { value: 'inactive', label: '停用' }]} style={{ width: 120 }} />
            </Form.Item>
            <Form.Item name="source" label="供应来源" rules={[{ required: true }]}>
              <Select options={[{ value: 'inHouse', label: sourceLabels.inHouse }, { value: 'purchased', label: sourceLabels.purchased }]} style={{ width: 140 }} />
            </Form.Item>
          </Space>
          <Space size={12} align="start" className="sxw-crud-workbench-example__form-row">
            <Form.Item name="specification" label="规格型号"><Input /></Form.Item>
            <Form.Item name="unit" label="单位" rules={[{ required: true }]}>
              <Select options={unitOptions.map(({ label, value }) => ({ label, value }))} style={{ width: 120 }} />
            </Form.Item>
            <Form.Item name="price" label="参考售价" rules={[{ required: true }]}>
              <InputNumber min={0} precision={2} style={{ width: 140 }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </div>
  );
}
