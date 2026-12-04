import { Button, Collapse, Tag, Typography } from 'antd';
import { ProCard, ProTable } from '@ant-design/pro-components';
import type { ProColumns } from '@ant-design/pro-components';
import { componentLayers, type ComponentCatalogEntry } from './componentCatalog';
import type { ComponentMapping, MappingStatus } from './componentMappings';

const mappingColumns: ProColumns<ComponentMapping>[] = [
  { title: 'Sunxu 组件 / 任务', dataIndex: 'source', width: 260, ellipsis: true },
  { title: 'Web 权威实现', dataIndex: 'target', width: 280, ellipsis: true },
  {
    title: '处理方式',
    dataIndex: 'status',
    width: 124,
    render: (_, row) => <Tag color={statusColor[row.status]}>{row.status}</Tag>,
  },
  { title: '职责说明', dataIndex: 'note', ellipsis: true },
];

const statusColor: Record<MappingStatus, string> = {
  ADAPTED: 'success',
  UPSTREAM: 'processing',
  HOST: 'gold',
  DEFERRED: 'default',
};

interface MappingsPageProps {
  components: ComponentCatalogEntry[];
  mappings: ComponentMapping[];
  search: string;
  onNavigate: (page: string) => void;
}

export function MappingsPage({ components, mappings, search, onNavigate }: MappingsPageProps) {
  const query = search.trim();
  const componentColumns: ProColumns<ComponentCatalogEntry>[] = [
    {
      title: '组件',
      dataIndex: 'name',
      width: 210,
      render: (_, entry) => <Typography.Text code>{entry.name}</Typography.Text>,
    },
    {
      title: '导入路径',
      dataIndex: 'source',
      width: 220,
      render: (_, entry) => <Typography.Text code>{entry.source}</Typography.Text>,
    },
    {
      title: '层级',
      dataIndex: 'layer',
      width: 130,
      render: (_, entry) => componentLayers[entry.layer],
    },
    {
      title: '使用场景',
      dataIndex: 'summary',
      render: (_, entry) => (
        <>
          {entry.summary}
          {entry.schema && <div><Typography.Text code>{entry.schema}</Typography.Text></div>}
        </>
      ),
    },
    {
      title: '示例',
      width: 76,
      render: (_, { demo, name }) => demo && (
        <Button type="link" aria-label={`查看 ${name} 示例`} onClick={() => onNavigate(demo)}>
          查看
        </Button>
      ),
    },
  ];

  return (
    <div className="sxw-docs-page-content">
      <ProCard variant="outlined" className="sxw-mapping-table-card">
        {query && (
          <div className="sxw-mapping-summary" role="status">
            {`“${query}”匹配 ${components.length} 个公开组件`}
          </div>
        )}
        <ProTable<ComponentCatalogEntry>
          rowKey="name"
          columns={componentColumns}
          dataSource={components}
          search={false}
          options={false}
          toolBarRender={false}
          scroll={{ x: 980 }}
          pagination={{ pageSize: 12, showSizeChanger: false }}
          locale={{ emptyText: '没有匹配的公开组件' }}
          size="small"
        />
      </ProCard>
      {mappings.length > 0 && (
        <Collapse
          key={query}
          defaultActiveKey={query && !components.length ? ['migration'] : []}
          items={[{
            key: 'migration',
            label: query ? `迁移映射（${mappings.length} 项）` : '迁移映射',
            children: (
              <ProTable<ComponentMapping>
                rowKey="source"
                columns={mappingColumns}
                dataSource={mappings}
                search={false}
                options={false}
                toolBarRender={false}
                scroll={{ x: 760 }}
                pagination={{ pageSize: 12, showSizeChanger: false }}
                size="small"
              />
            ),
          }]}
        />
      )}
    </div>
  );
}
