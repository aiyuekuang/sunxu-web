import { useRef, useState } from 'react';
import { EditOutlined } from '@ant-design/icons';
import { Form, Input, Segmented, Space } from 'antd';
import { ModalForm } from '@ant-design/pro-components';
import {
  ProTableSun,
  SectionCard,
  type ListSchema,
  type ListWorkbenchHandle,
} from '../../src';

type Entry = { id: string; code: string; name: string; remarks?: string };
type EntryValues = Omit<Entry, 'id'>;
type NoFilters = Record<never, never>;
type Action = 'create' | 'edit';

const schema: ListSchema<Entry, NoFilters, unknown, keyof Entry, {}, object, Action> = {
  id: 'accounting-reference-demo',
  schemaVersion: 1,
  layout: 'embedded',
  rowKey: 'id',
  fields: [
    { key: 'code', title: '编码', dataIndex: 'code', table: { width: 140, copyable: true } },
    { key: 'name', title: '名称', dataIndex: 'name', table: { width: 180 } },
    { key: 'remarks', title: '备注', dataIndex: 'remarks', table: { ellipsis: true } },
  ],
  query: {
    mode: 'inline',
    ariaLabel: '会计基础资料查询',
    fields: [],
    keyword: {
      ariaLabel: '会计基础资料关键词',
      placeholder: '搜索编码、名称或备注',
      placement: 'toolbar',
    },
  },
  table: { ariaLabel: '会计基础资料', scroll: { x: 620 } },
  pagination: { mode: 'offset', defaultPageSize: 20, showSizeChanger: false },
  toolbar: {
    primary: { key: 'create', actionKey: 'create', label: '新增', iconKey: 'plus' },
    controls: ['refresh', 'density', 'columnSettings'],
  },
  rowActions: {
    getActions: () => [{ key: 'edit', actionKey: 'edit', label: '编辑', iconKey: 'edit' }],
  },
};

const icons = { edit: <EditOutlined aria-hidden="true" /> };

export function AccountingReferenceListDemo() {
  const [canManage, setCanManage] = useState(true);
  const [target, setTarget] = useState<{ record?: Entry }>();
  const list = useRef<ListWorkbenchHandle<NoFilters>>(null);
  const nextId = useRef(4);
  const rows = useRef<Entry[]>([
    { id: 'account-1', code: 'AC-001', name: '原材料', remarks: '库存类核算科目' },
    { id: 'account-2', code: 'AC-002', name: '制造费用', remarks: '生产成本归集' },
    { id: 'account-3', code: 'AC-003', name: '应付账款', remarks: '供应商往来' },
  ]);

  return (
    <SectionCard title="会计基础资料">
      <Space orientation="vertical" size={12} style={{ width: '100%' }}>
        <Segmented
          aria-label="会计资料维护权限"
          value={canManage ? 'manage' : 'read-only'}
          options={[
            { label: '可维护', value: 'manage' },
            { label: '只读', value: 'read-only' },
          ]}
          onChange={(value) => setCanManage(value === 'manage')}
        />
        <ProTableSun
          ref={list}
          schema={schema}
          renderers={{ icons }}
          request={async ({ applied, pagination }) => {
            const keyword = applied.keyword?.toLocaleLowerCase() ?? '';
            const match = rows.current.filter(({ code, name, remarks }) =>
              `${code} ${name} ${remarks ?? ''}`.toLocaleLowerCase().includes(keyword),
            );
            const start = pagination.mode === 'offset' ? (pagination.current - 1) * pagination.pageSize : 0;
            const limit = pagination.mode === 'offset' ? pagination.pageSize : match.length;
            return { data: match.slice(start, start + limit), total: match.length };
          }}
          actionAvailability={{ create: { visible: canManage }, edit: { visible: canManage } }}
          onToolbarAction={() => setTarget({})}
          onRowAction={(_, row) => setTarget({ record: row })}
        />
        {target ? (
          <ModalForm<EntryValues>
            key={target.record?.id ?? 'create'}
            open
            title={target.record ? '编辑' : '新增'}
            initialValues={target.record}
            onOpenChange={(open) => { if (!open) setTarget(undefined); }}
            onFinish={async (values) => {
              const editingId = target.record?.id;
              if (editingId) {
                rows.current = rows.current.map((row) => row.id === editingId ? { ...values, id: editingId } : row);
              } else {
                rows.current = [...rows.current, { ...values, id: `account-${nextId.current++}` }];
              }
              await list.current?.refresh();
              setTarget(undefined);
              return true;
            }}
          >
            <Form.Item name="code" label="编码" rules={[{ required: true, message: '请输入编码' }]}><Input /></Form.Item>
            <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入名称' }]}><Input /></Form.Item>
            <Form.Item name="remarks" label="备注"><Input.TextArea rows={3} /></Form.Item>
          </ModalForm>
        ) : null}
      </Space>
    </SectionCard>
  );
}
