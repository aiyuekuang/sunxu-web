import { useMemo, useRef, useState } from 'react';
import type { Key } from 'react';
import {
  App as AntdApp,
  Form,
  Input,
  InputNumber,
  Modal,
  Segmented,
  Select,
  Space,
  Typography,
  CrudListWorkbench,
  SectionCard,
} from '../../src';
import type { ListSchema } from '../../src/components/listSchema.types';
import type {
  ListOption,
  ListPreferenceState,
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

type DemoProduct = {
  id: string;
  name: string;
  code: string;
  baseType: ProductBaseType;
  specification: string;
  unit: string;
  status: ProductStatus;
  source: Exclude<ProductSource, 'all'>;
  price: number;
};

type ProductFilters = {
  unit?: string;
  code?: string;
  missingSpecification?: boolean;
};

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

const seedProducts: DemoProduct[] = [
  { id: 'p-001', name: '上肢关节康复器', code: 'CRM-P-000002', baseType: 'finished', specification: '单关节', unit: '个', status: 'active', source: 'inHouse', price: 1280 },
  { id: 'p-002', name: '上肢综合训练器', code: 'CRM-P-000003', baseType: 'finished', specification: '标准型', unit: '台', status: 'active', source: 'inHouse', price: 3680 },
  { id: 'p-003', name: '下肢关节康复运动器', code: 'CRM-P-000004', baseType: 'finished', specification: '双关节', unit: '台', status: 'active', source: 'inHouse', price: 2860 },
  { id: 'p-004', name: '倾斜床', code: 'CRM-P-000005', baseType: 'finished', specification: '—', unit: '台', status: 'inactive', source: 'purchased', price: 5200 },
  { id: 'p-005', name: '康复训练器支架', code: 'CRM-S-000012', baseType: 'semi', specification: '钢制 1.2m', unit: '件', status: 'active', source: 'inHouse', price: 320 },
  { id: 'p-006', name: '控制面板组件', code: 'CRM-S-000013', baseType: 'semi', specification: '触控版', unit: '件', status: 'active', source: 'purchased', price: 460 },
  { id: 'p-007', name: '不锈钢管材', code: 'CRM-R-000018', baseType: 'raw', specification: '304 / 30mm', unit: '米', status: 'active', source: 'purchased', price: 42 },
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
    table: { width: 170, fixed: 'start', ellipsis: true, sortable: 'remote' },
  },
  {
    key: 'code',
    title: '产品编码',
    dataIndex: 'code',
    table: { width: 156, copyable: true, sortable: 'remote' },
    filter: {
      control: 'text',
      label: '产品编码',
      surface: 'advanced',
      groupKey: 'basic',
      placeholder: '输入编码片段',
    },
  },
  {
    key: 'specification',
    title: '规格型号',
    dataIndex: 'specification',
    table: { width: 148, ellipsis: true },
  },
  {
    key: 'unit',
    title: '单位',
    dataIndex: 'unit',
    table: { width: 78, align: 'center' },
    filter: {
      control: 'select',
      label: '单位',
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
    table: { align: 'right', sortable: 'remote' },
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
] satisfies ListSchema<DemoProduct, ProductFilters>['fields'];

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
  makeView('finished-check', '成品核对', 'personal', getViewSnapshot({ scopes: { baseType: 'finished', status: 'all', source: 'all' } })),
  makeView('recent-changes', '近期变更', 'system', getViewSnapshot({ scopes: { baseType: 'all', status: 'all', source: 'all' }, sort: [{ fieldKey: 'code', direction: 'descend', priority: 1 }] })),
  makeView('raw-materials', '原料检查', 'system', getViewSnapshot({ scopes: { baseType: 'raw', status: 'all', source: 'all' } })),
  makeView('inactive-review', '停用复核', 'system', getViewSnapshot({ scopes: { baseType: 'all', status: 'inactive', source: 'all' } })),
  makeView('specification-review', '产品规格复核', 'system', getViewSnapshot({ scopes: { baseType: 'all', status: 'all', source: 'all' }, filters: { missingSpecification: true } })),
];

function compareProductValues(left: unknown, right: unknown): number {
  if (left === right) return 0;
  if (left === undefined || left === null) return -1;
  if (right === undefined || right === null) return 1;
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  return String(left).localeCompare(String(right), 'zh-CN', { numeric: true, sensitivity: 'base' });
}

export function CrudListWorkbenchPage() {
  const { message, modal } = AntdApp.useApp();
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('category');
  const [products, setProducts] = useState(seedProducts);
  const [views, setViews] = useState(initialViews);
  const [activeViewId, setActiveViewId] = useState<string | undefined>('enabled-products');
  const [preferences, setPreferences] = useState<ListPreferenceState>({ pageSize: 5, density: 'middle' });
  const [selectedKeys, setSelectedKeys] = useState<Key[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [form] = Form.useForm<Omit<DemoProduct, 'id'>>();
  const workbenchRef = useRef<ListWorkbenchHandle<ProductFilters> | null>(null);

  const isComplex = layoutMode === 'complex';
  const showCategoryScopes = layoutMode === 'category' || isComplex;
  const queryFields = useMemo<Array<keyof ProductFilters>>(() => layoutMode === 'light'
    ? ['unit']
    : ['unit', 'code', 'missingSpecification'], [layoutMode]);

  const schema = useMemo<ListSchema<DemoProduct, ProductFilters>>(() => ({
    id: `product-catalog-${layoutMode}`,
    schemaVersion: 'product-list-v1',
    layout: 'embedded',
    height: 'content',
    rowKey: 'id',
    fields: tableFields,
    query: {
      mode: layoutMode === 'advanced' ? 'advanced' : layoutMode === 'light' ? 'inline' : 'hybrid',
      ariaLabel: '产品筛选',
      fields: queryFields,
      groups: [
        { key: 'basic', label: '基础信息' },
        { key: 'completeness', label: '资料完整度' },
      ],
      keyword: {
        ariaLabel: '搜索产品名称、编码或规格',
        placeholder: '产品名称、编码或规格',
        mode: 'collapsible',
      },
      searchable: { enabled: true, threshold: 3, placeholder: '搜索筛选字段' },
      columns: { default: 2 },
      applyMode: 'submit',
      resetScope: 'allQuery',
      initialValues: baseFilters,
    },
    scopes: {
      ...(showCategoryScopes ? {
        primaryTabs: {
          key: 'baseType',
          ariaLabel: '按产品分类筛选',
          defaultValue: 'all',
          persistence: 'view',
          items: baseTypeOptions,
        },
        statusFilters: {
          key: 'status',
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
          items: [
            { key: 'all', label: sourceLabels.all, value: 'all' },
            { key: 'inHouse', label: sourceLabels.inHouse, value: 'inHouse' },
            { key: 'purchased', label: sourceLabels.purchased, value: 'purchased' },
          ],
        },
      } : {}),
    },
    table: {
      rowIndex: true,
      density: 'middle',
      bordered: false,
      stickyHeader: true,
      tableLayout: 'fixed',
      scroll: { x: 1040 },
      resizableColumns: isComplex,
      columnSettings: isComplex,
      columnState: { orderable: true, lockedKeys: ['name'] },
      defaultSort: [{ fieldKey: 'code', direction: 'ascend', priority: 1 }],
      sortDirections: ['ascend', 'descend'],
    },
    pagination: {
      mode: 'offset',
      defaultPageSize: 5,
      pageSizeOptions: [5, 10, 20],
      position: 'bottom',
      showSizeChanger: true,
      showQuickJumper: true,
    },
    ...(isComplex ? {
      selection: {
        preserveAcrossPages: false,
        retention: 'clear-with-notice',
        batchActions: [
          { key: 'deactivate', actionKey: 'products.deactivate', label: '批量停用', danger: true },
        ],
      },
      rowActions: {
        maxInline: 2,
        overflowLabel: '更多操作',
        columnWidth: 158,
        getActions: (product) => [
          { key: 'edit', actionKey: 'products.edit', label: '编辑', placement: 'inline', priority: 10 },
          { key: 'copy-code', actionKey: 'products.copy-code', label: '查看编码', placement: 'auto', priority: 5 },
          { key: 'details', actionKey: 'products.details', label: '查看规格', placement: 'overflow' },
          { key: 'delete', actionKey: 'products.delete', label: '删除', tone: 'danger', placement: 'overflow' },
        ],
      },
    } : {}),
    toolbar: {
      controls: ['refresh', 'density', ...(isComplex ? ['columnSettings', 'fullscreen'] as const : [])],
      primary: { key: 'create', actionKey: 'products.create', label: '新增产品' },
      ...(layoutMode === 'category' || isComplex ? {
        secondary: [{ key: 'dictionary', actionKey: 'products.dictionary', label: '分类与单位字典' }],
      } : {}),
      ...(isComplex ? {
        export: { actionKey: 'products.export', label: '导出', scope: 'current-query' as const, columns: 'visible' as const },
      } : {}),
    },
    ...(isComplex ? {
      views: {
        enabled: true,
        mode: 'system-and-personal' as const,
        snapshot: ['scope', 'filters', 'keyword', 'sort', 'columns', 'density', 'pageSize'] as const,
        maxVisible: 4,
        overflow: 'menu' as const,
      },
    } : {}),
    states: {
      loading: { label: '正在加载产品' },
      requestError: { title: '产品列表加载失败', retryLabel: '重试' },
      staleResult: { label: '当前保留的是上一次成功加载的结果。' },
      empty: {
        'no-data': { kind: 'no-data', title: '暂无产品' },
        'no-match': { kind: 'no-match', title: '没有符合条件的产品' },
      },
    },
  }), [isComplex, layoutMode, queryFields, showCategoryScopes]);

  const requestProducts = async (
    params: ListRequestParams<ProductFilters>,
  ): Promise<ListRequestResult<DemoProduct>> => {
    const { values, keyword, scopes, sort } = params.applied;
    const normalizedKeyword = keyword?.trim().toLocaleLowerCase() ?? '';
    const category = scopes.baseType as ProductCategory | undefined;
    const status = scopes.status as StatusFilter | undefined;
    const source = scopes.source as ProductSource | undefined;
    const codeFilter = values.code?.trim().toLocaleLowerCase() ?? '';
    const filtered = products.filter((product) =>
      (!category || category === 'all' || product.baseType === category) &&
      (!status || status === 'all' || product.status === status) &&
      (!source || source === 'all' || product.source === source) &&
      (!values.unit || product.unit === values.unit) &&
      (!codeFilter || product.code.toLocaleLowerCase().includes(codeFilter)) &&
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

    if (params.pagination.mode === 'none') return { data: sorted, total: sorted.length, success: true };
    const page = params.pagination.mode === 'offset' ? params.pagination.current : 1;
    const pageSize = params.pagination.pageSize;
    const offset = (page - 1) * pageSize;
    return { data: sorted.slice(offset, offset + pageSize), total: sorted.length, success: true };
  };

  const viewController: SavedViewController<ProductFilters> | undefined = isComplex ? {
    items: views,
    activeId: activeViewId,
    onApply: async (id) => setActiveViewId(id),
    onSave: async (input) => {
      if (input.id) {
        const current = views.find((view) => view.id === input.id);
        if (!current) return { status: 'rejected', message: '视图不存在，请刷新后重试。' };
        const updated = { ...current, name: input.name, snapshot: input.snapshot, version: current.version + 1 };
        setViews((items) => items.map((view) => view.id === updated.id ? updated : view));
        return { status: 'success', record: updated };
      }
      const record = makeView(`personal-${Date.now()}`, input.name, 'personal', input.snapshot);
      setViews((items) => [...items, record]);
      return { status: 'success', record };
    },
    onRename: async ({ id, name }) => {
      const current = views.find((view) => view.id === id);
      if (!current) return { status: 'rejected', message: '视图不存在，请刷新后重试。' };
      const record = { ...current, name, version: current.version + 1 };
      setViews((items) => items.map((view) => view.id === id ? record : view));
      return { status: 'success', record };
    },
    onDelete: async ({ id }) => {
      if (activeViewId === id) return { status: 'rejected', message: '请先切换到其他视图，再删除当前视图。' };
      setViews((items) => items.filter((view) => view.id !== id));
      return { status: 'success' };
    },
    onSetDefault: async ({ id }) => {
      const current = views.find((view) => view.id === id);
      if (!current) return { status: 'rejected', message: '视图不存在，请刷新后重试。' };
      const record = { ...current, isDefault: true, version: current.version + 1 };
      setViews((items) => items.map((view) => ({ ...view, isDefault: view.id === id })));
      return { status: 'success', record };
    },
    onReorder: async (ids) => {
      const byId = new Map(views.map((view) => [view.id, view]));
      setViews(ids.flatMap((id) => {
        const view = byId.get(id);
        return view ? [view] : [];
      }));
    },
  } : undefined;

  const selectionController = useMemo(() => ({
    selectedRowKeys: selectedKeys,
    selectedRows: products.filter((product) => selectedKeys.some((key) => String(key) === product.id)),
    selectedRowKeysCoverage: 'current-page-only' as const,
    onChange: (next: { selectedRowKeys: readonly Key[] }) => setSelectedKeys([...next.selectedRowKeys]),
    onInvalidated: (keys: readonly Key[]) => setSelectedKeys((current) => current.filter((key) => !keys.includes(key))),
  }), [products, selectedKeys]);

  const preferencesController = {
    value: preferences,
    onChange: (next: Partial<ListPreferenceState>) => setPreferences((current) => ({ ...current, ...next })),
    onReset: () => setPreferences({ pageSize: 5, density: 'middle' }),
  };

  const actionAvailability = {
    'products.create': { visible: true },
    'products.dictionary': { visible: true },
    'products.export': { visible: true },
    'products.deactivate': { visible: true },
    'products.edit': { visible: true },
    'products.copy-code': { visible: true },
    'products.details': { visible: true },
    'products.delete': { visible: true },
  };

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

  const handleRowAction = (actionKey: string, product: DemoProduct) => {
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
        },
      });
    }
  };

  const handleBatchAction = (actionKey: string, context: { selection: { selectedRowKeys: readonly Key[] } }) => {
    if (actionKey !== 'products.deactivate') return { status: 'rejected' as const, message: '未知的批量动作。' };
    const selected = new Set(context.selection.selectedRowKeys.map(String));
    setProducts((current) => current.map((product) => selected.has(product.id) ? { ...product, status: 'inactive' } : product));
    message.success(`已批量停用 ${selected.size} 个产品`);
    return { status: 'completed' as const, message: `已停用 ${selected.size} 个产品。` };
  };

  const sceneOptions = [
    { value: 'light', label: '轻量列表' },
    { value: 'category', label: '分类与状态' },
    { value: 'complex', label: '复杂视图' },
    { value: 'advanced', label: '高级筛选' },
  ];

  const fillSchema: ListSchema<DemoProduct, Record<never, never>> = {
    id: 'product-fill-demo',
    schemaVersion: 'product-fill-v1',
    layout: 'embedded',
    height: 'fill',
    rowKey: 'id',
    fields: tableFields.filter((field) => field.key !== 'missingSpecification') as ListSchema<DemoProduct, Record<never, never>>['fields'],
    table: { rowIndex: true, stickyHeader: true, tableLayout: 'fixed', scroll: { x: 980 } },
    pagination: { mode: 'offset', defaultPageSize: 5, showSizeChanger: false },
    states: { empty: { 'no-data': { kind: 'no-data', title: '暂无产品' } } },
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
        </Space>
      </SectionCard>

      <div className="sxw-crud-workbench-example__surface-host">
        <CrudListWorkbench<DemoProduct, ProductFilters>
          key={layoutMode}
          ref={workbenchRef}
          schema={schema}
          request={requestProducts}
          initialQuery={{ values: baseFilters, scopes: { baseType: 'all', status: 'active', source: 'all' } }}
          viewController={viewController}
          selectionController={isComplex ? selectionController : undefined}
          preferences={preferencesController}
          actionAvailability={actionAvailability}
          onToolbarAction={(actionKey) => {
            if (actionKey === 'products.create') openEditor();
            else if (actionKey === 'products.dictionary') message.info('分类与单位字典由宿主页面维护');
          }}
          onRowAction={handleRowAction}
          onBatchAction={handleBatchAction}
          onExport={(context) => {
            const columnCount = context.columns.length;
            message.info(`导出请求已准备：当前查询，${columnCount} 列。`);
          }}
          className="sxw-crud-workbench-example__list"
        />
      </div>

      <SectionCard title="列、视图、批量操作由 schema 驱动">
        <Typography.Text type="secondary">
          复杂场景展示 8 个保存视图、字段搜索、来源分面、可配置列和批量动作；视图快照与列偏好由宿主控制器管理。
        </Typography.Text>
      </SectionCard>

      <SectionCard title="fill 模式：单列表视口页">
        <Space orientation="vertical" size={8} style={{ width: '100%' }}>
          <Typography.Text type="secondary">
            宿主提供确定高度后，工作台填满父容器并在表格内部滚动；长页面中的子列表使用 content 高度。
          </Typography.Text>
          <div style={{ display: 'flex', height: 360, minHeight: 0, minWidth: 0 }}>
            <CrudListWorkbench<DemoProduct, Record<never, never>>
              schema={fillSchema}
              request={async (params) => {
                if (params.pagination.mode === 'none') return { data: products, total: products.length };
                const page = params.pagination.mode === 'offset' ? params.pagination.current : 1;
                const pageSize = params.pagination.pageSize;
                const offset = (page - 1) * pageSize;
                return { data: products.slice(offset, offset + pageSize), total: products.length };
              }}
            />
          </div>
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
