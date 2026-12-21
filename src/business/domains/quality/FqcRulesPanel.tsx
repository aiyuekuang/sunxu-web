import { PlusOutlined } from '@ant-design/icons';
import {
  ProFormDependency,
  ProFormSelect,
  type ProFormSelectProps,
} from '@ant-design/pro-components';
import { Alert, App, Divider, Form, Space } from 'antd';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ListOption,
  ListRequestParams,
  ListSchema,
  ListWorkbenchHandle,
} from '../../../components/listSchema.types';
import { PageHeader } from '../../../components/PageHeader';
import { SchemaFormFields, type FormSchema } from '../../../components/formSchema';
import { ProTableSun } from '../../../components/ProTableSun';
import { RowActions } from '../../../components/RowActions';
import { useHostPermission } from '../../providers/BusinessUiProvider';
import { DocumentModalForm } from '../documents/DocumentModalForm';
import { MaterialSelectField } from '../inventory/MaterialFilteredSelect';
import type {
  FqcControlRuleRecord,
  FqcLotFormationMode,
  FqcRuleFormValues,
  FqcRuleMutationPayload,
  FqcRulesConfigEntryLabelProps,
  FqcRulesDictionaryOption,
  FqcRulesHealth,
  FqcRulesPanelCapabilities,
  FqcRulesPanelProps,
  FqcRulesSelectOption,
} from './fqc-rules-panel-types';

function FqcSchemaFields({ schema }: { schema: FormSchema<FqcRuleFormValues> }) {
  const form = Form.useFormInstance<FqcRuleFormValues>();
  return <SchemaFormFields schema={schema} form={form} />;
}

type FqcProFormSelectRequest = NonNullable<ProFormSelectProps['request']>;

function hasSelectedValue(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  return value !== undefined && value !== null && value !== '';
}

function hasSearchKeyword(params: Record<string, unknown>): boolean {
  return ['keyWords', 'keyword', 'search', 'searchText'].some((key) => {
    const value = params[key];
    return typeof value === 'string' && value.trim().length > 0;
  });
}

interface FqcRulesConfigurableSelectProps {
  name: string;
  label: string;
  target: FqcRulesConfigEntryLabelProps['target'];
  request: (params?: { keyWords?: string }) => Promise<FqcRulesSelectOption[]>;
  renderConfigEntryLabel: FqcRulesPanelCapabilities['renderConfigEntryLabel'];
}

/** Mirrors the source configurable selector's empty-list entry and focus-return refresh. */
function FqcRulesConfigurableSelect({
  name,
  label,
  target,
  request: sourceRequest,
  renderConfigEntryLabel,
}: FqcRulesConfigurableSelectProps) {
  const form = Form.useFormInstance();
  const currentValue = Form.useWatch(name, form);
  const [showConfigEntry, setShowConfigEntry] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const requestIdRef = useRef(0);
  const probeRequestIdRef = useRef(0);
  const refreshAfterConfigRef = useRef(false);
  const sourceRequestRef = useRef(sourceRequest);
  sourceRequestRef.current = sourceRequest;

  useEffect(() => {
    if (hasSelectedValue(currentValue)) {
      setShowConfigEntry(false);
      return undefined;
    }

    let active = true;
    const requestId = ++probeRequestIdRef.current;
    void sourceRequestRef
      .current({})
      .then((options) => {
        if (active && requestId === probeRequestIdRef.current) {
          setShowConfigEntry(options.length === 0);
        }
      })
      .catch(() => {
        if (active && requestId === probeRequestIdRef.current) {
          setShowConfigEntry(false);
        }
      });

    return () => {
      active = false;
    };
  }, [currentValue]);

  useEffect(() => {
    const refreshAfterReturn = () => {
      if (!refreshAfterConfigRef.current) return;
      refreshAfterConfigRef.current = false;
      setRefreshVersion((version) => version + 1);
    };
    window.addEventListener('focus', refreshAfterReturn);
    return () => window.removeEventListener('focus', refreshAfterReturn);
  }, []);

  const request = useCallback<FqcProFormSelectRequest>(
    async (...args) => {
      const params = (args[0] ?? {}) as Record<string, unknown>;
      const requestId = ++requestIdRef.current;
      const keyWords =
        typeof params.keyWords === 'string' ? params.keyWords : undefined;
      try {
        const options = await sourceRequestRef.current({ keyWords });
        if (requestId === requestIdRef.current && !hasSearchKeyword(params)) {
          setShowConfigEntry(
            options.length === 0 && !hasSelectedValue(currentValue),
          );
        }
        return options;
      } catch (error) {
        if (requestId === requestIdRef.current) setShowConfigEntry(false);
        throw error;
      }
    },
    [currentValue],
  );

  const renderedLabel = renderConfigEntryLabel({
    target,
    children: label,
    show: showConfigEntry && !hasSelectedValue(currentValue),
    onOpen: () => {
      refreshAfterConfigRef.current = true;
    },
  });

  return (
    <ProFormSelect
      name={name}
      label={renderedLabel}
      messageVariables={{ label }}
      showSearch
      debounceTime={300}
      request={request}
      params={{ fqcConfigEntryRefreshVersion: refreshVersion }}
      fieldProps={{
        filterOption: false,
        notFoundContent: '暂无可选数据',
      }}
    />
  );
}

function createSelectedMaterialOption(
  record: FqcControlRuleRecord | undefined,
) {
  const material = record?.material;
  if (!material) return undefined;
  const label = [material.code, material.name].filter(Boolean).join(' ');
  return {
    label,
    value: material.id,
    code: material.code,
    name: material.name,
  };
}

type FqcRuleListFilters = {
  materialId?: string;
  familyId?: string;
  lotFormationMode?: FqcLotFormationMode;
  receiptGateMode?: 'non_blocking' | 'blocking';
  isActive?: boolean;
};

function toListOptions<TValue extends string | boolean>(
  options: readonly FqcRulesDictionaryOption<TValue>[],
): ListOption<TValue>[] {
  return options.map((option) => ({
    label: option.label,
    value: option.value,
    tone:
      option.status === 'Success'
        ? 'success'
        : option.status === 'Warning'
          ? 'warning'
          : option.status === 'Error'
            ? 'danger'
            : option.status === 'Processing'
              ? 'processing'
              : 'neutral',
  }));
}

/**
 * @sunxu-layer business
 * @sunxu-domain quality
 * @sunxu-reason Preserves FQC rule health, mutually exclusive material scope filters, remote option fields and CRUD actions while the host supplies APIs, permission results, dictionaries, routing and message effects.
 * @sunxu-page list
 */
export function FqcRulesPanel({
  capabilities,
  layout = 'page',
}: FqcRulesPanelProps) {
  const capabilitiesRef = useRef(capabilities);
  capabilitiesRef.current = capabilities;
  const workbenchRef = useRef<ListWorkbenchHandle<FqcRuleListFilters> | null>(
    null,
  );
  const { message } = App.useApp();
  const canCreate = useHostPermission(capabilities.permissions.create);
  const canUpdate = useHostPermission(capabilities.permissions.update);
  const canDelete = useHostPermission(capabilities.permissions.delete);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<FqcControlRuleRecord>();
  const [health, setHealth] = useState<FqcRulesHealth>();

  const refreshHealth = useCallback(async () => {
    setHealth(await capabilitiesRef.current.requestHealth());
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  const openCreate = () => {
    setEditing(undefined);
    setOpen(true);
  };
  const openEdit = (record: FqcControlRuleRecord) => {
    setEditing(record);
    setOpen(true);
  };

  const handleFinish = async (values: FqcRuleFormValues) => {
    const { scopeType, ...rest } = values;
    const payload: FqcRuleMutationPayload = {
      ...rest,
      materialId:
        scopeType === 'material' ? (rest.materialId ?? undefined) : undefined,
      familyId:
        capabilities.familyManagementVisible && scopeType === 'family'
          ? (rest.familyId ?? undefined)
          : undefined,
    };
    if (editing) {
      await capabilitiesRef.current.updateRule({
        ...payload,
        id: editing.id,
      });
    } else {
      const createPayload = { ...payload };
      delete createPayload.id;
      await capabilitiesRef.current.createRule(createPayload);
    }
    capabilitiesRef.current.notifySuccess(editing ? 'update' : 'create');
    setOpen(false);
    void workbenchRef.current?.refresh();
    void refreshHealth();
    return true;
  };

  const healthDescription =
    health && !health.healthy ? (
      <Alert
        type="error"
        showIcon
        message={`FQC配置存在${health.issues.length}项错误`}
        description={health.issues
          .map((issue) => `${issue.ruleCode}：${issue.message}`)
          .join('；')}
      />
    ) : undefined;

  const initialValues: Partial<FqcRuleFormValues> = editing
    ? {
        ...editing,
        scopeType:
          capabilities.familyManagementVisible && !editing.materialId
            ? 'family'
            : 'material',
      }
    : {
        isActive: true,
        lotFormationMode: 'work_order_completed',
        receiptGateMode: 'non_blocking',
        scopeType: 'material',
      };

  const schema = useMemo<
    ListSchema<FqcControlRuleRecord, FqcRuleListFilters>
  >(() => {
    const fields: ListSchema<
      FqcControlRuleRecord,
      FqcRuleListFilters
    >['fields'][number][] = [
      {
        key: 'code',
        title: '规则编码',
        dataIndex: 'code',
        table: {
          width: 150,
          copyable: true,
          sortable: 'remote' as const,
          resizable: true,
        },
      },
      {
        key: 'name',
        title: '规则名称',
        dataIndex: 'name',
        table: { width: 180, sortable: 'remote' as const, resizable: true },
      },
      {
        key: 'family',
        title: '适用范围',
        getValue: (record) =>
          record.material?.name ??
          record.family?.name ??
          '历史无范围规则（已停用）',
        table: { width: 220, ellipsis: true },
      },
      {
        key: 'template',
        title: 'FQC模板',
        getValue: (record) => record.template?.name ?? '—',
        table: { width: 180, ellipsis: true },
      },
      {
        key: 'materialId',
        title: '适用物料',
        filter: {
          control: 'select',
          optionSourceKey: 'materials',
          placeholder: '输入物料名称或编码搜索',
          surface: 'advanced',
          groupKey: 'scope',
          dependencies: ['familyId'],
          clearOnDependencyChange: true,
        },
      },
      {
        key: 'familyId',
        title: '适用物料系列',
        filter: {
          control: 'select',
          optionSourceKey: 'families',
          placeholder: '输入物料系列名称或编码搜索',
          surface: 'advanced',
          groupKey: 'scope',
          dependencies: ['materialId'],
          clearOnDependencyChange: true,
        },
      },
      {
        key: 'lotFormationMode',
        title: '形成方式',
        dataIndex: 'lotFormationMode',
        filter: {
          control: 'select',
          options: toListOptions(capabilities.dictionaries.lotFormationModes),
          surface: 'advanced',
          groupKey: 'policy',
        },
        table: {
          width: 150,
          sortable: 'remote' as const,
          valueMap: toListOptions(capabilities.dictionaries.lotFormationModes),
        },
        display: 'tag',
      },
      {
        key: 'receiptGateMode',
        title: '入库放行',
        dataIndex: 'receiptGateMode',
        filter: {
          control: 'select',
          options: toListOptions(capabilities.dictionaries.receiptGateModes),
          surface: 'quick',
          groupKey: 'policy',
        },
        table: {
          width: 130,
          sortable: 'remote' as const,
          valueMap: toListOptions(capabilities.dictionaries.receiptGateModes),
        },
        display: 'status',
      },
      {
        key: 'isActive',
        title: '状态',
        dataIndex: 'isActive',
        filter: {
          control: 'boolean',
          options: toListOptions(capabilities.dictionaries.activeStates),
          surface: 'quick',
          groupKey: 'policy',
        },
        table: {
          width: 90,
          sortable: 'remote' as const,
          valueMap: toListOptions(capabilities.dictionaries.activeStates),
        },
        display: 'status',
      },
      {
        key: 'id',
        title: '操作',
        getValue: (record) => record.id,
        display: 'custom',
        table: { kind: 'actions', rendererKey: 'actions' },
      },
    ];

    return {
      id: 'quality.fqc-rules',
      schemaVersion: 1,
      layout,
      height: layout === 'page' ? 'fill' : 'content',
      rowKey: 'id',
      fields,
      query: {
        mode: 'hybrid',
        ariaLabel: 'FQC 规则筛选',
        keyword: {
          ariaLabel: '关键字搜索',
          placeholder: '规则编码或物料搜索',
        },
        fields: capabilities.familyManagementVisible
          ? [
              'materialId',
              'familyId',
              'lotFormationMode',
              'receiptGateMode',
              'isActive',
            ]
          : ['materialId', 'lotFormationMode', 'receiptGateMode', 'isActive'],
        groups: [
          { key: 'scope', label: '适用范围' },
          { key: 'policy', label: '规则条件' },
        ],
        resetTo: 'empty',
        resetScope: 'allQuery',
      },
      table: {
        ariaLabel: 'FQC 规则列表结果',
        rowIndex: true,
        resizableColumns: true,
        columnSettings: true,
        columnState: { orderable: true },
        scroll: { x: 1260 },
        stickyHeader: true,
        sortDirections: ['ascend', 'descend'],
      },
      pagination: {
        mode: 'offset',
        defaultPageSize: 20,
        pageSizeOptions: [10, 20, 50, 100],
        position: 'bottom',
        showSizeChanger: true,
        showTotal: true,
      },
      toolbar: {
        primary: {
          key: 'create',
          actionKey: 'create',
          label: '新增',
          iconKey: 'plus',
        },
        controls: ['refresh', 'density', 'columnSettings'],
      },
      states: {
        requestError: { title: 'FQC 规则加载失败', retryLabel: '重试' },
        empty: {
          'no-data': { kind: 'no-data', title: '暂无 FQC 规则' },
          'no-match': { kind: 'no-match', title: '没有符合条件的 FQC 规则' },
        },
      },
    };
  }, [
    capabilities.dictionaries.activeStates,
    capabilities.dictionaries.lotFormationModes,
    capabilities.dictionaries.receiptGateModes,
    capabilities.familyManagementVisible,
    layout,
  ]);

  const formSchemas = useMemo(() => ({
    scope: {
      id: 'fqc-rule-scope',
      schemaVersion: 1,
      layout: { columns: 1 },
      sections: [{
        key: 'scope',
        fields: [
          { name: 'code', label: '规则编码', control: 'text', placeholder: '不填则自动生成' },
          { name: 'name', label: '规则名称', control: 'text', rules: [{ required: true }] },
          {
            name: 'scopeType', label: '适用范围', control: 'select',
            options: [
              { label: '具体物料', value: 'material' },
              ...(capabilities.familyManagementVisible ? [{ label: '物料系列', value: 'family' as const }] : []),
            ],
            rules: [{ required: true }],
          },
        ],
      }],
    } satisfies FormSchema<FqcRuleFormValues>,
    controls: {
      id: 'fqc-rule-controls',
      schemaVersion: 1,
      layout: { columns: 1 },
      sections: [{
        key: 'controls',
        fields: [
          { name: 'lotFormationMode', label: '检验批形成方式', control: 'select', options: capabilities.dictionaries.lotFormationModes, rules: [{ required: true }] },
          { name: 'receiptGateMode', label: '入库放行模式', control: 'select', options: capabilities.dictionaries.receiptGateModes, rules: [{ required: true }], extra: '无适用规则的物料不会生成FQC，也不会阻断入库；只有选择“合格后方可入库”的命中规则才校验FQC覆盖。' },
        ],
      }],
    } satisfies FormSchema<FqcRuleFormValues>,
    status: {
      id: 'fqc-rule-status',
      schemaVersion: 1,
      layout: { columns: 1 },
      sections: [{ key: 'status', fields: [{ name: 'isActive', label: '启用', control: 'switch' }] }],
    } satisfies FormSchema<FqcRuleFormValues>,
  }), [capabilities.familyManagementVisible, capabilities.dictionaries.lotFormationModes, capabilities.dictionaries.receiptGateModes]);

  const editorModal = (
    <DocumentModalForm<FqcRuleFormValues>
      title={editing ? '编辑' : '新增'}
      open={open}
      modalProps={{ destroyOnHidden: true, onCancel: () => setOpen(false) }}
      initialValues={initialValues}
      onFinish={handleFinish}
    >
      <Divider orientation="horizontal" titlePlacement="start">规则与适用范围</Divider>
      <FqcSchemaFields schema={formSchemas.scope} />
      <ProFormDependency name={['scopeType']}>
        {({ scopeType }) =>
          scopeType === 'material' ? (
            <MaterialSelectField
              name="materialId"
              label="物料"
              rules={[{ required: true }]}
              request={capabilities.requestMaterialOptions}
              selectedOption={createSelectedMaterialOption(editing)}
              placeholder="搜索物料编码或名称"
            />
          ) : scopeType === 'family' && capabilities.familyManagementVisible ? (
            <FqcRulesConfigurableSelect
              name="familyId"
              label="物料系列"
              target="materialFamilies"
              request={capabilities.requestFamilyOptions}
              renderConfigEntryLabel={capabilities.renderConfigEntryLabel}
            />
          ) : null
        }
      </ProFormDependency>
      <Divider orientation="horizontal" titlePlacement="start">检验与入库控制</Divider>
      <FqcRulesConfigurableSelect
        name="templateId"
        label="FQC质检模板"
        target="qualityTemplate"
        request={capabilities.requestTemplateOptions}
        renderConfigEntryLabel={capabilities.renderConfigEntryLabel}
      />
      <FqcSchemaFields schema={formSchemas.controls} />
      <Divider orientation="horizontal" titlePlacement="start">状态</Divider>
      <FqcSchemaFields schema={formSchemas.status} />
    </DocumentModalForm>
  );

  const workbench = (
    <ProTableSun<FqcControlRuleRecord, FqcRuleListFilters>
      ref={workbenchRef}
      as="section"
      schema={schema}
      actionAvailability={{ create: { visible: canCreate } }}
      onToolbarAction={(actionKey) => {
        if (actionKey === 'create') openCreate();
      }}
      request={async (
        params: ListRequestParams<FqcRuleListFilters>,
        { signal },
      ) => {
        if (params.pagination.mode === 'none')
          throw new Error('FQC 规则列表必须使用分页模式。');
        const page =
          params.pagination.mode === 'offset' ? params.pagination.current : 1;
        const sort = [...params.applied.sort].sort(
          (left, right) => (right.priority ?? 1) - (left.priority ?? 1),
        )[0];
        const values = params.applied.values;
        const query = {
          page,
          pageSize: params.pagination.pageSize,
          ...(sort
            ? {
                orderBy: sort.sortKey ?? sort.fieldKey,
                orderDir:
                  sort.direction === 'ascend'
                    ? ('ASC' as const)
                    : ('DESC' as const),
              }
            : {}),
          ...(params.applied.keyword
            ? { keyword: params.applied.keyword }
            : {}),
          ...(values.materialId ? { materialId: values.materialId } : {}),
          ...(capabilitiesRef.current.familyManagementVisible && values.familyId
            ? { familyId: values.familyId }
            : {}),
          ...(values.lotFormationMode
            ? { lotFormationMode: values.lotFormationMode }
            : {}),
          ...(values.receiptGateMode
            ? { receiptGateMode: values.receiptGateMode }
            : {}),
          ...(typeof values.isActive === 'boolean'
            ? { isActive: values.isActive }
            : {}),
        };
        const result = await capabilitiesRef.current.requestRules(query);
        if (signal.aborted) return { data: [], total: 0 };
        return { data: result.list ?? [], total: result.total ?? 0 };
      }}
      optionSources={{
        materials: async ({ search, signal }) => {
          const options = await capabilitiesRef.current.requestMaterialOptions({
            keyWords: search,
          });
          return {
            items: signal.aborted
              ? []
              : options.map(({ label, value }) => ({ label, value })),
          };
        },
        ...(capabilities.familyManagementVisible
          ? {
              families: async ({ search, signal }) => {
                const options =
                  await capabilitiesRef.current.requestFamilyOptions({
                    keyWords: search,
                  });
                return { items: signal.aborted ? [] : options };
              },
            }
          : {}),
      }}
      renderers={{
        icons: { plus: <PlusOutlined aria-hidden="true" /> },
        cells: {
          actions: ({ row }) => (
            <RowActions
              actions={[
                ...(canUpdate &&
                (capabilities.familyManagementVisible || row.materialId)
                  ? [
                      {
                        key: 'edit',
                        kind: 'edit' as const,
                        onClick: () => openEdit(row),
                      },
                    ]
                  : []),
                ...(canDelete
                  ? [
                      {
                        key: 'delete',
                        kind: 'delete' as const,
                        confirm: {
                          title: capabilities.messages.deleteConfirmTitle,
                          danger: true,
                        },
                        onClick: async () => {
                          await capabilitiesRef.current.removeRule({
                            id: row.id,
                          });
                          message.success(capabilities.messages.deleteSuccess);
                          void workbenchRef.current?.refresh();
                        },
                      },
                    ]
                  : []),
              ]}
            />
          ),
        },
      }}
    />
  );

  return (
    <>
      {layout === 'page' ? <PageHeader title="FQC 检验批规则" /> : null}
      {healthDescription}
      {workbench}
      {editorModal}
    </>
  );
}

export default FqcRulesPanel;
