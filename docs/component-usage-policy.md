# Sunxu Web 组件使用规范

本规范将 Web 项目中的页面场景映射到 Sunxu Web 原子组件、通用复合组件、业务复合组件和上游 Ant Design / Ant Design Pro Components。多个项目接入同一组件库时，同一业务任务复用同一权威组件、契约和视觉行为；业务差异由宿主提供的数据、能力接口和明确配置承接。`sunxu-web/business/<domain>` 是业务复合组件的权威入口；完整 `sunxu-web/business` 只用于跨领域组合。组件范围按稳定职责和业务领域确定，不按宿主产品划分。新增组件不得以宿主产品划分实现。

## MUST / ALLOWED / EXCEPTION

- **MUST**：同一场景已有语义和交互匹配的组件时，必须复用，不另做同义实现。
- **ALLOWED**：Sunxu 根出口没有匹配的上游直通项时，可以继续使用其他上游库；新增接入项目实际使用的 AntD/Pro/图标组件时，先把它加入 Sunxu 根出口清单，再切换宿主导入。
- **EXCEPTION**：单页控制器、请求实现、路由或授权决策留在宿主。稳定可复用的业务呈现和交互进入 Sunxu Web 业务组件层，通过 props、插槽和类型明确的能力接口接入宿主；一次性的业务组合留在宿主。

Sunxu Web 的基础控件权威来源是 Ant Design，复杂表单和数据页面模板使用 Ant Design Pro Components。原子组件和通用复合组件由 Sunxu Web 统一维护，业务复合组件按业务领域组织；Button、Input、Select、Modal、Drawer、Table 等基础控件通过根层直通出口提供，始终由上游维护实现。

消费端统一从 Sunxu Web 导入当前覆盖的 UI 组件：原子与通用复合组件、AntD/Pro/图标出口使用 `sunxu-web`；业务复合组件按稳定领域使用 `sunxu-web/business/<domain>`，例如 `sunxu-web/business/accounting`、`sunxu-web/business/inventory`。完整 `sunxu-web/business` 入口只用于确实需要多个领域的组合。库内不提供产品专属入口、旧名称别名或兼容契约。公开组件名、DOM 样式钩子、CSS 变量和存储键使用中性命名；应用品牌、文案及业务差异由 props、插槽或宿主能力提供。旧持久化数据如需保留，由消费宿主在启动时一次性迁移，组件库不识别产品旧键。应用入口仍显式导入 `sunxu-web/styles.css`。新增接入项目使用的上游 UI 组件时，同步加入 `src/upstream.ts` 和覆盖清单。

## 组件目录与归一化接入

宿主持续归并和扩充业务字段字典，Sunxu Web 持续归并和完善可共享的组件功能、UI、交互和内部布局。两者通过公开的类型化值、候选项、状态和事件协作。宿主维护具体业务规则、API、权限判定和流程，向组件传入所需数据与状态，并处理组件回传的事件。

- **统一目录入口。** 在 [`examples/catalog`](../examples/catalog) 的「组件目录」按用途、层级、业务领域、公开导入路径、schema 或场景标记查找组件，再查看公开契约和可运行示例。目录搜索和宿主 ESLint 共用 [组件场景清单](../tooling/eslint-plugin-sunxu-web/component-catalog.json)。新建或调整共享组件时更新清单、公开契约和示例。CI 从发布包验证每个公开组件均已登记，并核对多入口是否指向同一实现、已登记的示例入口和场景规则。组件运行和自定义 renderer 继续使用各自的公开类型与宿主注册。

### 业务表单字段字典

宿主按业务领域维护类型化的字段字典。列表筛选、页面共用筛选和录入表单遇到同一业务字段时，引用同一个稳定字段标识。字典定义字段含义、默认名称、业务值类型、选项表示和可复用的行为约定，包括变更、清空、回填，以及适用的加载、错误、禁用和只读状态。

1. **先查字段，再选控件。** 业务含义相同且业务值契约兼容时复用原条目，可反复使用的候选范围等业务差异用字典中的具名变体表达。业务含义、值契约或字段承担的业务规则有实质变化时，先登记新字段，再接入页面。以仓库为例，非线边仓和全部仓可使用同一字段的候选变体，来源仓和目标仓各自绑定到记录中的路径。同一业务字段在不同场景可按[组件能力的选择与演进](#组件能力的选择与演进)分别选用控件。
2. **页面绑定实际场景。** 页面从字典选取字段及适用变体，配置本场景的字段路径、候选上下文、默认值、依赖、必填、校验和布局。宿主负责权限、候选请求、草稿与提交时机、参数转换及副作用。字段组或整套表单在结构、用途与规则稳定共用时复用。
3. **在适配处检查类型。** 用 TypeScript 检查字段标识、值类型与目标组件公开配置。业务字段标识用于复用业务定义，场景字段 key 或路径用于绑定值，`optionSourceKey` 匹配候选源，`rendererKey` 匹配具名控件。宿主按领域集中维护 renderer 映射。列表自定义筛选通过 `createListCustomFilter(registry, { rendererKey, rendererProps, ...filterOptions })` 绑定真实渲染函数，编译检查 key 和对应 props。列表的其他扩展及录入分别用 `ListSchemaForRenderers`、`FormSchemaForRenderers` 推导静态 key。

### 组件能力的选择与演进

| 判断依据 | 接入方式 |
|---|---|
| 现有组件满足用户任务、交互和状态要求 | 直接复用公开组件或已有公开变体，沿用标准功能、视觉表现、交互和内部布局。宿主通过公开配置组织页面中的组件顺序、分组和位置。 |
| 组件职责和交互流程一致，只有局部功能、反馈或布局差异 | 优先使用已有 props、事件、具名变体或插槽。结合已知调用场景确认缺口具有复用价值后，在库中补齐最小的公开能力。 |
| 存在独立的 UI 任务、交互方式或组件生命周期 | 记录已知调用场景、现有组件及公开扩展为何无法承载，再新增可复用组件。通用职责进入根出口，稳定的领域交互进入相应领域出口。一次性业务流程由宿主用现有组件组合。 |

共享组件的功能、UI、交互或内部布局在 Sunxu Web 维护。消费端通过公开契约适配场景，避免用页面私有样式、事件覆写或组件副本改变标准行为。公开契约新增或变更时，同步更新组件契约、清单和可运行 Catalog 示例，核对受影响调用方的值、事件、适用状态、响应式布局和可访问性，并按仓库规则记录验证证据。

### 按场景接入字段

| 场景 | 公开接入方式 |
|---|---|
| 单表筛选 | [ProTableSun](./component-contracts.md#protablesun) 由 `ListSchema.query.fields` 引用列表字段 key，由字段 `filter` 配置原生控件、`optionSourceKey` 和 `dependencies`。复杂控件通过 `createListCustomFilter` 绑定领域注册表、控件 key 与 props。 |
| 多个结果区共用筛选 | [PageFilterBar](./component-contracts.md#pagefilterbar) 由 `PageFilterSchema` 声明公开支持的 `text`、`select`、`remoteSelect`、`dateRange`。`applyMode="submit"` 默认提供查询和重置，也可通过 `renderSubmitActions` 组合专属操作。宿主将已提交值传给各列表的 `fixedContext`。领域控件的自由组合使用 [FilterBar](./component-contracts.md#filterbar) 的 `children` 和 `actions`，由宿主管理草稿与提交。 |
| 记录录入和编辑 | [SchemaForm](./component-contracts.md#schemaform) 使用 `FormSchema` 的原生字段，复杂字段通过 `control: 'custom'`、`rendererKey` 和 `renderers` 接入单个受控控件。常规 AntD Form、ProForm 或自有组合可直接使用同一个公开字段组件。 |

## 场景与组件映射

| 场景 | MUST 使用 | Sunxu 上游直通出口 / 禁止替代 |
|---|---|---|
| 默认当前业务日期 | `todayBusinessDate`（`sunxu-web/business`） | 按 `Asia/Shanghai` 生成 `YYYY-MM-DD`；不得从 UTC ISO 字符串截取日期 |
| 标准 CRUD 列表 | `ProTableSun` + `ListSchema`；查询、服务、权限和业务副作用由宿主提供 | 列、筛选、范围、视图、分页、选择和动作以一个 schema 配置；组件用 AntD `Form` / `Table` 等基础控件固化布局与交互。ProComponents 的 schema 设计可作参考，但不复制实现、不保留 `tableProps` / `renderTable` 等旧工作台 API 或 Pro schema 转换层。编辑流程使用领域表单/Modal/Drawer，按需直接使用 ProForm |
| 特殊表格或明细表格 | `ResizableProTable` / `ResizableTable`（`sunxu-web/business/shared/table`）或领域表格组件 | 用于标准 ListSchema 不负责的可编辑明细、特殊导出/汇总或专属列交互；列宽、密度、空态等按该组件契约配置。标准 CRUD 列表迁移到 `ProTableSun`，不把特殊表格包装为它的可替换表格插槽 |
| 列表单关键词搜索 | `ProTableSun` 的 `ListSchema.query.keyword` | 关键词属于列表查询配置，由工作台管理输入、草稿和提交；入口位于结果工具栏；是否纳入保存视图由 `views.snapshot` 决定 |
| 有单据领域草稿语义的关键词搜索 | `DocumentKeywordSearch`（`sunxu-web/business/documents`） | 这是 `ListKeywordSearch` 的薄领域适配，不另维护输入样式；只保留单据默认提示和既有草稿/提交语义。可搜索范围写在 placeholder 中，标题属于宿主页头职责 |
| 其他组件中包含单关键词 | `ListKeywordSearch`（`sunxu-web`） | 仅用于不由 `ProTableSun` 管理的搜索组合；标准 CRUD 列表在 `ListSchema.query.keyword` 配置关键词。其他列表不得自绘或另封同义搜索框 |
| 采购申请列表展开行的只读物料明细 | `PurchaseRequisitionItemsTable`（`sunxu-web/business`） | 固定优先显示物料身份、单位和数量，再显示供应商/采购日期等上下文，最后显示行号、备注和审计时间；宿主传入行数据和格式函数，不在展开表中复制列渲染或数量回退逻辑 |
| 同单位/同币种字段与表格列一一对应 | `TableSummary`（默认 `fixed`）+ AntD `Table.Summary.Cell` | 可加字段放在对应列下方并固定在表格底部；汇总单元格按最终可见列顺序提供 |
| 多单位/多货主汇总较长，且要跟随结果行滚动 | `TableSummary fixed={false}` + AntD `Table.Summary.Cell` | 在数据行后显示并随表格纵向、横向滚动；用合并单元格承载分组摘要，固定操作列保持空白；由上游提供全筛选结果口径 |
| 简短筛选摘要不需要跟随结果行滚动 | `PaginationSummary` + `paginationSummary` 插槽 | 放在分页栏左侧；只承载紧凑摘要。汇总来自上游同一查询，不使用当前页数据累加，也不与列合计重复展示同一指标 |
| 单列表视口页（整页只有一张列表） | 路由页直接返回 `ProTableSun` + `schema.height="fill"`，标题和页级操作走 `pageHeader`，原容器工具栏走 `pageToolbar`，提示或统计内容走 `pageContentBefore` | `ProTableSun` 自带 `ListScreenContainer`；禁止在外面再包 `ListScreenContainer` 或页面级 `<div>`。共享工作台拥有表体纵向滚动高度；宿主通用路由容器根据 `.sxw-screen--fill` 保留确定高度，所有中间 flex 子项设 `min-height: 0`。不要逐页补高度或用外部测量重写表格高度 |
| 标准列表的保存视图 | `schema.views` + `viewController` | 视图、排序、保存和另存由列表统一渲染，宿主提供持久化和权限。不要在 `pageToolbar` 或 `toolbarLeadingContent` 手动渲染视图栏。页级操作和独立业务操作分别使用对应插槽。运行 `check-list-view-integration` 检查宿主接入 |
| 页面内嵌列表（Tab 面板、卡片、长页面中的子列表） | `ProTableSun` + `schema.layout="embedded"` | 不传 `pageHeader`、`pageToolbar`、`pageContentBefore`，不拥有页面外框；纵向滚动由宿主页面承接。不要用 `ListScreenContainer` 再包标准 `ProTableSun`；需要分组标题时用 `SectionCard` 等信息区容器 |
| 多模块统计/分析工作区（指标、对比、趋势、明细等并列区块） | `ScreenContainer` | 区块作为页面根容器的直接子项，由共享页面间距统一分隔；不要用 `ListScreenContainer` 包住多个页面模块，也不要为页面补局部 margin |
| 特殊或只读原生列表 | `ListScreenContainer`；若有筛选，工具须在结果区紧邻 `toolbar` 内 | 仅用于不由 `ProTableSun` 提供完整工作台的结果组件。默认提供标准内容横向内距；仅父级已拥有内距或明确需要全宽时设置 `inlineInset={false}`。`children` 表示一个完整结果区；若使用标准 CRUD `ProTableSun`，由它自己拥有列表容器 |
| 页面级共用筛选 | [按场景接入字段](#按场景接入字段)中的 `PageFilterBar` 或 `FilterBar` | 同一页面的多个视图或结果区共用条件时，筛选条放在结果区上方。切换视图保持页面级条件。 |
| 列表筛选（单个表格自己的条件） | `ProTableSun` 的 `ListSchema.query`、字段 `filter` 和 `scopes`（由其内部筛选栏渲染） | 只承载该列表独有的关键词、字段筛选和状态范围，统一使用紧凑筛选栏；快捷条件的内置字段直接使用 Ant Design 基础控件，注册的 renderer 按对应公开契约呈现；关键词、状态范围、快捷条件和查询操作按表格密度同步控件尺寸；关键词固定在结果工具栏，快捷条件栅格优先单行、最多两行，超出容量的条件进入同一个筛选抽屉。`inline` / `hybrid` / `advanced` 只选择快捷字段范围；`frequency`、`surface`、`groups`、`columns` 和 `searchable` 配置候选优先级、字段面、分组和检索；必填查询上下文设 `filter.clearable: false`，清空其他筛选时保留该值；请求和候选数据源由宿主提供。页面级共用条件见[按场景接入字段](#按场景接入字段)，不重复写进 `ListSchema.query`；`filterPresentation` 暂时接受但不再切换外观 |
| 互斥状态筛选 | `StatusTabs` | 不用可导航的页面 Tab 冒充结果集合筛选；不在标签旁堆叠重复说明 |
| 只读状态标签 | `StatusTag` | 状态文案和语义颜色由宿主映射；不以颜色代替状态文字；筛选使用 `StatusTabs` |
| 宿主状态字典映射成标签、徽标或文本 | `StatusDisplay`（`sunxu-web`） | 同一状态字典和呈现模式复用该组件；状态值、文案、权限和状态变更由宿主管理 |
| 多个记录表单重复同一套字段、分组和栅格配置 | `SchemaForm` + AntD `Form`；页面容器按需使用 `FormScreenContainer` | 字段、规则、依赖和布局由 `FormSchema` 配置，数据加载、Modal/Drawer 外壳、请求、DTO、权限和提交反馈由宿主提供。只有跨场景复用收益明确时才引入；一次性简单表单直接用 AntD Form |
| 复杂表单或需要 ProForm 高层能力 | 根出口直通的 Pro Components `ProForm` / `ModalForm` / `DrawerForm`；页面级表单按需使用 `FormScreenContainer` | 直接使用上游组件，不经 `SchemaForm` 包装或 schema 转换；可编辑明细、多步骤、公式、上传导入等由领域表单负责 |
| 长页面表单的滚动内容与固定操作 | `FormScreenContainer` | 组件只管理页面字段内容与 footer 布局；表单状态和提交由 AntD Form、ProForm 或宿主控制器提供 |
| 详情页 | `DetailScreenContainer` | 属性分组用 `DetailCard` 或 AntD Descriptions；不复刻页面安全区、标题和固定操作区 |
| 固定流程操作 | `FormScreenContainer` / `DetailScreenContainer` 的 `footer`（内部使用 `StickyActionBar`） | 保存、取消等操作不放入滚动内容或标题区 |
| 核心指标摘要 | `MetricCard`（需要 Sunxu 统一的指标容器契约时） | 普通 Statistic 可直接用上游，不额外包一层同义卡片 |
| 设置项行 | `SettingsRow`（当行需要统一链接/按钮/静态语义时） | 不自绘同义的图标、标题、说明和箭头组合 |
| 身份摘要 | `ProfileIdentity`（头像、姓名与宿主摘要组合） | 头像上传、资料权限和导航由宿主实现 |
| 顶栏/工具栏中图标能清楚表达的低风险动作 | `HeaderActionButton`；`ProTableSun` 次要动作设置 `labelMode: 'icon-only'` | 无可见文字、边框、底色或阴影；Tooltip 与 `aria-label` 使用动作名称。含义不清或风险较高时使用纯文字按钮 |
| 业务公告条、菜单搜索或业务侧栏 | `AnnouncementBanner` / `MenuSearchInput` / `BusinessSideNavView`（`sunxu-web/business`） | 公告/菜单数据、权限过滤、键盘快捷键、路径判断、导航和轮询由宿主提供 |
| 业务通知下拉面板 | `NotificationPanel`（`sunxu-web/business`） | 受控弹层接收通知快照、未读数和状态；读取、标记已读、权限、时间与导航由宿主提供 |
| 业务主题选择、App 下载或支持二维码 | `ThemeOptionsPanel` / `AppDownloadPanel` / `SupportQRCode`（`sunxu-web/business`） | 主题持久化、发布/服务器信息、联系数据和二维码 renderer 均由宿主提供 |
| 业务详情路由需要统一标题、审批插槽、状态和页面态 | `DetailPageContainer`；若宿主已有页面框架则用 `DetailPageContent`；加载/错误/空态用 `DetailPageState` | 路由、数据加载/重试决定、审批 API、权限和详情内容由宿主提供；避免重复 screen 与滚动容器 |
| 重复明细编辑/批量覆盖 | `EditableDetailTable` 与 `BatchFieldSettingsButton` | 不在业务页面复制同义的行选择、批量设置和明细编辑机制；字段 schema 和提交由宿主管理 |
| 业务物料单选/多选、级联筛选或表格物料查询 | `MaterialSelectField` / `MaterialMultiSelectField` / `MaterialFilteredSelect`（`sunxu-web/business`） | 注入业务候选请求、族/分类/类型字典、单位字典、扫码枪、条码查找和配置权限；不在页面自行拼物料 Select options |
| 客户/供应商关联字段需要候选内快捷新增 | `MasterDataQuickCreateSelect`（`sunxu-web/business`） | 宿主注入 `canCreate`、新增表单渲染器、配置链接和远程候选请求；新增权限、表单校验、API 与路由仍归宿主 |
| 会计账簿、期间、凭证字或科目字段 | `AccountingBookField` / `FiscalPeriodField` / `VoucherWordField` / `AccountField`（`sunxu-web/business`） | 通过 `BusinessUiProvider.accountingSelectorCapabilities` 注入基础资料请求和配置入口；ProTable 选项请求使用 `createAccountingSelectorRequests`；API、权限和配置路由由宿主负责 |
| AntD 或 ProForm 日期/日期时间范围需要通用快捷预设 | `QuickDateRangePicker` / `QuickProFormDateRangePicker` / `QuickProFormDateTimeRangePicker`（`sunxu-web`） | 调用方专用预设优先，缺少的通用预设自动补齐；业务日期条件和报表请求仍由宿主管理 |
| 业务图纸上传、订单附件行关联、图纸分组预览与打印 | `DrawingFilesInline` / `FileUrlsInline` / `DrawingFilesGallery`（`sunxu-web/business`） | 使用 `BusinessUiProvider.drawingFilesCapabilities` 注入授权上传、文件代理下载、原名解析和 PDF worker；分组打印回调、权限与业务保存由宿主决定 |
| 远程搜索候选 | `RemoteSelect` | 非远程/本地选项直接使用 AntD Select；请求和分页由宿主管理 |

### 列表工作台组合规则

标准 CRUD 列表、单据列表及明细台账统一使用 `ProTableSun` 与 `ListSchema`。同页切换单据与明细时，由宿主传入当前模式的 schema、请求、授权和动作。Schema 固化范围/状态、关键词、筛选、结果表格、列、分页、选择、操作、视图和状态呈现；宿主注入查询服务、动态候选、权限结果、持久化与业务副作用。ProTable / ProForm 的 schema 设计可作参考，但 Sunxu Web 列表工作台用 Ant Design 基础组件渲染，不复制或包裹 ProComponents 实现。

同一页面按条件归属选择[字段接入方式](#按场景接入字段)。页面独立管理跨结果区的共用条件，各列表管理自己的关键词、筛选字段和状态范围。`PageFilterBar` 的默认 `change` 模式即时应用，提交模式和专属操作见上方接入规则。

字段用稳定的 `key` 关联查询值、表格列、排序、偏好和视图快照。字段可以只用于筛选、只用于列或两者都有；`filter` 描述控件和值转换，`table` 描述列和展示。关键词在 `query.keyword` 配置，并显示在结果工具栏。页面级标题由 `PageHeader` 或 `ListScreenContainer` 管理。分类、状态和层级目录放在 `scopes.primaryTabs/statusFilters/facet`。列表依次呈现独立主范围行、视图栏、结果工具栏和结果内容，未配置的区域省略。结果工具栏左侧按关键词、状态 Tab、快捷条件排列，并提供筛选入口及重置。已应用条件摘要与清空操作位于筛选抽屉内。列表级按钮与行/批量操作分别放在 `toolbar`、`rowActions` 与 `selection.batchActions`。不要为同一业务维度在多个区域重复配置筛选入口。

筛选模式用于确定快捷候选范围。`inline` 把所有查询字段作为候选，`hybrid` 排除标为 `advanced` 的字段，`advanced` 将查询字段放在抽屉。可见快捷字段由优先级和工作区空间决定，其余进入同一抽屉。保存视图负责查询快照。

```tsx
const productListSchema: ListSchema<Product, ProductQuery> = {
  id: 'products',
  schemaVersion: 1,
  layout: 'page',
  height: 'content',
  rowKey: 'id',
  fields: [
    {
      key: 'code',
      title: '产品编码',
      dataIndex: 'code',
      display: 'text',
      table: { width: 160, sortable: 'remote', sortKey: 'product_code' },
      filter: { control: 'text', surface: 'quick', frequency: 'high' },
    },
  ],
  query: {
    mode: 'hybrid',
    ariaLabel: '产品筛选',
    fields: ['code'],
    keyword: { ariaLabel: '搜索产品', placeholder: '名称或编码' },
  },
  table: { ariaLabel: '产品列表', rowIndex: true, resizableColumns: true },
  pagination: { mode: 'offset', defaultPageSize: 20 },
};

<ProTableSun
  schema={productListSchema}
  request={loadProducts}
  onQueryChange={saveQueryToUrl}
/>
```

请求模式由 `request(params, { signal, reason })` 管理异步数据；本地受控模式使用 `dataSource` 和 `queryController`。两种模式都使用标准化的 applied query：筛选值、关键词、固定上下文、范围、排序与分页。只读一次性明细、可编辑行项目或有专属布局/交互的表格应继续使用对应领域组件；不为它们添加工作台结果插槽。

视图、列状态和选择分别由 `viewController`、`preferences`、`selectionController` 控制。视图快照须带 `schemaVersion`；动态字段还需匹配字段集版本。权限结果使用 `actionAvailability` 注入，操作经显式 callback 执行，组件不直接调用 API、路由或权限服务。宿主未提供 `preferences` controller 时，组件按 `schema.id` 在本地保存列显隐/顺序/固定、密度和每页条数；筛选、范围和排序仍由视图管理或保持当前会话状态。可调整列宽的表格默认按 `schema.id` 本地保存宽度；`table.columnWidthPersistenceKey` 可提供兼容 key，设为 `false` 可关闭。没有活动视图明确保存列布局时，个人本地偏好优先于 schema 默认；活动视图明确包含列布局时，视图快照优先于个人本地偏好。筛选、范围和排序不进入通用本地偏好；如果没有可自适应的可见列，运行时会加入不可配置、不可拖动的内部弹性占位列。

`ProTableSun`、`ResizableProTable` 和 `ResizableTable` 默认显示表头与数据行的列分隔线。`ListSchema.table.bordered` 或表格组件的 `bordered` 属性显式设为 `false` 时关闭边线。

`schema.height="fill"` 只用于父级提供确定高度的单列表视口页；内嵌列表使用 `schema.layout="embedded"`。列表操作与筛选必须紧邻所属结果区。所有字段数都可以使用同一套筛选模式；字段少时使用 inline 或 hybrid，大量字段在达到 `query.searchable.threshold`（默认 21）后提供字段检索和分组定位，实际是否开启可配置，不仅按字段数机械切换。

当前公开 schema 类型和回调以 `src/components/listSchema.types.ts` 为准。不存在旧 `tableProps`、`renderTable`、`results` 或 Pro schema 兼容转换层；历史调用应映射到新 schema，旧业务偏好的迁移由宿主负责。目录示例位于 `examples/catalog/ProTableSunPage.tsx`。

#### 列表工作模式切换的接入

新建或改造同类列表时，按[页面结构规范](../design-system/sunxu-web/MASTER.md#页面结构)放置切换入口。业务侧根据切换对用户任务的影响选择接入方式，组件库负责布局与交互。

| 业务场景 | 配置归属 |
|---|---|
| 切换结果粒度，如「单据／明细」 | 通过 `toolbarLeadingContent` 接入 `sunxu-web/business/documents` 的 `DocumentLedgerViewSwitch` 或领域预设。宿主按当前模式选择 `ListSchema`、请求、权限和动作，各模式声明自己的列、分页与专属筛选。 |
| 按单据类型切换工作模式，如「收款／付款」 | 由 `scopes.primaryTabs` 声明类型、选项和默认值，设置 `placement: 'toolbar'` 将入口放在右侧操作组开头。类型由列表的已应用查询管理，宿主根据当前类型提供筛选字段、候选和业务动作。主分类沿用默认的独立范围行。 |
| 缩小当前列表的结果，如按状态和日期过滤 | 使用 `scopes.statusFilters` 或 `query.fields`。多个结果区需要共用同一个业务条件及已提交值时，由页面使用 `PageFilterBar`，将值传给各列表的 `fixedContext`。 |

切换工作模式时沿用仍适用的查询条件。只有当前模式允许的筛选值才进入请求。例如收款转付款时，可用 `primaryTabs.clearFilterKeys` 把旧往来单位的清除合并到同一次范围查询。业务字段定义在领域字典中复用，共用已提交值取决于业务口径和用户任务。

验收时检查切换入口的对齐和窄容器换行、切换后的列和操作、共用条件的保留、失效条件的清除以及实际请求次数。Catalog「CRUD 列表工作台」的「列表／树形」演示宿主切换入口，「仅范围筛选（含视图）」演示工具栏中的主范围 Tab。

### 外框与高度所有权

- 一个页面只能有一个外框所有者。宿主 shell 已经提供工作区外框时，在应用根部声明 `<SunxuWebProvider workspaceFrame="host">`；应用默认控件尺寸也在这个根 Provider 设置，列表密集型宿主可选择 `componentSize="small"`。`host` 只取消页面容器重复提供的工作区外框；页面级 `ProTableSun` 绘制的内容面仍按组件契约保留内部 padding，嵌入式列表不绘制自己的内容面或内边距。
- 没有宿主外框的独立应用保持默认 `workspaceFrame="container"`，由 `ScreenContainer` 应用桌面 24 px / 窄屏 16 px 外框。
- 页面内嵌列表必须声明 `schema.layout="embedded"`；其他页面容器使用 `frame="none"`，避免第二层页面内边距和重复页头。
- `fill` 只用于单列表视口页；长页面、图表页、多列表页不得开启，否则会把本应整页滚动的内容锁进固定高度。
- 标准 CRUD 工作台只通过 `ListSchema.height="fill"` 管理表体高度，不接入 `ResizableProTable.fitContainerHeight`。后者属于 `ResizableProTable` 的独立业务表格 API，适用范围和已有调用按该组件契约管理；不要把它当成 ListSchema 配置或页面级高度入口。

### 功能标记与 ESLint 核验

在拥有通用功能的导出组件上使用 JSDoc `@sunxu-use`。ESLint 检查该组件 JSX 是否使用对应的公开组件。标准列表使用 `standard-list`，单表筛选使用 `list-query`，跨结果区共用筛选使用 `page-filters`，复用声明式表单使用 `schema-form`。`filters` 和 `data-table` 可用于功能归属较宽的组合。完整标记与公开组件从 [组件场景清单](../tooling/eslint-plugin-sunxu-web/component-catalog.json) 或 Catalog 搜索对应标记。

```tsx
/**
 * @sunxu-page list
 * @sunxu-layer business
 * @sunxu-domain inventory
 * @sunxu-reason 查询库存记录，复用列表查询和结果呈现。
 * @sunxu-use standard-list
 * @sunxu-use list-query
 */
export function InventoryListPage() {
  return (
    <ProTableSun schema={inventoryListSchema} request={loadInventoryRows} />
  );
}
```

`@sunxu-page list` 的标准列表直接返回 `ProTableSun`，特殊或只读列表使用 `ListScreenContainer`。`form`、`detail` 和 `custom` 的根容器在场景清单的 `pages` 字段登记。`custom` 通过 `@sunxu-reason` 说明工作区职责。

应用路由外壳已经包含唯一 `<main>` landmark 时，Sunxu 页面容器用 `as="section"` 嵌入；不要在 `<main>` 中再渲染 `<main>`。

## 组件分层与业务领域标记

组件按原子、通用复合、业务复合分层，并按稳定业务领域归类。当前 `src/business/**` 是迁移期的历史存放位置，不代表组件只供某个产品使用；新增和重构组件不得再以宿主产品划分专用层。页面路由、请求服务、授权决策和业务副作用留在宿主；组件通过受控 props、插槽、回调或领域能力接口接入。

新建或重构的导出组件标注 `@sunxu-layer atomic`、`composite` 或 `business`。业务复合组件同时标注 `@sunxu-domain` 和 `@sunxu-reason`；理由说明它承载的稳定业务任务及跨项目复用价值，不得再用“仅供某宿主使用”作为组件归属理由：

```tsx
/**
 * @sunxu-layer business
 * @sunxu-domain inventory-traceability
 * @sunxu-reason 统一批次追溯信息和记录操作的呈现；宿主注入记录、授权结果和动作回调。
 */
export function InventoryBatchCard() {
  return <SectionCard title="批次">...</SectionCard>;
}
```

组件层级唯一使用 `@sunxu-layer atomic`、`@sunxu-layer composite` 和 `@sunxu-layer business`。业务层组件还必须声明 `@sunxu-domain` 与 `@sunxu-reason`；ESLint 不再接受旧分类标记。

主题、尺寸和语言等应用级默认值由 `SunxuWebProvider` 管理。业务服务、权限、路由、金额策略和数据由宿主提供；多个深层组件确需共享同一领域能力时，使用类型明确的领域能力 Provider，不把业务规则搬入通用原子组件，也不建立产品专属的总 Provider。

## 宿主 ESLint 接入

独立工具包位于 [`tooling/eslint-plugin-sunxu-web`](../tooling/eslint-plugin-sunxu-web/README.md)，不会进入运行时包。宿主按实际目录启用推荐规则：

```js
import sunxuWeb from 'eslint-plugin-sunxu-web';

export default [
  {
    ...sunxuWeb.configs['components/recommended'],
    files: ['src/{components,business}/**/*.{ts,tsx}'],
  },
  {
    ...sunxuWeb.configs['screens/recommended'],
    files: ['src/pages/**/*.{ts,tsx}'],
  },
];
```

`component-classification` 要求组件层级标记、业务领域和复用理由。`page-container` 校验页面标记与根容器，`required-components` 按 `@sunxu-use` 校验组件和导入路径。宿主在本地 lint 和 CI 启用推荐规则，并由对应的页面或组件声明真实的场景。

例外须通过 `@sunxu-page custom` 和 `@sunxu-reason` 说明，并由代码评审确认；不用长期关闭规则或悄悄新增第二套通用实现。

## 列表行操作呈现

`ProTableSun` 的行操作统一放在最右侧 48px 操作列的三点菜单中；自定义操作列必须显式设置 `table.kind: 'actions'`，不从字段名或 renderer key 推断。具名操作列使用 `RowActions` 或由它渲染的业务数据适配器。操作项用结构化数据与回调声明。
