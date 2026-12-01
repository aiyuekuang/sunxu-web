# 筛选模块盘点与验收

## 静态盘点

盘点范围是 `mes-admin/src/pages` 的非测试页面：

- 185 个 `ProTableSun` 实例，分布在 151 个文件和 17 个业务目录。所有列表使用默认轻量/快捷筛选场景；没有页面配置 `filterPresentation`，也没有遗留 `keyword.mode` 或 `expanded/collapsible` 筛选配置。
- schema 范围入口有 5 个 `primaryTabs`、13 个 `statusFilters` 和 1 个 `facet`。它们都属于列表快捷筛选职责。
- `PageFilterBar` 只有工序任务页面一处生产使用，页面级员工/日期条件位于 Tabs 上方。
- 20 处 `Segmented` 分布在 16 个文件：4 处是真正的快捷筛选，都贴近自己的列表、任务结果或图表；8 处切换台账/报表业务上下文；8 处控制图表指标、BOM 展示、MRP 计算或审批配置。没有发现应在表单区改成分段筛选器的条件。
- 3 个 `QueryFilter` 属于 SPC 分析、对账单和利润试算等专用查询工作区。静态检查未发现其中有分段筛选器；这些路由的实际视觉状态受 MES 登录会话限制。

各列表目录实例数：

| 业务目录 | 实例数 | 业务目录 | 实例数 |
| --- | ---: | --- | ---: |
| accounting | 26 | announcement | 1 |
| business-invoices | 2 | cost-analysis | 4 |
| equipment | 13 | finance | 17 |
| funds | 6 | integration | 14 |
| material | 9 | production | 17 |
| purchase | 7 | quality | 9 |
| reports | 12 | sales | 8 |
| system | 17 | todo | 1 |
| warehouse | 22 | **合计** | **185** |

## 修复

在 `ProTableSun` 中，表单模式的分类/状态范围下拉现在可以独立触发表单栏渲染，不再被已保存视图条件隐藏；仅范围查询也能显示。已保存视图的筛选入口由视图栏单独提供，表单不再出现重复入口；无普通查询字段时不渲染空字段行或空操作行。`ListFilterBar` 仅在有字段、关键词或操作时渲染对应布局区域。

目录示例新增“仅范围筛选（含视图）”状态，覆盖“已有保存视图”和“没有普通查询字段”的边界场景。轻量筛选的原有结果工具栏外观与状态快捷筛选位置保持不变。

另外，MES Admin 当前工作区中的工艺路线页面已移除筛选字段，但请求类型和导出仍读取这些旧字段。本次清理了这些失效引用和未再使用的候选加载器；保留工作区已有的筛选移除改动。该页面文件还有其他未提交工作区修改，因此没有单独提交它。

## 视觉验收

公开 Catalog 路由在 Playwright Chromium 中检查，浏览器控制台错误数为 0：

- CRUD 列表工作台：分类/状态表单、已保存视图表单、仅范围表单、轻量快捷筛选四种状态。
- 页面级筛选：宽屏与窄屏；PageFilterBar 位于 Tabs 上方且没有边框。
- 视口：1440×1000 和 390×844。窄屏 document `scrollWidth` 等于 `clientWidth`；范围下拉按容器宽度纵向排列。
- 已保存视图 + 表单范围：两个有标签的 Select 保持可见，表单没有 Segmented、空字段区或空操作区。轻量场景继续把状态快捷筛选放在结果工具栏。

MES Admin 需要认证的实际业务路由全部标记为 `BLOCKED`：当前没有用户确认的认证测试会话，因此没有打开这些路由。附件 `geometry.json` 保存视口和 DOM 矩形；`spacing-audit.json` 保存 8 个间距接缝和边界证据。视觉间距验证器返回 `PASS`（8 seams）；这只表示公开 Catalog 中已渲染场景通过，不代表被阻塞的 MES Admin 路由已完成视觉验收。

## 验证命令

- `sunxu-web`: `npm run typecheck` — 通过。
- `sunxu-web`: `npm run build` — 通过；目录构建有既有的大型 chunk 提示。
- `mes-admin`: `npx tsc --noEmit` — 清理工艺路线残留引用后通过。
- `ui-ux-pro-max`: `python3 /Users/suconnect/.codex/skills/ui-ux-pro-max/scripts/validate_spacing_audit.py docs/verification/filter-bar-inventory-2026-12-01/spacing-audit.json` — `PASS`, 8 seams。
- 未运行测试套件。

### Modern Web Guidance

> “Use `@container` queries to create component-driven responsive layouts that adapt to their parent container's size rather than the viewport.”

表单范围栏继续使用组件容器查询控制窄屏堆叠，并在 390px 实际视口检查无页面横向溢出；没有为单个业务页面增加一次性媒体查询。
