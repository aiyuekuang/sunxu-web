import { ModalForm, type ProColumns } from '@ant-design/pro-components';
import { Alert, Button, Descriptions, Space, Tag } from 'antd';
import { useMemo, useState } from 'react';
import { ProTableSun } from '../../../components';
import type {
  ListOptionSource,
  ListSchema,
} from '../../../components';
import { useAccountingSelectorCapabilities } from '../../providers/BusinessUiProvider';
import {
  AccountingBookField,
  createAccountingSelectorRequests,
  FiscalPeriodField,
} from './AccountingSelectorFields';
import {
  ResizableProTable as ProTable,
  ResizableTable as Table,
} from '../shared/ResizableTable';
import type {
  AccountingAccountBalanceRow,
  AccountingNarrativeSummaryRow,
  AccountingTrialBalanceResult,
  LedgerQueryContextProps,
  LedgerRouteFilters,
  NarrativeSummaryTableProps,
  TrialBalanceButtonProps,
} from './accounting-ledger-components-types';

function money(value: number | undefined | null): string {
  return Number(value ?? 0).toFixed(2);
}

/**
 * @sunxu-layer business
 * @sunxu-domain accounting general ledger query context
 * @sunxu-reason Preserves the submitted ledger scope and its return paths while the host continues to own URL changes and view routing.
 *
 * Shows the active ledger filters and keeps balance, narrative-summary, and
 * entry navigation within the same accounting book and fiscal period.
 */
export function LedgerQueryContext({
  filters,
  view,
  onNavigate,
}: LedgerQueryContextProps) {
  const hasFilters = Object.values(filters).some(Boolean);
  if (!hasFilters) return null;

  const balanceFilters: LedgerRouteFilters = {
    accountingBookCode: filters.accountingBookCode,
    fiscalPeriod: filters.fiscalPeriod,
    keyword: filters.keyword,
  };
  const narrativeSummaryFilters: LedgerRouteFilters = {
    ...balanceFilters,
    accountCode: filters.accountCode,
    currency: filters.currency,
    summaryKeyword: filters.summaryKeyword,
    keyword: filters.keyword,
  };

  return (
    <Space size={8} style={{ marginBottom: 12 }} wrap>
      {filters.accountingBookCode ? (
        <Tag>账簿 {filters.accountingBookCode}</Tag>
      ) : null}
      {filters.fiscalPeriod ? <Tag>期间 {filters.fiscalPeriod}</Tag> : null}
      {filters.accountCode ? <Tag>科目 {filters.accountCode}</Tag> : null}
      {filters.currency ? <Tag>币别 {filters.currency}</Tag> : null}
      {filters.summaryKeyword ? <Tag>摘要 {filters.summaryKeyword}</Tag> : null}
      {filters.keyword ? <Tag>关键词 {filters.keyword}</Tag> : null}
      {view === 'entries' && filters.summaryKeyword ? (
        <Button
          type="link"
          onClick={() => onNavigate('narrative-summary', narrativeSummaryFilters)}
        >
          返回摘要汇总
        </Button>
      ) : null}
      {view === 'entries' && filters.accountCode && !filters.summaryKeyword ? (
        <Button
          type="link"
          onClick={() => onNavigate('balances', balanceFilters)}
        >
          返回科目余额
        </Button>
      ) : null}
      <Button type="link" onClick={() => onNavigate(view, {})}>
        清除筛选
      </Button>
    </Space>
  );
}

/**
 * @sunxu-layer business
 * @sunxu-domain accounting narrative summary
 * @sunxu-reason Uses the shared list schema and query bar while the host supplies row requests and owns URL changes.
 *
 * Lists posted general-ledger activity grouped by narrative, account, and
 * currency. The host provides the authoritative data request.
 */
export function NarrativeSummaryTable({
  filters,
  onViewEntries,
  onQueryChange,
  capabilities,
  defaultPageSize = 20,
  pageSizeOptions = [10, 20, 50, 100],
  onPageSizeChange,
}: NarrativeSummaryTableProps) {
  const accountingSelectorCapabilities = useAccountingSelectorCapabilities();
  const selectorRequests = useMemo(
    () =>
      accountingSelectorCapabilities
        ? createAccountingSelectorRequests(accountingSelectorCapabilities)
        : undefined,
    [accountingSelectorCapabilities],
  );

  const filterValues = {
    accountingBookCode: filters.accountingBookCode,
    fiscalPeriod: filters.fiscalPeriod,
    currency: filters.currency,
  };
  type FilterValues = typeof filterValues;
  const schema: ListSchema<
    AccountingNarrativeSummaryRow,
    FilterValues,
    unknown,
    Extract<keyof AccountingNarrativeSummaryRow | keyof FilterValues, string>
  > = {
    id: 'accounting-ledger-narrative-summary',
    schemaVersion: 1,
    layout: 'embedded',
    rowKey: (row) => `${row.summary}\u0000${row.accountCode}\u0000${row.currency}`,
    fields: [
      {
        key: 'accountingBookCode',
        title: '账簿',
        dataIndex: 'accountingBookCode',
        table: { width: 150 },
        filter: {
          control: 'select',
          label: '账簿',
          surface: 'quick',
          frequency: 'high',
          optionSourceKey: 'accounting-books',
          controlProps: { showSearch: true, optionFilterProp: 'label' },
          rules: [{ required: true, message: '请选择账簿' }],
        },
      },
      {
        key: 'fiscalPeriod',
        title: '会计期间',
        dataIndex: 'fiscalPeriod',
        table: { width: 120 },
        filter: {
          control: 'select',
          label: '会计期间',
          surface: 'quick',
          frequency: 'high',
          optionSourceKey: 'fiscal-periods',
          dependencies: ['accountingBookCode'],
          controlProps: { showSearch: true, optionFilterProp: 'label' },
          rules: [{ required: true, message: '请选择会计期间' }],
        },
      },
      {
        key: 'currency',
        title: '币别',
        dataIndex: 'currency',
        table: { width: 110 },
        filter: {
          control: 'select',
          label: '币别',
          surface: 'advanced',
          optionSourceKey: 'currencies',
          controlProps: { showSearch: true, optionFilterProp: 'label' },
        },
      },
      { key: 'summary', title: '摘要', dataIndex: 'summary', table: { width: 260, ellipsis: true } },
      { key: 'accountCode', title: '科目编码', dataIndex: 'accountCode', table: { width: 140 } },
      { key: 'accountName', title: '科目名称', dataIndex: 'accountName', table: { width: 180 } },
      { key: 'direction', title: '方向', dataIndex: 'direction', table: { width: 90 } },
      { key: 'debitTotal', title: '借方合计', dataIndex: 'debitTotal', table: { width: 130, align: 'right', rendererKey: 'money' } },
      { key: 'creditTotal', title: '贷方合计', dataIndex: 'creditTotal', table: { width: 130, align: 'right', rendererKey: 'money' } },
      { key: 'netAmount', title: '净发生额', dataIndex: 'netAmount', table: { width: 130, align: 'right', rendererKey: 'money' } },
    ],
    query: {
      mode: 'hybrid',
      ariaLabel: '摘要汇总筛选',
      keyword: { placeholder: '按摘要、科目编码或名称搜索', ariaLabel: '搜索摘要汇总' },
      fields: ['accountingBookCode', 'fiscalPeriod', 'currency'],
      resetScope: 'allQuery',
    },
    table: {
      ariaLabel: '摘要汇总列表',
      density: 'compact',
      stickyHeader: true,
      resizableColumns: true,
      columnSettings: true,
      tableLayout: 'fixed',
      scroll: { x: 1340 },
    },
    pagination: {
      mode: 'offset',
      defaultPageSize,
      pageSizeOptions: [...pageSizeOptions],
      showSizeChanger: true,
      showQuickJumper: true,
      showTotal: true,
    },
    toolbar: { controls: ['refresh', 'density', 'columnSettings'] },
    rowActions: {
      getActions: () => [{ key: 'details', actionKey: 'ledger.narrative.details', label: '查看明细' }],
    },
  };
  const optionSources: Readonly<Record<string, ListOptionSource<FilterValues>>> =
    useMemo(() => ({
      'accounting-books': async () => {
        if (!selectorRequests) throw new Error('host accounting selector capabilities are not configured');
        return { items: await selectorRequests.requestAccountingBookOptions() };
      },
      'fiscal-periods': async ({ values }) => {
        if (!selectorRequests) throw new Error('host accounting selector capabilities are not configured');
        return { items: await selectorRequests.requestFiscalPeriodOptions(values.accountingBookCode) };
      },
      currencies: async () => {
        if (!selectorRequests) throw new Error('host accounting selector capabilities are not configured');
        return { items: await selectorRequests.requestAccountingCurrencyOptions() };
      },
    }), [selectorRequests]);

  return (
    <ProTableSun<AccountingNarrativeSummaryRow, FilterValues>
      as="section"
      schema={schema}
      optionSources={optionSources}
      initialQuery={{ values: filterValues, keyword: filters.keyword }}
      request={async (params, { signal }) => {
        const pagination = params.pagination.mode === 'offset'
          ? params.pagination
          : { mode: 'offset' as const, current: 1, pageSize: defaultPageSize };
        const response = await capabilities.requestRows({
          page: pagination.current,
          pageSize: pagination.pageSize,
          accountingBookCode: params.applied.values.accountingBookCode,
          fiscalPeriod: params.applied.values.fiscalPeriod,
          accountCode: filters.accountCode,
          summaryKeyword: filters.summaryKeyword,
          currency: params.applied.values.currency,
          keyword: params.applied.keyword,
        }, { signal });
        return { data: response.list, total: response.total, success: true };
      }}
      renderers={{ cells: { money: ({ value }) => money(value as number) } }}
      onRowAction={(key, row) => {
        if (key === 'ledger.narrative.details') onViewEntries(row);
      }}
      onQueryChange={(query, source) => {
        if (query.pagination.mode === 'offset' && source === 'pagination') {
          onPageSizeChange?.(query.pagination.pageSize);
          return;
        }
        if (source !== 'filter' && source !== 'reset') return;
        onQueryChange({
          accountingBookCode: query.applied.values.accountingBookCode,
          fiscalPeriod: query.applied.values.fiscalPeriod,
          currency: query.applied.values.currency,
          keyword: query.applied.keyword,
          ...(source === 'filter'
            ? {
                accountCode: filters.accountCode,
                summaryKeyword: filters.summaryKeyword,
              }
            : {}),
        });
      }}
    />
  );
}

/**
 * @sunxu-layer business
 * @sunxu-domain accounting general ledger trial balance
 * @sunxu-reason Preserves the read-only same-modal query/result flow and balance warning while the host owns trial-balance service access and notification delivery.
 *
 * Queries the selected book and period, then renders the debit/credit totals and
 * account-level trial-balance rows without navigating away from the ledger.
 */
export function TrialBalanceButton({
  capabilities,
}: TrialBalanceButtonProps) {
  const [result, setResult] = useState<AccountingTrialBalanceResult | null>(null);

  return (
    <ModalForm<{ accountingBookCode: string; fiscalPeriod: string }>
      title="试算平衡"
      width={880}
      trigger={<Button>试算平衡</Button>}
      modalProps={{ destroyOnHidden: true }}
      submitter={{ searchConfig: { submitText: '试算' } }}
      onFinish={async (values) => {
        const balance = await capabilities.requestTrialBalance(values);
        setResult(balance);
        if (!balance.balanced) {
          capabilities.notifyWarning('试算不平衡，请检查凭证过账');
        }
        return false;
      }}
    >
      <AccountingBookField />
      <FiscalPeriodField />
      {result ? (
        <>
          <Alert
            style={{ marginBottom: 12 }}
            type={result.balanced ? 'success' : 'error'}
            showIcon
            message={result.balanced ? '借贷平衡' : '借贷不平衡'}
            description={`借方合计 ${money(result.debitTotal)} / 贷方合计 ${money(
              result.creditTotal,
            )}`}
          />
          <Descriptions size="small" column={2} style={{ marginBottom: 8 }}>
            <Descriptions.Item label="账簿">
              {result.accountingBookCode}
            </Descriptions.Item>
            <Descriptions.Item label="会计期间">
              {result.fiscalPeriod}
            </Descriptions.Item>
          </Descriptions>
          <Table<AccountingAccountBalanceRow>
            rowKey="id"
            size="small"
            pagination={false}
            scroll={{ y: 320 }}
            dataSource={result.rows}
            columns={
              [
                { title: '科目编码', dataIndex: 'accountCode', width: 130 },
                { title: '科目名称', dataIndex: 'accountName' },
                {
                  title: '本期借方发生',
                  dataIndex: 'debitAmount',
                  align: 'right',
                  width: 130,
                  render: (_, row) => money(row.debitAmount),
                },
                {
                  title: '本期贷方发生',
                  dataIndex: 'creditAmount',
                  align: 'right',
                  width: 130,
                  render: (_, row) => money(row.creditAmount),
                },
              ] satisfies ProColumns<AccountingAccountBalanceRow>[]
            }
          />
        </>
      ) : null}
    </ModalForm>
  );
}
