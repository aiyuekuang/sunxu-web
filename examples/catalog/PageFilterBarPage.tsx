import dayjs, { type Dayjs } from 'dayjs';
import { useState } from 'react';
import { Descriptions, Space, Tabs, Typography } from 'antd';
import {
  PageFilterBar,
  SectionCard,
  type PageFilterOption,
  type PageFilterSchema,
} from '../../src';

type PageFilters = {
  employeeId?: string;
  businessRange: [Dayjs, Dayjs];
};

const allEmployees: readonly PageFilterOption[] = [
  { label: '张明 · 一车间', value: 'employee-1' },
  { label: '李华 · 二车间', value: 'employee-2' },
  { label: '王芳 · 三车间', value: 'employee-3' },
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

export function PageFilterBarPage() {
  const [value, setValue] = useState<PageFilters>({
    employeeId: 'employee-1',
    businessRange: [dayjs().subtract(29, 'day'), dayjs()],
  });
  const [employeeOptions, setEmployeeOptions] = useState(allEmployees);
  const [activeTab, setActiveTab] = useState('period');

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
    </Space>
  );
}
