import { useEffect, useState } from 'react';
import dayjs, { type Dayjs } from 'dayjs';
import { Button, Checkbox, Form, Segmented, Select, Space, Typography } from 'antd';
import {
  SchemaForm,
  SectionCard,
  createFormSchemaRenderer,
  type FormSchemaCustomControlProps,
  type FormSchemaForRenderers,
  type FormSchemaRendererRegistry,
} from '../../../src';

type MaintenanceFormValues = {
  planType?: 'preventive' | 'repair';
  equipmentType?: 'machine' | 'tooling';
  equipmentId?: string;
  templateId?: string;
  responsibleId?: string;
  plannedAt?: Dayjs;
  estimatedHours?: number;
  enabled?: boolean;
  repairReason?: string;
};

type DemoMode = 'create' | 'edit';

const equipmentOptions = {
  machine: [
    { label: 'CNC-001 · 立式加工中心', value: 'machine-1' },
    { label: 'CNC-014 · 数控车床', value: 'machine-2' },
  ],
  tooling: [
    { label: 'FIX-018 · 夹具', value: 'tooling-1' },
    { label: 'CUT-023 · 立铣刀', value: 'tooling-2' },
  ],
} as const;

function ResponsibleSelect({
  disabled, value, onChange, id, ...accessibility
}: FormSchemaCustomControlProps<string, never, [string | undefined]> & { disabled: boolean }) {
  return (
    <Select
      {...accessibility}
      id={id}
      value={value}
      onChange={(next) => onChange?.(next)}
      disabled={disabled}
      options={[
        { label: '张明 · 设备维护', value: 'user-1' },
        { label: '李华 · 生产维修', value: 'user-2' },
      ]}
      placeholder="选择负责人"
      showSearch
      optionFilterProp="label"
    />
  );
}

const renderers = {
  'responsible-select': createFormSchemaRenderer<MaintenanceFormValues, string, never>(ResponsibleSelect),
} satisfies FormSchemaRendererRegistry<MaintenanceFormValues>;

const schema: FormSchemaForRenderers<MaintenanceFormValues, typeof renderers> = {
  id: 'maintenance-plan-form',
  schemaVersion: 1,
  layout: { columns: 2 },
  sections: [
    {
      key: 'plan',
      title: '计划信息',
      fields: [
        {
          name: 'planType',
          label: '计划类型',
          control: 'radio',
          options: [
            { label: '预防保养', value: 'preventive' },
            { label: '维修', value: 'repair' },
          ],
          rules: [{ required: true, message: '请选择计划类型' }],
        },
        {
          name: 'equipmentType',
          label: '设备类别',
          control: 'select',
          options: [
            { label: '生产设备', value: 'machine' },
            { label: '工装', value: 'tooling' },
          ],
          rules: [{ required: true, message: '请选择设备类别' }],
        },
        {
          name: 'equipmentId',
          label: '设备/工装',
          control: 'select',
          dependencies: ['equipmentType'],
          clearOnDependencyChange: true,
          options: (values) =>
            values.equipmentType ? equipmentOptions[values.equipmentType] : [],
          rules: [{ required: true, message: '请选择设备或工装' }],
        },
        {
          name: 'templateId',
          label: '保养模板',
          control: 'select',
          dependencies: ['planType', 'equipmentType'],
          clearOnDependencyChange: true,
          disabledWhen: (values) =>
            values.planType !== 'preventive' || !values.equipmentType,
          rules: [{ required: true, message: '请选择保养模板' }],
          options: (values) =>
            values.equipmentType === 'machine'
              ? [
                  { label: 'CNC 月度点检', value: 'cnc-monthly' },
                  { label: '主轴润滑检查', value: 'spindle-lubrication' },
                ]
              : values.equipmentType === 'tooling'
                ? [{ label: '工装寿命检查', value: 'tooling-life' }]
                : [],
        },
        {
          name: 'plannedAt',
          label: '计划开始时间',
          control: 'dateTime',
          rules: [{ required: true, message: '请选择计划开始时间' }],
        },
        {
          name: 'estimatedHours',
          label: '预计工时（小时）',
          control: 'number',
          min: 0.1,
          precision: 1,
          step: 0.5,
        },
        {
          name: 'responsibleId',
          label: '负责人',
          control: 'custom',
          rendererKey: 'responsible-select',
          placeholder: '选择负责人',
        },
        {
          name: 'enabled',
          label: '启用计划',
          control: 'switch',
        },
      ],
    },
    {
      key: 'repair',
      title: '维修说明',
      visibleWhen: (values) => values.planType === 'repair',
      fields: [
        {
          name: 'repairReason',
          label: '维修原因',
          control: 'textarea',
          placeholder: '描述需要处理的问题',
          maxLength: 300,
          dependencies: ['planType'],
          span: 'full',
          rules: [{ required: true, message: '请输入维修原因' }],
          preserve: false,
        },
      ],
    },
  ],
};

const initialCreateValues: Partial<MaintenanceFormValues> = {
  planType: 'preventive',
  enabled: true,
};

const initialEditValues: Partial<MaintenanceFormValues> = {
  planType: 'repair',
  equipmentType: 'machine',
  equipmentId: 'machine-1',
  responsibleId: 'user-1',
  plannedAt: dayjs('2026-12-02 09:00'),
  estimatedHours: 2.5,
  enabled: true,
  repairReason: '主轴运行噪声异常，检查润滑和轴承状态。',
};

export function FormSchemaPage() {
  const [form] = Form.useForm<MaintenanceFormValues>();
  const [mode, setMode] = useState<DemoMode>('create');
  const [disabled, setDisabled] = useState(false);
  const [missingRenderer, setMissingRenderer] = useState(false);
  const [lastSubmitted, setLastSubmitted] = useState('尚未提交');
  const initialValues = mode === 'edit' ? initialEditValues : initialCreateValues;

  useEffect(() => {
    form.resetFields();
    form.setFieldsValue(initialValues);
  }, [form, initialValues]);

  return (
    <SectionCard title="Schema 驱动的记录表单">
      <Space orientation="vertical" size={16} style={{ display: 'flex' }}>
        <Space wrap>
          <Typography.Text>场景</Typography.Text>
          <Segmented
            aria-label="新增或编辑表单"
            value={mode}
            options={[
              { label: '新增', value: 'create' },
              { label: '编辑', value: 'edit' },
            ]}
            onChange={(value) => setMode(value as DemoMode)}
          />
        </Space>

        <Space wrap>
          <Checkbox
            checked={disabled}
            onChange={(event) => setDisabled(event.target.checked)}
          >
            禁用表单
          </Checkbox>
          <Checkbox
            checked={missingRenderer}
            onChange={(event) => setMissingRenderer(event.target.checked)}
          >
            模拟 renderer 缺失
          </Checkbox>
        </Space>

        <Typography.Text type="secondary">
          同一份 schema 控制字段分组、排版、校验和依赖；提交按钮与业务动作由宿主提供。
        </Typography.Text>

        <Typography.Text id="form-schema-demo-title" strong>
          计划字段
        </Typography.Text>

        <SchemaForm
          aria-labelledby="form-schema-demo-title"
          disabled={disabled}
          form={form}
          initialValues={initialValues}
          onFinish={(values) => {
            setLastSubmitted(JSON.stringify(values, null, 2));
          }}
          renderers={missingRenderer ? {} : renderers}
          schema={schema}
        />

        <Space>
          <Button onClick={() => form.resetFields()}>重置</Button>
          <Button disabled={disabled} type="primary" onClick={() => form.submit()}>
            保存计划
          </Button>
        </Space>

        <Typography.Text strong>最近提交</Typography.Text>
        <Typography.Paragraph
          aria-live="polite"
          role="status"
          style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}
        >
          {lastSubmitted}
        </Typography.Paragraph>
      </Space>
    </SectionCard>
  );
}
