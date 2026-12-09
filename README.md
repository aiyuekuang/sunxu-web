# 榫序 Web · Sunxu Web

面向 React Web / PC 管理端的分层 UI 组件库，按原子、通用复合、业务复合组织。基础控件由 Ant Design 提供，复杂表单和数据页面优先组合 Ant Design Pro Components。

## 技术版本

当前直接采用新主版本：React 19.3.1、Ant Design 6.7.0 和 Ant Design Pro Components 3.1.15-9。Pro Components 3.1.15-9 目前发布在 beta tag，peer 范围支持 Ant Design 6；不要把它描述成稳定版。版本依据和更新门槛见 [`docs/dependencies.md`](./docs/dependencies.md)。

## 安装与主题

宿主应用安装组件库及其 peer dependencies。业务 PDF 预览使用 React-PDF；`pdfjs-dist` 必须与 React-PDF 要求的 Worker 版本完全一致：

```bash
npm install sunxu-web antd@^6.7.0 @ant-design/pro-components@3.1.15-9 @ant-design/icons@^6.3.4 react-pdf@^10.4.1 pdfjs-dist@5.4.296
```

在应用入口引入 Ant Design reset 和 Sunxu Web 样式，并用 `SunxuWebProvider` 包裹应用：

```tsx
import 'antd/dist/reset.css';
import 'sunxu-web/styles.css';
import { SunxuWebProvider } from 'sunxu-web';

export function App() {
  return (
    <SunxuWebProvider>
      <YourRoutes />
    </SunxuWebProvider>
  );
}
```

组件示例和 API 对照见 [`examples/catalog`](./examples/catalog)。唯一权威设计规范见 [`design-system/sunxu-web/MASTER.md`](./design-system/sunxu-web/MASTER.md)；[`docs/design-system.md`](./docs/design-system.md) 是规范导航页。组件 API、迁移映射和依赖版本分别以 [`docs/component-contracts.md`](./docs/component-contracts.md)、[`docs/component-inventory.md`](./docs/component-inventory.md) 和 [`docs/dependencies.md`](./docs/dependencies.md) 为准。

原子与通用复合组件、AntD/Pro/图标从 `sunxu-web` 根出口导入；新业务复合组件按领域从 `sunxu-web/business/<domain>` 导入，需要跨领域时可用完整 `sunxu-web/business` 入口。请求、路由、授权决策和业务副作用由宿主提供。发布包不提供产品专属子路径或兼容层；所有消费端直接使用根出口或领域入口。旧持久化偏好仅通过一次性数据迁移保留。组件映射、覆盖进度和消费端门禁见 [`docs/component-usage-policy.md`](./docs/component-usage-policy.md)、[`docs/component-inventory.md`](./docs/component-inventory.md) 与 [`eslint-plugin-sunxu-web`](./tooling/eslint-plugin-sunxu-web/README.md)。

## 简单列表容器示例

```tsx
import {
  Button,
  FilterBar,
  Input,
  ListScreenContainer,
  ProTable,
} from 'sunxu-web';

const records = [
  { code: 'EX-001', name: '示例记录' },
];

const columns = [
  { title: '编号', dataIndex: 'code' },
  { title: '名称', dataIndex: 'name' },
];

export function RecordsPage() {
  return (
    <ListScreenContainer
      title="记录"
      toolbar={
        <FilterBar ariaLabel="记录筛选" actions={<Button type="primary">新建</Button>}>
          <Input.Search aria-label="搜索记录" placeholder="编号或名称" />
        </FilterBar>
      }
    >
      <ProTable
        rowKey="code"
        search={false}
        options={false}
        toolBarRender={false}
        columns={columns}
        dataSource={records}
      />
    </ListScreenContainer>
  );
}
```

列表容器让工具栏紧邻结果区；数据请求、筛选值、授权决策和“新建”行为仍由宿主负责。根出口对 Ant Design / Pro Components 只做直通导出，不复制基础控件；业务复合组件按领域从 `sunxu-web/business/<domain>` 导入，在不同宿主间复用。

标准 CRUD 列表优先使用 `ProTableSun`：同一结果集可按需组合范围 Tab、独立目录/队列 Facet、宿主已有的视图、单一关键词、筛选和结果渲染器。组合维度是业务配置，不按 Tab/树/视图的排列新造工作台；状态、数据、权限、请求和持久化仍由宿主管理。跨端业务语义与原生端一致，界面按 Web/移动端适配；完整规则见[组件使用规范](https://github.com/aiyuekuang/sunxu-web/blob/main/docs/component-usage-policy.md)。

## Standard list-filter contract

Declare list query controls through `ListSchema.fields[].filter` and `ListSchema.query.fields`. `toolbarLeadingContent` is reserved for list actions and non-query view switches; do not put page-owned date pickers, selects, or search inputs there. Domain-specific filter behavior belongs in a registered schema filter or `optionSources`.

The package ships the `check-list-custom-filters` AST checker. It checks custom renderer binding and rejects query controls in a standard list's `toolbarLeadingContent`. Consumers must invoke this component-owned command from both lint and production-build gates:

```json
{
  "scripts": {
    "check:sunxu-contract": "check-list-custom-filters src",
    "lint": "npm run check:sunxu-contract && tsc --noEmit",
    "build": "npm run check:sunxu-contract && your-existing-build-command"
  }
}
```

## 本地开发

```bash
npm install
npm run dev
```

目录页是可运行的组件文档示例。包与目录分别构建：

```bash
npm run typecheck
npm run build
```
