import {
  EyeInvisibleOutlined,
  EyeOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { useState } from 'react';
import { Button, Descriptions, Space, Tabs, Typography } from 'antd';
import {
  ListScreenContainer,
  PageFilterBar,
  SectionCard,
  type PageFilterOption,
  type PageFilterSchema,
} from '../../src';

type PageFilters = {
  employeeId?: string;
  businessRange: [Dayjs, Dayjs];
};

type GridSubmitFilters = {
  keyword?: string;
  workshop?: string;
  shift?: string;
  payMode?: string;
  status?: string;
  submitRange?: [Dayjs, Dayjs];
};

const allEmployees: readonly PageFilterOption[] = [
  { label: '张明 · 一车间', value: 'employee-1' },
  { label: '李华 · 二车间', value: 'employee-2' },
  { label: '王芳 · 三车间', value: 'employee-3' },
];

const gridSelectOptions: readonly PageFilterOption[] = [
  { label: '一车间', value: 'workshop-1' },
  { label: '二车间', value: 'workshop-2' },
  { label: '白班', value: 'day' },
  { label: '夜班', value: 'night' },
  { label: '计件', value: 'piece' },
  { label: '计时', value: 'time' },
  { label: '已提交', value: 'submitted' },
  { label: '已冲正', value: 'revoked' },
];

const schema: PageFilterSchema<PageFilters> = {
  ariaLabel: '员工报工筛选',
  fields: [
    {
      key: 'employeeId',
      label: '选择员工：',
      control: 'remoteSelect',
      optionSourceKey: 'employees',
      placeholder: '请选择员工',
      width: 240,
      allowClear: true,
    },
    {
      key: 'businessRange',
      label: '报工业务日期：',
      control: 'dateRange',
      width: 520,
      allowClear: false,
      disabledDate: (date) => date.isAfter(dayjs()),
      presets: [
        {
          label: '最近 30 天',
          value: () => [dayjs().subtract(29, 'day'), dayjs()],
        },
      ],
    },
  ],
  description:
    '页面级条件位于 Tab 上方；切换列表时由页面决定哪些条件进入各自的 fixedContext。',
};

const gridSubmitSchema: PageFilterSchema<GridSubmitFilters> = {
  ariaLabel: '栅格筛选与提交模式',
  fields: [
    { key: 'keyword', label: '关键字：', control: 'text', placeholder: '工单号 / 工序', allowClear: true },
    { key: 'workshop', label: '车间：', control: 'select', options: gridSelectOptions, placeholder: '请选择车间', allowClear: true },
    { key: 'shift', label: '班次：', control: 'select', options: gridSelectOptions, placeholder: '请选择班次', allowClear: true },
    { key: 'payMode', label: '计薪方式：', control: 'select', options: gridSelectOptions, placeholder: '请选择计薪方式', allowClear: true },
    { key: 'status', label: '状态：', control: 'select', options: gridSelectOptions, placeholder: '请选择状态', allowClear: true },
    {
      key: 'submitRange',
      label: '业务日期：',
      control: 'dateRange',
      width: 520,
      allowClear: true,
      presets: [
        {
          label: '最近 30 天',
          value: () => [dayjs().subtract(29, 'day'), dayjs()],
        },
      ],
    },
  ],
  description:
    '栅格布局：容器越宽每行容纳越多字段（≥1280px 4 列、≥992px 3 列、≥576px 2 列）。字段超过一行时收起，操作栅格提供展开/收起、重置与查询。',
};

type PeriodFilter = Pick<PageFilters, 'businessRange'>;

const customSubmitSchema: PageFilterSchema<PeriodFilter> = {
  ariaLabel: '自定义提交操作筛选',
  fields: [
    {
      key: 'businessRange',
      label: '时间段：',
      control: 'dateRange',
      allowClear: false,
    },
  ],
};

export function PageFilterBarPage() {
  const [value, setValue] = useState<PageFilters>({
    employeeId: 'employee-1',
    businessRange: [dayjs().subtract(29, 'day'), dayjs()],
  });
  const [employeeOptions, setEmployeeOptions] = useState(allEmployees);
  const [activeTab, setActiveTab] = useState('period');
  const [appliedGridFilters, setAppliedGridFilters] =
    useState<GridSubmitFilters>({});
  const [appliedCustomFilters, setAppliedCustomFilters] =
    useState<PeriodFilter>(() => {
      const now = dayjs();
      return { businessRange: [now.startOf('month'), now.endOf('month')] };
    });
  const [showAppliedPeriod, setShowAppliedPeriod] = useState(true);

  const searchEmployees = (keyword: string) => {
    const normalizedKeyword = keyword.trim().toLocaleLowerCase();
    setEmployeeOptions(
      normalizedKeyword
        ? allEmployees.filter((option) =>
            option.label.toLocaleLowerCase().includes(normalizedKeyword),
          )
        : allEmployees,
    );
  };

  const appliedGridEntries = Object.entries(appliedGridFilters).filter(
    ([, filterValue]) => filterValue !== undefined,
  );

  return (
    <Space orientation="vertical" size={16} style={{ display: 'flex' }}>
      <PageFilterBar
        schema={schema}
        value={value}
        onChange={setValue}
        optionSources={{
          employees: {
            options: employeeOptions,
            onSearch: searchEmployees,
          },
        }}
      />

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          { key: 'period', label: '期间报工与工时' },
          { key: 'current', label: '当前工序任务' },
        ]}
      />

      <SectionCard title={activeTab === 'period' ? '页面级筛选值' : '列表筛选边界'}>
        {activeTab === 'period' ? (
          <Descriptions
            column={1}
            size="small"
            items={[
              {
                key: 'employee',
                label: '员工 ID',
                children: value.employeeId ?? '未选择',
              },
              {
                key: 'range',
                label: '业务日期',
                children: `${value.businessRange[0].format('YYYY-MM-DD')} 至 ${value.businessRange[1].format('YYYY-MM-DD')}`,
              },
            ]}
          />
        ) : (
          <Typography.Paragraph type="secondary" style={{ margin: 0 }}>
            页面筛选组件和列表查询组件使用各自的 schema。当前工序任务可由宿主只传员工
            ID 到 fixedContext，关键词、状态等列表条件继续配置在 ProTableSun 的
            ListSchema.query 中。
          </Typography.Paragraph>
        )}
      </SectionCard>

      <SectionCard title="栅格布局与提交模式">
        <Space orientation="vertical" size={12} style={{ display: 'flex' }}>
          <PageFilterBar
            schema={gridSubmitSchema}
            value={appliedGridFilters}
            applyMode="submit"
            onChange={setAppliedGridFilters}
          />
          <Descriptions
            column={1}
            size="small"
            items={
              appliedGridEntries.length
                ? appliedGridEntries.map(([key, filterValue]) => ({
                    key,
                    label: key,
                    children: Array.isArray(filterValue)
                      ? `${filterValue[0].format('YYYY-MM-DD')} 至 ${filterValue[1].format('YYYY-MM-DD')}`
                      : String(filterValue),
                  }))
                : [
                    {
                      key: 'empty',
                      label: '已提交条件',
                      children: '尚未提交任何条件',
                    },
                  ]
            }
          />
        </Space>
      </SectionCard>

      <ListScreenContainer
        as="section"
        frame="none"
        title="自定义提交操作"
        headingLevel={2}
        toolbar={
          <PageFilterBar
            schema={customSubmitSchema}
            value={appliedCustomFilters}
            onChange={setAppliedCustomFilters}
            applyMode="submit"
            renderSubmitActions={({ submit }) => (
              <>
                <Button
                  type="text"
                  aria-label="显示已提交期间"
                  aria-pressed={showAppliedPeriod}
                  icon={
                    showAppliedPeriod ? <EyeOutlined /> : <EyeInvisibleOutlined />
                  }
                  onClick={() => setShowAppliedPeriod((visible) => !visible)}
                />
                <Button
                  type="primary"
                  icon={<SearchOutlined />}
                  onClick={submit}
                >
                  查询
                </Button>
              </>
            )}
          />
        }
      >
        {showAppliedPeriod ? (
          <Typography.Text>
            已提交期间：
            {appliedCustomFilters.businessRange
              .map((date) => date.format('YYYY-MM-DD'))
              .join(' 至 ')}
          </Typography.Text>
        ) : null}
      </ListScreenContainer>
    </Space>
  );
}
