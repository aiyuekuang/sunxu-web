# Sunxu Web 初始化与复用记录

## sunxu-web@0.7.5 侧栏主题扩展

- 为 `BusinessSideNavView` 增加主项选中背景、文字、阴影、图标与子项指示线的可选 CSS 令牌，保持未配置时的原有样式。
- 共享表格支持独立的表头背景与文字令牌，并让默认背景继承 Ant Design 表头配置。
- 宿主负责品牌配色、菜单和路由，组件负责导航呈现。目录示例展示浅色侧栏配置。
- 类型检查与组件库构建通过。真实浏览器渲染为 UNVERIFIED。

## sunxu-web@0.7.4 筛选导航布局（2026-12-21）

- 将筛选分组导航移到抽屉标题下方，导航与抽屉等宽，字段区独立滚动。增加选中下划线和滚动联动。
- 实际渲染与键盘操作为 UNVERIFIED。

## sunxu-web@0.7.3 筛选导航修复（2026-12-21）

- 修复列表筛选抽屉分组导航滚动后离开视野的问题。导航吸顶，分组定位预留导航实际高度。
- 类型检查、组件库和目录构建通过。实际渲染与键盘操作为 UNVERIFIED。

## sunxu-web@0.7.2 组件包（2026-12-21）

- 包含 958d7fb 的单据表单分组导航吸顶、滚动定位和窄屏横向滚动改进，以及此前 0.7.1 的后续组件变更。
- 验证通过类型检查、组件库和目录构建。目录构建保留既有的大包提示。吸顶与窄屏的实际渲染证据为 UNVERIFIED。
- 本次通过宿主项目内置安装包分发。当前公共 npm 登录不可用，未发布至公共 registry。

## sunxu-web@0.5.13 发布（2026-12-10）

- 范围：发布列表快速筛选原生控件、筛选尺寸与可访问名称改进，以及 schema 筛选绑定检查；此前 0.5.12 后的 3 个 `main` 提交均包含在内。
- 源码：`main` 提交 `d0cd373af9731f1c7d30e1a045877a93944185ff`，已推送到 `origin/main`。
- 发布：npm `latest`；包摘要 `sha512-JrbSxYqStOkyflEoM+gwbpsIvHkUd1LzCpLF/YQil8tUxu83CLSEHdojEzAAfQlxlPkgzsohqGHLp2M7kXjiVw==`，SHA-1 `f95d26c5f9c34ba1ff86b5218a5defa018d22733`。
- 验证：`npm run typecheck`、`npm run build`、`npm pack --dry-run` 及 registry 版本、标签、`gitHead` 和摘要回读通过。目录构建报告既有的 500 kB chunk 提示；npm 发布提示 `bin` 元数据规范化，registry 回读确认命令名和目标路径未改变。
- 数据迁移/备份：无；此次仅发布组件库包，不修改运行时数据或服务端结构。回退版本为已发布的 `0.5.12`；本次发布成功，无需回退。

## Ant Design 弃用 API 清理（2026-12-07）

- 将备份目录选择、物料图纸和打印记录中的 Ant Design `List` 迁移为 `Listy`，并显式声明每项的 `rowKey`；加载与空态由既有 `Spin` / `Empty` 承载。
- Sunxu 根出口不再导出已弃用的 Ant Design `List`，改为直接导出 `Listy`；目录映射同步记录其 `items`、`itemRender` 和必填 `rowKey` 接入方式。
- `DocumentModalForm` 不再接受或转换 `maskClosable`，仅通过 `modalProps.mask.closable` 控制遮罩；`destroyOnClose` 和 `Statistic.valueStyle` 在当前运行时代码中没有直接用法。
- 验证范围：全仓源码二次搜索、类型检查和构建；真实页面渲染未在本任务中运行。

## 上游直通出口类型覆盖补齐（2026-12-10）

- 在 `src/upstream.ts` 补齐接入项目已使用的 Ant Design 输入、表格、上传、菜单类型，以及 Pro Components 表单、布局和查询类型/工具；新增缺少的通用图标直通出口。
- 保持这些出口为上游原生 API；不新增组件包装或宿主业务行为。Ant Design `List` 继续使用 `Listy` 公开契约。
- 验证：`npm run build:lib` 通过；未运行测试。该改动尚未发布到 npm。

## 行操作菜单重复嵌套（2026-11-28）

- Tel Admin 客户列表将完整的 `RowActions` 返回在 `ResizableProTable` 的 `option` 列；适配器此前只识别 `TableActions`，把 `RowActions` 再当作普通动作包进 `TableActions`，导致出现双层三点菜单。
- `ResizableProTable` 现在识别并保留 `RowActions` 与 `TableActions`，也覆盖被 `Fragment` 或 AntD `Space` 包裹的情形；其他宿主自有完整菜单仍通过 `markCompleteActionMenuColumn` 标记。
- 目录“ResizableProTable：完整列表行为”示例将 `RowActions` 放在 AntD `Space` 中，验证常见包装也不会触发二次收纳；1440×900 展开态只有“编辑 / 查看”两项，390×844 下仅表格内部横向滚动。Tel Admin `/customers` 本地夹具也已验证直接返回 `RowActions` 时只有一个触发器。证据见 `docs/verification/row-actions-menu-2026-11-28/`；生产授权路由仍需部署后复核。

## 来源与边界

- 目标：`https://github.com/aiyuekuang/sunxu-web.git`，本地路径 `../sunxu-web`；仓库克隆时为空。
- 参考：相邻 `../sunxu` 项目，HEAD `9617250e05c7dbb9413fa81053c7730bbe31fdfc`。
- 参考 Sunxu 工作区盘点时存在未提交变更；未从中直接复制运行时代码。映射依据为其现有公开导出、`README.md`、`docs/component-migration.md` 和主题 token 定义；Web 组件均按 Ant Design / Pro Components 重新实现。
- MES Web 管理端固定提交 `133e8673e92c24119024f9b4fbcfe2ce5247bf79` 的共享组件目录最初纳入通用层盘点；2026-11-19 曾扩展适配范围，2026-11-26 又按组件层级与业务领域归一化，详见下方两次记录。

## 组件归一化调整（2026-11-26）

- 后续架构决策取代 2026-11-19 将组件分成“通用层 + MES UI 套件”的产品边界：库内按原子、通用复合、业务复合分层，并按业务领域归类；相同业务任务在所有宿主使用同一权威实现、契约和视觉行为。
- 业务 UI 源码位于 `src/business/domains/**`，按稳定业务领域导出为 `sunxu-web/business/<domain>`；跨领域组合使用完整 `sunxu-web/business`。不提供 `sunxu-web/mes` 子路径、不保留产品专属组件别名或兼容层。
- 状态字典标签、徽标和文本收敛到根出口 `StatusDisplay`；业务状态类型使用中性 `StatusMap`。
- 重复的上下文帮助浮层收敛到根出口 `ContextualHelp`；导入流程和业务表单改为复用该实现。
- `IntegrationGuideContent` 的接口字段、事件和接入说明属于宿主产品知识，已从业务组件库移回宿主路由；库保留接收 `children` 的通用 `IntegrationGuideLink`。
- 已更新工程指南、设计规范、组件契约、组件使用映射、组件来源清单和目录示例。消费端统一改用根出口和稳定领域入口；旧用户持久化偏好由宿主启动时一次性迁移，组件库不识别产品旧键，也不保留旧组件 API。

## 适配策略

| 事项 | 策略 | 目标 |
|---|---|---|
| 颜色、间距、字阶、圆角和动效 | 按 Web 单位与 AntD token 适配 | `src/theme/**`, `design-system/sunxu-web/MASTER.md` |
| 页面容器、标题、工具栏和 footer | 重新实现 Web 语义布局 | `src/components/PageContainers.tsx`, `PageHeader.tsx` |
| Pro 页面组件 | 使用 AntD/Pro 权威实现 | `SectionCard`, `MetricCard`, `DetailCard` 等 |
| 筛选、状态选择 | 按 Web radiogroup/search 语义组合 | `StatusTabs`, `FilterBar` |
| 身份摘要、设置行、错误/权限边界 | 保留通用职责，使用 Web 语义元素 | `ProfileIdentity`, `SettingsRow`, `ErrorBoundary`, `PermissionGuard` |
| RN 手势、安全区/键盘与宿主 API | 不复制到 Web runtime | 见 `component-inventory.md` |
| 文档组件目录 | 提供可运行示例和映射查询 | `examples/catalog/**` |

## 当前差异与未完成项

- 本仓库使用 Ant Design 6 与 Pro Components 3 beta；它不与 Sunxu React Native 的组件 API 或 peer dependency 兼容。
- 上游同名组件由上游拥有，不建立永久兼容包装层。
- 目录页展示的是契约示例和组件映射，不代表每个宿主页面已经接入。
- 每个可见 wrapper 的最终视口截图、DOM 几何、键盘/读屏和主题验收在 `docs/verification/` 记录；没有记录的状态标 `UNVERIFIED`。

## 标准 CRUD 列表改为 ListSchema + Ant Design（2026-11-28）

- 复核 ProTable / ProForm 的 schema 设计、字段注册、查询状态和列状态后，确定采用有价值的配置模型与交互原则，不复制 ProComponents 源码，也不把 ProTable / ProForm 作为标准工作台渲染内核。新标准列表固定由 Ant Design `Form`、`Table`、`Input`、`Select`、`DatePicker`、`Drawer` 等基础控件实现；Sunxu 负责稳定的列表布局与交互，宿主注入请求、候选数据、权限结果、持久化与业务副作用。
- `ProTableSun` 的唯一列表 UI 配置入口为 `schema: ListSchema<Row, FilterValues, Summary>`。字段目录以稳定 `key` / `title` 标识业务字段；需要成为表格列时使用 `dataIndex` 或 `getValue`，筛选字段用 `filter` 描述，列与筛选可单独或同时配置。列表级的 `query`、`scopes`、`table`、`pagination`、`selection`、`rowActions`、`toolbar`、`views`、`states` 描述筛选、范围、列、分页、操作、视图和状态。请求模式使用 `request(params, { signal, reason })`；本地受控模式使用 `dataSource + queryController`。宿主能力通过 option source、renderer registry、view/selection/preference controller、action availability 和显式回调接入。
- 新契约不提供旧 `tableProps`、`renderTable`、`results`、`proTableSearch` 等插槽 API，不提供 Pro schema 导入/自动转换，也不保留旧签名别名。字段数策略、筛选 surface、视图快照、列偏好与请求语义以 `docs/component-contracts.md`、`docs/component-usage-policy.md` 和 `src/components/listSchema.types.ts` 为准。
- 目录示例 `examples/catalog/ProTableSunPage.tsx` 已从旧插槽组合迁为 `ListSchema`，覆盖普通/复杂筛选、关键词、范围和状态、保存视图、列偏好、分页、选择、工具栏与标准 AntD Table。目录编辑对话框仍使用 AntD Form；不把业务 CRUD 提交塞入通用列表 schema。
- `src/business/domains/quality/FqcRulesPanel.tsx` 已迁到 `ProTableSun + ListSchema`，接入物料/系列筛选、服务端请求、列表操作和宿主能力；规则新增/编辑仍使用 ProForm，因为它是业务表单而非列表查询 schema。
- 新增独立通用 `SchemaForm` / `FormSchema`，由 AntD Form 和基础控件渲染可配置的标准单记录字段、分组、条件、校验和栅格布局；Catalog 新增“Schema 表单”示例。它不复制、包装或转换 ProForm，复杂表单和 ProForm 高层能力继续使用根出口直通的上游组件；表单容器、请求、远程业务候选、DTO、权限与提交副作用由宿主提供。设计与 API 见 [`FormSchema 设计`](./form-schema-design.md)，组件公开契约见 [`组件契约`](./component-contracts.md)。当前真实路由截图、窄容器几何、键盘/读屏验收仍为 `UNVERIFIED`。
- `src/business/domains/procurement/PurchaseOrderDetailLedger.tsx` 的高业务密度采购台账继续使用 `ListScreenContainer + ResizableProTable`，保留专属筛选、视图、批量收货、费用/质检权限、导出和打印接缝；它是经过场景判断保留的领域台账，不作为 `ProTableSun` 的可插拔表格实现，也不表示其页面已完成 ListSchema 迁移。
- 基线 MES 包含 421 个页面源文件、251 个直接表格声明和 64 个共享列表壳调用（34 个 `CrudListWorkbench`、30 个 `ListPageShell`）。64/64 调用点现已完成只读静态语义审计，逐项记录可见结果字段、查询/服务 mapper、权限和额外动作，并给出迁入或保留领域列表的理由：21 个建议直接迁入 schema、28 个建议迁入 schema 并由宿主保留动作/表单/导入导出、15 个建议保留领域复合列表。MES 来源仓未修改。该盘点不等于迁移完成或端到端业务验证；后端 DTO、服务端权限/租户、运行时字段与交互仍需在真实消费工程单独核实。详见 [`MES 列表调用点语义审计`](./mes-list-callsite-audit.md)、[`ListSchema 设计`](./list-schema-design-2026-11-28.md) 和 [`字段静态快照`](./migrations/mes-list-schema-field-inventory-2026-11-28.json)。
- 本轮目录真实路由已在 1440×900 与 390×844 检查标准筛选、高级筛选 Drawer、复杂视图、Facet、列设置、表格内部横向滚动和 `height:'fill'`；schema 错误为 0，页面无横向溢出，控制台错误/告警为 0。截图和 DOM 几何见 [`docs/verification/list-schema-2026-11-28/README.md`](./verification/list-schema-2026-11-28/README.md)。该确定性目录示例不覆盖真实 MES 服务/权限接线、键盘/读屏、深色主题及未渲染的交叉组合；这些状态继续为 `UNVERIFIED`。

## CRUD 列表表格适配插槽（历史决策，2026-11-28 已被取代）

- 历史背景：当时评审发现部分宿主已有列宽拖拽等表格能力，担心工作台直接渲染内置表格会丢失这些交互，因此曾选择增加 `renderTable` 适配插槽，并规定默认走 ProTable。
- 上述“长期保留 `renderTable` / 默认渲染 ProTable”的决策已由本记录中的“标准 CRUD 列表改为 ListSchema + Ant Design”取代。`renderTable` 与默认 ProTable 不再是当前 API 或后续标准实现方向；迁移时应逐项把通用列表能力建模到 ListSchema，把领域专属结果区留在领域组件。
- `renderTable` 契约曾写入旧版组件文档和 Catalog 组合示例；这些内容已按新契约更新。历史记录只用于解释此前的表格边界讨论，不作为新的消费方式。
- 页面容器新增 `as="main|section"` 语义根元素；工作台默认嵌入现有应用 landmark，避免 CRM / 组件目录应用中出现嵌套 `<main>`。
- ESM 发布构建将 React JSX runtimes 标记为外部依赖；真实 Umi 页面曾因打包的 `require('react')` 白屏，此次通过目录路由运行验证修正。
- 包版本提升并发布为 `sunxu-web@0.2.1`；CRM Web 已将依赖范围和 lockfile 更新到 0.2.1。
- 当时的发布门禁要求源码与目录通过类型检查、构建；未实际渲染的适配状态继续标记为 `UNVERIFIED`。该条是 0.2.1 发布记录，不构成当前 `ProTableSun` 使用 `renderTable` 或默认 ProTable 的依据。

## MES Web 基线组件库引入（2026-11-10）

- 正确来源是 Web 管理端仓库 `../mes-main/mes-admin`，分支 `main-买断版本`，固定提交 `133e8673e92c24119024f9b4fbcfe2ce5247bf79`；本次只从提交对象读取，未读取来源工作区中 26 个未提交文件的内容，也未修改来源仓库。
- 盘点范围为来源 `src/components/**` 的全部 193 个跟踪文件：145 个运行时代码文件、45 个测试文件、3 个样式文件。页面私有组件和 App 组件均不在来源范围内。
- 4 个可复用 Web 源文件适配为目标 API：`DocumentLineEditableTable` + `DocumentLineBatchSettings` → `EditableDetailTable` / `BatchFieldSettingsButton`；`RemoteSelect` → `RemoteSelect`；`TableLongText` → `LongText`。远程数据、行模型、字段校验、权限和业务联动由宿主提供。
- 其余源码逐文件记录为目标已有契约、Ant Design / Pro Components 原生实现、宿主职责、MES 领域排除、待评估或来源测试/样式，见 [`docs/migrations/mes-web-components.json`](./migrations/mes-web-components.json)。该清单含固定提交中每个文件的 SHA-256。
- 之前错误引用的 MES App 清单与截图已撤下；App 与这份 Web 共享组件迁移无直接关系。

## MES UI 套件扩展（2026-11-19，已由 2026-11-26 归一化决策取代）

- 当时曾决定将 Sunxu Web 扩展为“通用组件层 + MES UI 套件”，本节以下记录该阶段的实施过程；该产品边界已被 2026-11-26 的通用领域架构取代。
- MES 当前使用的 Ant Design、Pro Components 和图标组件由 `src/upstream.ts` 直通导出；它们仍由上游实现和维护，不在 Sunxu 再造包装组件。
- 当时基于 MES 实现核对的业务 UI 位于 `src/mes/**`，从 `sunxu-web/mes` 子路径导出；该产品命名目录已在 2026-11-26 归并到 `src/business/domains/**`，由中性根/领域出口发布。API 请求、路由、权限判断与业务副作用始终由宿主通过 props、回调或适配器注入。
- 页面路由和页面控制器仍留在 `mes-admin`。迁移范围以 [MES 当前组件导入快照](./migrations/mes-admin-component-usage-2026-11-19.json) 和 [MES 公共组件逐文件清单](./migrations/mes-admin-src-components-2026-11-19.json) 为准；每条记录须映射到通用层、MES 套件、上游直通出口或宿主控制器，不得静默丢弃。
- 当时建立过独立 `sunxu-web/mes` 运行时出口并逐步迁入组件；该出口和产品别名已于 2026-11-26 删除，当前公开 API 以根出口和 `sunxu-web/business/<domain>` 为准。
- `DocumentModalForm` 按当前 MES 行为重新适配到 Sunxu 命名空间和 Ant Design tokens，保留完整 `ModalForm` props、标签工作区定位、视口全屏选项、最小化草稿保留、还原条、open 状态重置及语义样式槽合并；请求和路由仍由宿主控制。最终读屏器流程为 `UNVERIFIED`。
- MES `ResizableTable.tsx` 以 `mes-admin` 分支 `main-买断版本` 的提交 `e185f6b68b6d8ef94ed0b5312340e1952be5f2f1` 为行为基线（源文件 SHA-256 `f86cf0b9bc988036ddcce0246b48627ea80dcf25607d8db29cc721f99e542c3e`，3,699 行）。Sunxu 版本为 3,780 行的适配移植：列宽钩子、MES 表格工具、列状态/导出布局、Umi 权限接缝改为 `BusinessUiProvider` 能力注入；不读取或修改 `mes-admin` 工作区文件，也没有将来源文件原样不加处理地复制进通用层。
- 套件导出 `ResizableProTable` / `ResizableTable`、`TableActions`、`TableDensityOption`、`TableEmpty` 和 `useTableExportLayout`。保留源行为后，排序标记改为叠加到最终表格列，避免 ProTable 恢复已保存排序时改变列宽 hook 的输入并把已保存宽度覆盖回默认值。
- 此前表格/单据批次后，账本中已有实现的 MES/通用组件引用从 9 项增至 16 项；待补实现从 75 项降至 71 项，需按变更源契约复核从 19 项降至 16 项。
- 第二批从同一固定 MES 提交 `e185f6b68b6d8ef94ed0b5312340e1952be5f2f1` 核对并适配 `AmountText`、`AmountPolicySnapshotTag`、`DateText`、`UserText`、`DefaultRouteHint`、`CustomerMaterialCell` 和 `EntityThumbnail`。它们保留源格式、回退、快照解析、推荐路线提示、客户别名/内部物料并列、排序取值、图片 fallback/预览及行事件隔离；金额策略和路线 API 改为宿主注入。代码经契约适配，不将 MES 服务依赖或权限状态复制进 Sunxu。
- `EntityThumbnail` 未传 `size` 时读取 Ant Design 主题 `controlHeight`，与 MES 原有主题尺寸保持一致；调用方传入的显式尺寸仍优先。
- 七项均已从 `sunxu-web/mes` 导出，并加入 MES 套件目录的金额显隐、快照 Popover、日期/用户回退、推荐工艺路线、客户物料规格和图片预览示例。契约细节和完整覆盖账本同步更新；这一批没有替换 `mes-admin` 消费页面。
- 更新后账本中已有实现的 MES/通用组件引用为 23 项，待补实现为 64 项，需按变更源契约复核仍为 16 项；运行时源文件中已实现为 21 项、待补为 82 项。实现数仅表示套件已有组件契约，不代表已迁移 MES 页面调用点。
- `ResizableTable` 真实目录路由的列宽拖拽与排序后刷新、列显隐与导出列数、密度、空态、双击回调、服务端/本地排序、汇总、视口高度及窄屏键盘横向滚动证据见 [`docs/verification/mes-resizable-table-2026-11-20/README.md`](./verification/mes-resizable-table-2026-11-20/README.md)。

## MES 组件覆盖扩展（2026-11-21）

- 本轮来源固定为 `mes-admin@8f3eb022977ee3fe4bff856f1bcf1b2fd5f625e8`；来源工作区仅用于读取和哈希核对，不修改来源代码。逐条映射与每个页面组件源文件的当前状态见 [覆盖账本](./migrations/mes-admin-component-coverage-2026-11-20.json)。
- 新增的 MES UI 套件实现继续使用 AntD/Pro 能力，并把数据服务、权限结果、路由、上传/打印窗口、字典和业务反馈通过 types 明确注入。目录示例用于展示消费接法；非 JSX 的工单临时报工二维码打印 helper 单独登记在 `supplemental_page_local_ui_helpers`，不混入 JSX 引用计数。
- 本轮完成的页面局部迁移包括仪表盘快捷入口、公式设计器、FQC 规则面板、BOM 展开请购与 BOM 专属导入工作台、GLB 模型查看器、MES 集成指南内容、网格打印设计器、采购询价/申请/订单/退料、销售报价、生产领料/入库明细台账、库存盘点/调拨/转换明细台账、7 项生产排程工作流、工单批量报工、工单缺料/供料处理、外协订单台账/进度抽屉及临时报工二维码打印 helper；服务器信息卡、工艺 IPQC 配置和班次日历等同批组件的能力边界与来源哈希同步记入组件契约和目录。当前账本覆盖 627 个运行时组件引用：328 项实现于 Sunxu MES 套件，245 项映射至通用/上游公开出口，53 项当前标记在宿主层，1 项为工作区实现。页面局部组件源文件中 195/204 完整迁入，9 项确认为页面/内容控制器留在 MES，组件源文件待迁移数为 0。MES 消费端替换与真实宿主视觉验收仍待后续完成。
- 页面源文件 `coverage_state` 中，`MIGRATED_TO_SUNXU_MES` 表示 UI 已迁入；`HOST_SCOPE_CONFIRMED` 表示经源码核对属于完整 MES 路由/控制器，继续由宿主拥有；`REVIEW_PENDING_OR_PARTIAL` 才表示组件迁移仍待处理。9 个确认保留项是 BusinessInvoice 详情/列表、采购价目表、集成 API 凭据/内核/Webhook 页面及销售交付/订单/价目表路由；集成指南正文和网格打印设计器已迁入 Sunxu，模板保存/发布与页面路由仍由 MES 宿主负责。
- 以上新组件尚未完成真实 MES 宿主接线与浏览器视口/DOM 几何验收，均保持 `UNVERIFIED`。当前批次先补齐套件和契约，MES 消费端替换仍按用户确认的顺序后续逐项执行。

### MES 消费端首批高复杂度清单（10/10 已接入）

完整替换范围以覆盖账本 `page_component_source_snapshot.files` 为准：195 个页面局部组件源、228 个组件符号引用、518 处 JSX 使用；9 个 `HOST_SCOPE_CONFIRMED` 页面/控制器不替换。账本为每个迁入源文件记录了对应 Sunxu 目标文件。下表 10 项是近期补齐、宿主接线复杂度较高的首批组件，不代表完整迁移范围。其余组件按业务域逐批处理，并在账本中逐条核销：

| 业务域 | 源组件文件 | 符号引用 | JSX 使用 |
|---|---:|---:|---:|
| 生产 | 40 | 46 | 60 |
| 销售 | 27 | 36 | 52 |
| 仓库 | 25 | 27 | 90 |
| 采购 | 22 | 24 | 34 |
| 会计 | 19 | 22 | 24 |
| 物料 | 13 | 16 | 17 |
| 业务发票 | 11 | 11 | 14 |
| 质量 | 8 | 9 | 11 |
| 系统 | 8 | 11 | 95 |
| 大屏 | 7 | 8 | 94 |
| 财务 | 6 | 6 | 9 |
| 资金 | 3 | 4 | 4 |
| 设备 | 2 | 3 | 5 |
| 集成 | 2 | 3 | 7 |
| 仪表盘 | 1 | 1 | 1 |
| 临时报工 | 1 | 1 | 1 |

替换调用点时保留现有页面/本地 `detail-ledger` 的服务、权限、URL、保存视图、路由和副作用；可保留薄宿主适配层，再把 Sunxu 组件渲染在原调用位置。

| Sunxu 组件 | MES 调用点 | 必须由宿主保留或注入 | 状态 |
|---|---|---|---|
| `GridPrintDesigner` | `src/pages/system/print/templates/index.tsx` | 稳定引用的字段/样例 `dataSource`，先按权限筛字段；纸张参数、预览、模板保存/发布、打印和路由 | 已接入 |
| `PurchaseInquiryDetailLedger` | `src/pages/purchase/inquiries/index.tsx` | 列表/导出、权限、供应商/物料候选、动态列、保存视图、批量打印和询价单导航 | 已接入 |
| `PurchaseRequisitionDetailLedger` | `src/pages/purchase/requisitions/index.tsx` + `purchase-requisition-detail-ledger-adapter.tsx` | URL 状态校验、keep-alive 回页刷新、数量/状态视图、行操作权限、查看订单回调和保存视图；旧独立页已由重定向路由替代 | 已接入 |
| `PurchaseRequisitionItemsTable` | `src/pages/purchase/requisitions/index.tsx` 展开行 | 保留物料优先列序、需求/已下单/剩余数量、供应商/采购日期、缺失到货日期提示、行号/备注/审计日期；MES 注入单位/数量/日期格式和行数据 | 已接入；Catalog/SSR 与 1280×900 / 390×844 E2 通过（见 `docs/verification/purchase-requisition-items-table-2026-11-22/`）；真实 Admin 路由视觉验收 `UNVERIFIED` |
| `InternalIssueDetailLedger` | `src/pages/warehouse/internal-issue/index.tsx` | 列表/导出、权限、动态字段、保存视图、详情/新建及行操作、打印 | 已接入 |
| `ProductionReceiptDetailLedger` | `src/pages/warehouse/production-receipts/index.tsx` | 列表/导出、物料/仓库/仓位候选、权限、动态列、保存视图、详情和批量打印 | 已接入 |
| `PurchaseReturnDetailLedger` | `src/pages/purchase/returns/index.tsx` | 列表/导出、详情/交易导航、权限、保存视图和 keep-alive 刷新；编辑/退库弹窗与成功刷新、价格权限、字典/动态字段 | 已接入 |
| `QuotationDetailLedger` | `src/pages/sales/quotations/index.tsx` | URL 状态规范化与业务月日期、列表/导出/打印、保存视图和 keep-alive 刷新、价格权限、绑定物料弹窗和查看订单 | 已接入 |
| `MaterialIssueDetailLedger` | `src/pages/warehouse/material-issue/index.tsx` | 列表/导出、权限/动态字段、保存视图、完成/取消/打印等行操作、详情/新建导航 | 已接入 |
| `PurchaseReceiptDetailLedger` | `src/pages/warehouse/receipts/index.tsx` | URL 采购单/明细筛选、列表/导出、保存视图和 keep-alive 刷新；收货/退货展开、价格权限、质检、成本/编辑/退库动作和分类型打印 | 已接入 |
| `PurchaseOrderDetailLedger` | `src/pages/purchase/orders/index.tsx` | `onlyInTransit` 初始化、保存视图和 keep-alive 刷新、价格权限；同供应商批量收货限制/表单、费用/质检权限、行操作和打印 | 已接入 |

## MES 消费端替换进展（2026-11-22）

- 本批已把采购订单筛选/视图、采购退料、销售报价物料绑定、入库质检、质量检验动作、销售退货、销售出库详情/明细/动作、库存盘点明细、生产工单表单/批量报工、生产班次日历和排程甘特视图接到 `sunxu-web/mes`。各调用点保留在原路由与原结果区；MES 继续提供服务请求、权限、字典/自定义字段、导航、打印和成功后的刷新。
- 销售出库编辑入口由 Sunxu `SaleDeliveryEditorModal` 承载，MES 页面通过 `renderEmbeddedEditor` 渲染宿主编辑器；旧出库菜单、抽屉、行面板和台账重复 UI 已删除。Sunxu 目标保留本地用户布局：详情抽屉 `90vw`，明细按 max-content 横向滚动，且不用额外 Card 包装。
- 生产甘特使用 Sunxu `ProductionScheduleGanttView`。宿主可配置待排产面板位置、容量条位置和右键是否选择记录；MES 设置为旧版右侧待排产面板、底部容量条及右键清空选择。Sunxu 未排产卡片的单击排产动作可选，MES 未提供时不显示，以维持旧版拖放交互。
- 本批验证：mes-admin 相关 Jest 20 suites / 244 tests 通过；Admin 生产构建通过；Sunxu `npm run build`、`npm run typecheck` 和 Admin `check:sunxu-contract` 通过。Sunxu 当前组件契约版本仍需在消费端更新到本批新提交后，Admin 最终锁定类型检查再复核。
- 本地开发 UI 因 `useAmountDisplay` 从未就绪的 access provider 读取 `canViewPrices` 而崩溃，且后端代理 `127.0.0.1:6033` 不可用；本批真实业务路由的截图、视口和 DOM 几何验收为 `UNVERIFIED`。Gantt 排程面板的响应式几何也需要在正常宿主会话中复核。
- 这只是消费端替换进展，不代表 MES 所有共享组件引用都已迁完。尚余组件继续按原固定覆盖账本和逐模块 AST 导入盘点核销；迁移期间不得把 `HOST` 分类视为排除理由，宿主能力仍可通过 Sunxu capabilities 注入。

## 单据行自定义字段列 helper（2026-11-22）

- 将 Admin 本地 `documentLineCustomFieldColumns.tsx` 的单据行自定义字段规则与列 UI helper 迁入 `src/mes/components/documentLineCustomFieldColumns.tsx` 并从 `sunxu-web/mes` 导出；FormItems 与新列 helper 共用字段显隐/排序、选项、必填和日期转换规则。schema、API、权限、行数据策略和持久化仍由 MES 宿主负责。
- 公共契约保留显隐/宽度、表单值、payload、公式只读列、AntD/Pro 列、systemFields 投影、稀疏行密集化、quantity→qty 回退、按行序应用预览及聚合非法值返回 null；9 条 Node 契约测试覆盖 Admin 原有 helper 断言。
- 验证：9/9 契约测试、`npm run typecheck`、`npm run build:lib`、`npm run build:catalog` 通过。Catalog 浏览器示例在 1440×960 与 390×844 视口呈现；DOM 读数分别为页面宽度 1440/390 且 `scrollWidth` 均等于视口宽度，卡片宽 1118/324px、卡片内容 `scrollWidth` 均未超过自身宽度；应用模拟公式预览可见行值更新，未捕获页面级 JS 错误。截图与几何记录见 [`docs/verification/document-line-custom-fields-2026-11-22/README.md`](./verification/document-line-custom-fields-2026-11-22/README.md)。
- 该浏览器证据只覆盖组件目录的本地确定性示例；真实 MES 路由、宿主 API 接线、键盘路径、深色主题及真实页面内表格横向滚动仍未验收，保持 `UNVERIFIED`。当前开发宿主启动会被未初始化的 access provider 与不可用的本地 API 代理阻断。

## MES 公共控件与详情容器收口（2026-11-22）

- 表单/字典控件复核确认请求、权限、字典状态、帮助文案、校验、只读与禁用属性均由既有 `sunxu-web/mes` 控件完整承载；修复配置入口链接可访问名称缺少可见操作文案的问题，并加入 SSR 回归覆盖权限隐藏与名称包含可见文案。
- `SendAttachmentRow` 不再直接调用库内文件下载 helper。采购单和报价的附件下载由 Admin 宿主 `downloadAttachment` capability 执行；没有下载 capability 时仍可预览授权附件，但不显示下载按钮。无附件的对账单发送流程无需额外 capability。
- 新增 `MesDetailPageContainer`，用于组合 `DetailScreenContainer`、MES 标题/状态/操作、面包屑、宿主审批节点、正文和固定页脚；数据加载、keep-alive、路由、权限与审批 API 仍由宿主拥有。`ListScreenContainer` 工具栏补齐窄宽换行约束，并保持在结果区紧邻位置。
- SSR 呈现验证 10 项通过；Sunxu 类型检查和构建通过。MES 类型检查与生产构建在更新依赖提交后执行。真实浏览器点击流程、实际 MES 页面截图与 DOM 几何仍为 `UNVERIFIED`。

## MES 宿主壳层与顶栏组件收口（2026-11-22）

- `AnnouncementBanner`、`MenuSearch`、`BusinessSideNav` 的公告、搜索框和侧栏呈现已由 `MesAnnouncementBanner`、`MesMenuSearchInput`、`MesBusinessSideNavView` 承载。公告请求/轮询、菜单搜索快捷键、权限过滤、路径判断、导航与菜单历史仍由 Admin 注入。
- MES 的纯图标顶栏操作统一使用通用 `HeaderActionButton`；提示、徽标、弹层、权限、请求、主题持久化和 ProLayout 更新仍由宿主控制。通知、主题选项、应用下载和支持联系方式呈现分别由 `MesNotificationPanel`、`MesThemeOptionsPanel`、`MesAppDownloadPanel`、`MesSupportQRCode` 提供，二维码 renderer 与值由宿主注入。
- `DetailPageShell` 的公共详情标题、状态、审批插槽、正文、操作区和加载/错误/空态使用 `MesDetailPageContainer`。数据加载、重试、路由、keep-alive、授权结果、审批服务和页面差异仍归 Admin。
- `MesNotificationPanel` 用 Ant Design `Listy` 重组通知项，保持小列表非虚拟化、标题/摘要/时间布局及单条已读按钮语义，避免继续使用 AntD 6 已弃用的 `List`。
- 新增组件均在 `MesPatternComponentsDemo` 有可运行的宿主注入示例，并同步更新组件映射与契约。定向 SSR/契约测试 25 项、Sunxu 类型检查及通用层/MES 套件/目录构建通过；Admin 精确依赖锁定后的类型检查、契约检查和生产构建待完成。
- 真实 MES 页面仍无法启动：`useAmountDisplay` 在 access provider 尚未初始化时读取权限导致崩溃，且 API 代理 `127.0.0.1:6033` 不可用；工具链不能读取此前授权测试会话的 DOM。因此真实路由、视口截图、键盘流程和几何/溢出为 `UNVERIFIED`。

detail-ledger 适配仍由 `src/pages/purchase/requisitions/detail-ledger.test.tsx`、`src/pages/warehouse/internal-issue/InternalIssueDetailLedger.test.ts`、`src/pages/system/print/components/grid-designer/GridPrintDesigner.test.tsx`、`src/pages/warehouse/material-issue/detail-ledger.test.tsx` 覆盖；本轮运行了 `src/pages/detail-ledger-filter-layout.test.ts`、销售报价明细、采购订单布局及采购入库明细相关测试。后续迁移继续复用这些宿主行为用例。

## 组件持久化与表格高度契约收口（2026-11-24）

- `safeStorage` 增加异常安全的 localStorage 读取；表格排序恢复、标签打印偏好和针打纸张/抬头偏好统一使用容错读写，浏览器存储不可用时回退默认值并继续渲染。
- 当时标准单列表视口高度通过 `CrudListWorkbench fill` 管理；这项工作台 API 已由 2026-11-28 的 `ListSchema.height="fill"` 配置取代。`ResizableProTable.fitContainerHeight` 当时被标记为不适用于标准新列表，但仍是该业务表格组件自己的独立 API，不是 ListSchema 兼容入口；该批次没有改动外部 `mes-admin` 调用点。
- 四个采购入库、报价、采购退货和领料账本的公开行/嵌套对象、日期快捷项及保存视图控制器类型去除 `any`，通过结构类型和 `unknown` 扩展字段保持宿主接入。
- 按 Ant Design 6.7 的新 API 迁移语义等价的 `Space`、`Drawer`、`Spin`、`AutoComplete`、`Tooltip`、`Statistic`、`Timeline`、`Select` 和 `Modal` 用法，并同步更新主数据选择器与 tooltip 配置类型；Alert 内容语义、List 结构和 InputNumber 附加控件留待单独评审。
- 新增 `npm test`，以 Node 内置测试运行器串行执行仓库 `.test.mjs` 用例，并在 GitHub Actions 中运行测试、类型检查和构建。
- 本地验证：`npm test` 66 项通过，`npm run typecheck` 通过，`npm run build` 通过；Catalog 浏览器 E2 在 1440×900 与 390×844 检查表格边界、表体分页几何和横向溢出。截图、DOM 几何与运行时提示见 [`docs/verification/sunxu-web-hardening-2026-11-24/`](./verification/sunxu-web-hardening-2026-11-24/)。Catalog 表格示例记录了列宽适配提示，Pro Components LightFilter 内部仍触发 Ant Design `labelAlign` 弃用提示；详见证据 README。
- 真实 MES Admin 路由/API/权限接线、深色主题、键盘与读屏器流程仍为 `UNVERIFIED`；宿主迁移 `fitContainerHeight` 后再移除兼容 API。

## MES Admin Sunxu Web 契约补齐（2026-12-10）

- Pro Components 3 的 MaterialFilteredSelect 搜索列使用 `formItemRender`；ResizableTable 通过 `search: false` 判断隐藏搜索栏，保持 Pro 3 API 行为。
- `MaterialFilteredSelectOption` 暴露 `serialTrackingEnabled`，让宿主能继续使用序列号追踪约束。该值仍由宿主 API 提供。
- 本地验证：`npm run typecheck`、`npm run build` 通过；寺冈 `mes-admin` 已切换到 0.5.14 vendor 包，完整生产构建通过。
- 寺冈消费端 TypeScript 仍有 150 条既有诊断；与迁移前诊断清单对照，本次没有新增诊断，并清理了 9 条原有诊断。

## ProTableSun 嵌入列表纵向滚动传递（2026-12-10）

- `layout: 'embedded'` 的标准列表将纵向滚动交还宿主页面，只约束表格的横向滚动；`height: 'fill'` 列表继续由表体拥有纵向滚动，并保留工作区边界约束。
- Sunxu Web 版本更新至 0.5.15，Tel Admin 通过本地 vendor 包同步此组件修复。
- 本地验证：`npm run typecheck`、`npm run build:lib`、Tel Admin `npm run typecheck` 和 `npm run build` 通过；未启动浏览器，实际滚轮表现仍为 `UNVERIFIED`。

## ProTableSun 路由容器所有权与填充高度契约（2026-12-11）

- `ProTableSun` 新增 `pageHeader`、`pageToolbar`、`pageContentBefore`，让标准列表路由直接由组件拥有页面容器、标题和列表前置内容；消费端不得在路由页外层重复添加页面 `div` 或 `ListScreenContainer`。
- `schema.height="fill"` 的 `.sxw-screen--fill` 成为消费端路由壳的高度协作标记；Sunxu Web 用法规则与寺冈 MES 全路由静态扫描禁止重复容器，并检查通用宿主保留填充高度。Sunxu Web 更新至 0.5.17。
- 寺冈 MES 已迁移 84 个管理端列表路由，五个多区块报表保留内容高度，两处抽屉明细保留受限填充容器；其他多列表标签页和详情面板保留各自边界。
- 本地验证：Sunxu Web `npm run typecheck`、`npm run build:lib`，MES Admin `npm run check:table-layout`、84 个受影响页面 Biome 检查、`git diff --check` 通过。整站 Admin 构建被并行 Baan 工单同步改动中的缺失生成客户端导出阻断，与本次高度修复无关。
- 未启动浏览器，实际页面 DOM 几何/溢出仍为 `UNVERIFIED`；本轮未部署或推送，待授权运行态验收。
