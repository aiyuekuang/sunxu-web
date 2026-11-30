# ProTableSun 标题移除验证

## 结果

`ProTableSun` 仍接受旧 schema 的 `title` 字段以保持兼容，但不再把它渲染进列表结果工具栏。组件目录示例有意保留 `title: '产品目录'`，用于确认有标题输入时 DOM 仍没有对应标题节点。

1280×720 的实际组件目录截图和 DOM 几何通过验证：标题节点数为 0，标题文本不在渲染文本中；结果工具栏宽度与 `scrollWidth` 均为 884px，文档 `clientWidth/scrollWidth` 均为 1280px。结果工具栏关键控件间距实测为 8px。截图：[`protable-sun-no-title-wide.jpg`](./protable-sun-no-title-wide.jpg)。

此前在 900×900 视口也观察到标题节点数为 0、工具栏换行且无横向溢出，实测垂直间距为 8px。但该截图只保存在临时目录，归档前被清理；账本将该响应式 seam 标为 `UNVERIFIED`，没有把它计为通过。顶部可见的宿主灰色工作区框在 1280×720 截图中四周量得 12px；内容区下边超出该截图，因此 surface frame gate 也保留 `UNVERIFIED`。

## 页面与组件状态

- 路由：本地 Sunxu Web 组件目录 → CRUD 列表工作台。
- 状态：复杂视图示例，正常列表；schema 保留旧标题 `产品目录`。
- 视口：已归档截图为 1280×720；900×900 的几何观察保留在 [`spacing-audit.json`](./spacing-audit.json)，截图未归档。
- 主仓依赖：`mes-admin` 目前仍锁定 `sunxu-web` Git 依赖 `9814b8227ea14ec5aff5465367c2680f2c1437cf`。因此这次共享组件源码变更需随新组件版本发布并更新宿主依赖后，MES 当前安装版本才会生效；本验证不代表该旧依赖版本已更新。

## 验证命令

- `npm run typecheck` — PASS。
- `npm run build` — PASS；构建仅报告既有 bundle chunk size 警告。
- 未运行测试套件。
- `python3 "/Users/suconnect/.codex/skills/ui-ux-pro-max/scripts/validate_spacing_audit.py" "docs/verification/protable-sun-title-removal-2026-11-30/spacing-audit.json"` — `PASS WITH UNVERIFIED`，退出码 `3`；唯一未验证项是未归档的 900×900 响应式截图和截图视口外的 surface 下边。
