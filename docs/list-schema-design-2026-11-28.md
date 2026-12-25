# 配置驱动列表 Schema 设计与实施状态

> **状态：** `ListSchema` / `ProTableSun` 首版已实现；本轮修复了公开 API 的类型传递、请求结果校验、缺少 handler 的诊断/呈现、分页页大小开关、视图错误反馈、格式化和复制覆盖。64 个 MES 共享列表入口已完成只读静态语义审计，但 MES 消费端尚未迁移。独立 `FormSchema` / `SchemaForm` 首版正在实现与契约复核。复杂 API 组合、键盘/读屏完整流程和未渲染的交互状态仍为 **UNVERIFIED**。本文中“目标/应支持”表示设计目标，“已实现”以公开源码类型和运行时为准。
> **日期：** 2026-11-28
> **范围：** Sunxu Web 中的标准业务列表、筛选表单、数据表格、工具栏、列状态、行操作和批量操作。

## 1. 结论

采用 **ProTable / ProForm 的 schema 描述方式**，由 Sunxu Web 定义稳定、类型明确的列表配置契约；**渲染层以 Ant Design `Form`、`Table`、`Input`、`Select`、`DatePicker`、`Dropdown`、`Button` 等基础组件为主**，Sunxu Web 固定列表工作台布局、字段渲染、筛选行为、表格交互和操作层级。

以 `ProTableSun + ListSchema` 作为标准列表组合根。标准业务列表由一个类型化 schema 驱动筛选、范围、列、工具栏、分页、空态和操作，不再通过 JSX 分散拼装这些稳定区域。新契约不提供旧 `tableProps`、`advancedFilters.children`、`renderTable` 的兼容适配层；既有消费点需要显式迁移到新 API，或继续由专用组件承担。

这里的“完整”指标准列表所有稳定的视觉结构、字段、查询、显示状态和操作呈现都由一个类型安全的 TypeScript schema 驱动，不表示把服务、权限、业务流程塞进 schema，也不要求 JSON 序列化。请求适配器、候选项数据、权限过滤后的可用动作、路由上下文和业务副作用由宿主注入；schema 决定这些输入如何进入固化的 UI。标准页面不得传 JSX children/toolbar/table 来补齐遗漏配置。少数单元格或筛选控件确实无法通用时，才用类型化 renderer 插件；renderer 只能提供内容，不能重排/替换工作台布局。重复出现的 renderer 要回收到正式 schema 能力中。

### 1.1 当前实现状态

| 范围 | 状态 | 当前边界 / 尚需工作 |
|---|---|---|
| 类型化 schema 与公开入口 | 已实现首版 | `ListSchema`、筛选/列字段、范围、分页、选择、行/工具栏操作、视图、状态、renderer registry 和 runtime adapter 类型已定义；以源码类型为准，本文表格仍是解释性目录。 |
| Ant Design 工作台渲染 | 已实现首版；列/呈现/摘要专项已验收 | 由 AntD `Form` / `Table` 等基础控件渲染。专项覆盖列组与有效顺序、固定位置清除、列宽/偏好、单一密度入口、formatter/renderer、当前页与服务端摘要；虚拟化/树详情交叉组合、键盘/读屏、深色主题和真实 MES 接线仍需逐项核验。 |
| 复杂组合能力 | 部分实现 / 待验收 | cursor 分页、远程候选、动态字段、虚拟表格、树/展开组合、跨页选择、批量预检/失败重试、视图并发冲突等不能仅因 API 有类型就视为端到端完成。 |
| 消费点 | 静态审计完成，迁移仍未完成 | 64/64 个 MES 共享列表调用点已逐项记录结果字段、查询/服务 mapper、权限/动作和迁移建议；分类为 21 个直接 schema、28 个 schema + 宿主动作、15 个保留领域复合列表。MES 代码未迁移，真实后端/运行时合同仍需消费工程验证。详见 [`MES 列表调用点语义审计`](./mes-list-callsite-audit.md)。 |
| ProForm / 普通业务表单 | 首版独立表单 schema 已实现，验收进行中 | `SchemaForm` 用 AntD Form/基础控件驱动标准单记录字段、分组、规则、依赖和栅格；不替代或包装 ProForm。设计与边界见 [`FormSchema 设计`](./form-schema-design.md)，公开契约见 `docs/component-contracts.md`。真实路由、固定窄容器、无效 renderer、错误恢复和辅助技术验收仍待完成。 |
| 质量门禁 | 基础门禁通过，完整状态验收未完成 | `npm run typecheck`、`npm run build` 通过；Catalog 桌面/手机、筛选 Drawer、复杂视图、Facet、列设置、表格内部横向滚动和 fill 已有真实路由截图/DOM 证据。请求失败/重试、无结果、校验聚焦、选择/批量动作、键盘/读屏和未覆盖交叉组合仍为 **UNVERIFIED**。 |

该状态只描述当前工作区的实现快照，不代表所有 MES 列表场景已盘点完成或可直接替换。

### 实施边界与已冻结决策

1. ProTable / ProForm 源码与 API 用于研究成熟的 schema、请求、字段、操作和交互模式；Sunxu 不复制上游实现，也不承诺 Pro schema 兼容导入或无损转换。
2. Sunxu 新列表使用 Ant Design `Form`、`Table` 等基础组件实现自己的复合工作台，固定 Sunxu 的业务列表布局和状态边界。Pro Components 仍可由其他场景按工程出口直接使用；是否调整 peer 依赖须另按实际 import 判断。
3. MES service、DTO、`createListRequest`、授权、状态机、路由和持久化仍属于 MES 宿主。64 个共享列表壳已有只读静态语义盘点，但本文不表示 MES Admin 已改造或已完成端到端迁移；后端 DTO、服务端授权/租户和页面运行时行为仍需在消费工程核验。
4. 新 API 不背负旧 `CrudListWorkbench` / ProTable 调用的历史兼容。迁移是消费端明确改用新 schema，不能通过兼容层把旧配置伪装成新 schema。

## 2. 背景与当前缺口

### 2.1 现有列表能力与当前实现

- 旧版 `CrudListWorkbench` / `ResizableProTable` 消费点积累了页面/内嵌布局、视图、筛选、列状态、密度、分页、导出和领域操作能力；它们是迁移盘点来源，不是新 schema 的兼容 API。
- 新版入口已从 `src/components/ProTableSun.tsx` 导出，核心类型在 `src/components/listSchema.types.ts`，运行时以 Ant Design `Form` 和 `Table` 渲染。它已覆盖 schema 字段、查询、范围、排序/分页、选择、工具栏、行操作、视图、列偏好和受控 renderer 的首版配置。
- 目录页和 FQC 规则列表已有 `ListSchema` 使用示例/消费点；采购订单明细台账保留专用可调整表格，并使用列表容器承担列表区布局。这不等于 MES 全部列表已迁移。
- 旧版 `ResizableProTable` / `ResizableTable` 仍承载专用表格能力。普通只读列表是否应迁入 Workbench，必须逐页按业务任务和复用价值判断；编辑子表、文档台账和专用结果不因 schema 完整而强制迁移。
- `ResizableProTable` / `ResizableTable` 承载列宽、列顺序/显隐、密度、行号、分页摘要、空态引导、导出布局等既有能力。新 schema 只把经审查、适用于通用只读列表的能力收进自身 API；领域表格仍可保留专用实现。
- 新版 `RowActions` 与 `rowActions` schema 的所有列表行操作统一收纳在最右侧 48px 三点菜单中；旧 `placement`、`priority`、`maxInline` 和 `columnWidth` 参数仅保留兼容，不改变呈现。
- MES 用量快照显示，公共表格已经是高频基础设施：基线仓扫描了 1,066 个运行时代码文件；`ResizableProTable` 有 322 处 JSX 使用、分布在 175 个导入文件中，`ResizableTable` 有 172 处、分布在 62 个导入文件中。该快照用于迁移范围规划；新 API 不兼容旧参数，迁移需按页面清单显式完成并验证。

### 2.2 设计要解决的问题

1. 一个列表的字段定义不能同时、清晰地驱动筛选表单和表格列。
2. 查询草稿、已应用条件、表格筛选、排序和保存视图的归属分散，容易出现状态不同步。
3. 页面 JSX 隐含了列宽、显隐、筛选控件、格式化、操作列等配置，难以查阅和复用。
4. 旧消费点的行操作由业务页面手工排列，跨页面在行内按钮与三点菜单之间不一致；新 `rowActions` schema 与共享操作列统一收纳操作，同时保留宿主提供的顺序、权限、危险状态和确认流程。
5. 旧工作台的插槽提供了布局组合，却没有统一声明各稳定区域的 API；新 `ListSchema` 正在收敛这些职责，首版覆盖度和验证状态见 1.1 节。

## 3. 设计目标与边界

### 3.1 目标

- 列表页面的稳定结构由工作台统一拥有：筛选区、已生效条件、视图区、紧邻结果区的操作栏、表格区和分页区。
- 单一 `ListSchema` 覆盖布局、范围、关键词、所有筛选字段、表格列、工具栏、行/批量操作、分页、汇总、空/错误/加载状态、保存视图、列偏好和响应式策略；字段在表格与筛选中的显隐、宽度、校验和查询呈现可分别配置。
- 支持服务端查询、受控本地数据、分页、排序、表单筛选、行选择、批量操作、行操作、展开行/树形数据、汇总、列设置、保存视图、密度、空态及填充高度；列头筛选留作有复用证据后再评审的候选。
- 组件库提供统一默认值；业务只配置差异，不需要每页重复布局和视觉样式。
- 新列表的标准路径不接受 `advancedFilters.children`、`toolbarActions` 或 `renderTable` 作为视觉拼装必需项；旧页面要么按业务映射到新 schema，要么继续由适用的专用组件实现，不新增兼容适配器。
- 领域特殊单元格/控件使用注册的、类型化的 renderer key；只有经过评审的孤立特殊结果可以走命名扩展 renderer，不开放整个表格/工作台 JSX 接管。

### 3.2 不做

- 不增加后端“页面配置”接口、用户配置后台或运行时表达式引擎。
- 不将权限码、权限判断、状态机、业务校验、接口、导航和确认文案写入通用组件。
- 不让列表 schema 接管新增/编辑业务单据的完整流程。列表上的创建/编辑表单可以复用 `FormSchema` 思路，但 Modal / Drawer / 页面流程仍按独立表单契约设计。
- 不以 schema 取代所有 Ant Design API。标准列表只暴露经过选择的稳定语义配置；罕见 AntD 属性不应促使业务页回退 JSX 拼装，应先判定能否成为正式 schema 项，确属一次性特殊结果时才使用有审计记录的扩展 renderer。
- 不承诺 Ant Design Table 每个实验性参数都由 Sunxu Web 长期支持；需按使用证据纳入能力矩阵。

### 3.3 组件化门槛

组件化要能降低多个消费页面的重复实现、行为差异或维护成本，才值得引入。判断时同时核对复用范围、交互是否稳定一致、组件 API 是否比页面实现更简单，以及组件升级是否会限制业务差异。某种呈现只出现一次、语义依赖单一业务流程，或配置成本高于局部实现时，留在宿主页面/业务域；不为追求 schema 覆盖率创造新的组件或字段类型。

**基线是现状证据，不是正确性标准。** 对发现的既有做法，要先核对真实业务对象、状态事实、岗位任务、接口合同和操作风险，再决定保留、调整或淘汰。错误的操作层级、丢失查询范围、单位/币种误读等可由列表契约纠正；权限、状态机、接口字段或业务闭环问题必须回到 MES 宿主/服务端修正，并在迁移清单标注负责人和验证条件，不能让通用组件用外观配置掩盖。

- **进入通用 schema：** 多模块反复出现且稳定的文本/数值/日期/枚举/布尔/数量/金额、排序、筛选、列状态、分页、视图和操作呈现。它们组成 `ListFieldSchema` 与 `ListSchema`，不再各造一个 React 组件。
- **留在运行时扩展：** 少数复杂单元格、实体候选项或特殊筛选控件。以有名称的 renderer/option source 接入，布局、状态容器与表单错误仍由工作台控制；重复达到稳定模式后再升级为正式 schema 能力。
- **保留领域组件：** 物料/供应商等复杂实体选择、单据行编辑、文档台账、大屏自动滚动等带有领域流程或独特交互的能力。只有满足跨页面复用和同一契约能减少实现成本时才抽成业务组件。
- **不做组件的场景：** 单个页面的计算公式、字段映射、业务权限、字典查询、导出接口和流程动作。它们由宿主函数/数据注入，不由通用组件包装一次再转发。

## 4. 竞品与技术路线判断

| 路线 | 优点 | 风险 | 结论 |
|---|---|---|---|
| 直接使用 ProTable / ProForm | 已有列到查询表单的 schema、请求和分页组合，开发接入较快；成熟设计可以直接复用 | Sunxu 要固定自身列表工作台与业务契约，并按项目边界使用 AntD 基础组件实现 | 采纳适合的成熟设计；ProComponents 不作为新 schema 渲染内核 |
| Sunxu schema + Ant Design 基础组件 | 表现、布局、状态与 API 可由 Sunxu 固化；依赖边界清晰；字段和操作契约可以按真实用量取舍 | 需要承担表格/筛选/分页/列状态的组合实现与完整视觉验收；需要审慎处理现有能力迁移 | **推荐** |
| 全量通用 JSON / 低代码 DSL | 看似覆盖所有属性，可序列化 | 类型安全与业务边界差；函数、权限、复杂交互无法安全表达；最后容易变成第二套组件框架 | 不采用 |

路线是先完整研究 ProTable / ProForm 的 schema、交互和能力边界，并把适合 Sunxu/MES 的成熟设计作为默认优先方案；在此基础上补齐列表工作台、视图、状态归属、操作分层、响应式和 MES 业务规则。适合的模式可以直接沿用，业务不适配或不合理的部分再按证据改造或不采用。Pro 是设计基准，不是 API 兼容目标：不要求属性一一对应，不承诺 Pro schema 自动导入或无损转换。Sunxu 的公开契约由业务任务和 Ant Design 基础组件边界共同决定。

参考：[Pro Components SchemaForm](https://procomponents.ant.design/en-US/components/schema-form/)、[ProForm](https://procomponents.ant.design/en-US/components/form/)、[ProTable](https://procomponents.ant.design/en-US/components/table/)、[Ant Design Table](https://ant.design/components/table/?locale=en-US)。

### 4.1 ProComponents 能力盘点与采纳决策

本方案按当前工程安装的 `@ant-design/pro-components@3.1.15-9` beta、`antd@6.7.0` 类型声明盘点，并以 ProComponents 官方 API 页面和 Ant Design Table API 交叉核对。具体核对了 ProTable `table/typing.d.ts`、ProForm Schema `form/components/SchemaForm/typing.d.ts`、字段 registry `utils/typing.d.ts` 和 ProForm `form/BaseForm/BaseForm.d.ts`。这份盘点用于识别成熟模式、能力边界和可借鉴细节，不构成 Sunxu 必须逐项实现的 API 清单。每项按 **直接采纳**（设计适用，沿用核心结构/行为）、**业务扩展**（沿用成熟部分并补 MES 需要）、**按业务重设**（现有设计不适配或不合理）、**宿主职责**（数据/服务/权限/副作用）、**独立契约**（如独立 FormSchema）或 **暂不纳入**（当前缺少真实用量）形成明确结论。

| ProComponents 能力 | 已研究的设计 | Sunxu 决策与实现 | 归属 / 决定 |
|---|---|---|---|
| 列与筛选共用 schema | `ProColumns` 同时描述 `key`、`dataIndex`、`title`、`valueType`、`hideInTable`、`hideInSearch`、`search`、`order`、`width`、`formWidth`、`colSize` | **直接采纳**同一业务字段同时配置列与筛选的字段目录思路；保留稳定字段身份、数据路径、标题和排序等清晰概念，Sunxu 用独立的 `table` / `filter` 子配置表达两侧差异 | **直接采纳 + 业务扩展**；具体属性按 Sunxu 契约冻结，不为 API 兼容而复制 `ProColumns` 结构 |
| 值类型、枚举和格式 | 内置文本、数值、日期/范围、时间、选择、树选择、级联、开关、单选/复选、金额、百分比、图片、头像、进度、颜色、代码等 `valueType` 和 `valueEnum` | **采纳**类型化 renderer、枚举值映射和一致格式化；Sunxu 将单元格展示类型与筛选控件类型分开，首批以 MES 高频字段为准，低频类型有真实用量后再增加 | **直接采纳 + 按业务收敛**；不追求复刻完整 `valueType` 集合 |
| 表单项属性和自定义渲染 | `fieldProps`、`formItemProps`、`renderText`、`render`、`formItemRender`、`ignoreFormItem` | **采纳**控件属性与表单项呈现分开配置、标准类型不足时允许自定义渲染的设计；只开放稳定的 AntD 属性白名单和具名 renderer key，不默认透传任意对象或回调 | **直接采纳 + 边界收敛**；局部 renderer 不能替代筛选区或工作台布局 |
| 查询表单排版 | ProTable Search / `QueryFilter` 有 `collapsed`、`defaultCollapsed`、`defaultFormItemsNumber`、`span`、`labelWidth`、提交/重置动作；ProForm 另有 `LightFilter` | `query.mode = inline / hybrid / advanced`，由列表工作台固定“快捷字段 + 统一高级筛选 Drawer”的结构；字段数量策略见 5.3 | **Schema + AntD**；不照搬 QueryFilter 的内部折叠器；MES Drawer 所有字段默认展开。`LightFilter` 只作为轻量筛选候选，不是复杂单据默认模式 |
| 字段依赖和条件显示 | `dependencies`、`shouldUpdate`、动态 `columns(values)`、依赖字段请求参数 | 字段以稳定 key 声明依赖；条件显隐/禁用使用受限的类型化回调；上游变化时按字段策略清空失效的下游值 | **Schema + 宿主**；校验依赖环、避免任意表达式；异步候选由宿主驱动 |
| 字段值转换 | `initialValue`、`convertValue`、`transform`、`dateFormatter`、`omitNil` | 查询初始值只在 `query.initialValues` 定义；控件与可序列化查询值之间用字段 codec；请求 DTO 的转换在唯一 request adapter 中完成 | **Schema + 宿主**；禁止字段默认值与表单默认值出现两个可写权威；空字符串、`null`、`undefined` 和日期时区要有明确序列化规则 |
| 字典、动态选项和远程搜索 | `valueEnum`、字段 `request`、`params`、`defaultKeyWords`、`debounceTime`、依赖字段刷新 | 静态选项通过字段 `options` 注入；远程字段声明 `optionSourceKey`，宿主通过 Workbench 的 `optionSources` 注册 loader；Workbench 统一管理搜索、分页、loading、error、重试和迟到响应 | **Schema + 宿主**；库不发 HTTP、不选择服务、不持有 MES 字典缓存，也不重复接收每个字段的受控 loading/search 状态 |
| 查询请求、排序与过滤 | ProTable `request(params, sort, filter)`、`params`、`beforeSearchSubmit`、`postData`、`defaultData`、`onDataSourceChange`、本地/远程 `sorter` 与 `filters` | 定义规范化 `ListRequestParams`；一个 adapter 接收已应用表单筛选、范围、关键词、排序和分页，再转换成后端合同；结果归一化放在 adapter，不再用另一份 page state | **Schema + 宿主**；列头 `filters` 经 MES AST 未发现稳定用量，不进入当前 P0/P1 API，待跨页面复用证据后评估；远程和本地算法互斥；不得让导出/汇总另建查询映射 |
| 请求生命周期与操作句柄 | `manualRequest`、`polling`、`revalidateOnFocus`、`debounceTime`、`onLoad`、`onLoadingChange`、`onRequestError`、`ErrorBoundary`、`actionRef`、`formRef` | Workbench request 模式统一加载、错误、重试、手动刷新和最新响应保护；公开窄 `ref` 方法如 `refresh/reset/focus`。首版不提供轮询或窗口聚焦自动刷新；刷新节奏由宿主按业务控制 | **AntD + 宿主**；后台轮询/聚焦刷新暂不纳入，避免与宿主缓存和页面生命周期形成第二个刷新 owner |
| 分页和游标 | 服务端 offset 分页、页大小、总数；当前类型还包含 `nextToken` / cursor 模式 | `pagination` 声明 offset 或 cursor、默认页大小和选项；结果类型携带 `total` 或 `nextCursor` | **Schema + 宿主**；MES 默认迁移 `DEFAULT_PAGINATION` 与用户页大小偏好；游标能力单独验收 |
| 列状态和持久化 | `columnsState.value/defaultValue/onChange`、local/session storage persistence key、列排序与显示控制 | schema 默认值 + 个人偏好 + 可选视图快照；宿主 `preferences` controller 优先，缺省时组件按 `schema.id` 使用版本化 localStorage；统一由工作台合并并强制 locked columns | **Schema + 宿主 + 组件回退**；不复用 Pro 的 storage key；优先级见 5.5 |
| 行选择与批量操作 | AntD/ProTable `rowSelection`、ProTable `tableAlertRender/tableAlertOptionRender` | **采纳**选择反馈与批量动作关联展示的成熟模式；用 schema 声明选择范围、禁选项、跨页策略和动作，选择 keys 与业务行为由宿主管理 | **直接采纳 + 业务扩展**；沿用 MES 已验证的位置关系，并遵守列表操作紧邻结果区的规范 |
| 行编辑 | 列 `editable`、表级 `editable`、编辑键、保存/取消和校验错误呈现 | 归入独立 `FormSchema` / 编辑表格契约；ListSchema 只用明确 actionKey 打开宿主编辑流程 | **独立契约**；MES 有可编辑明细/行编辑表格，但它们不构成一般只读列表的共同能力 |
| 行结构与数据呈现 | 树形 children、展开行、固定列、滚动、虚拟列表、`summary`、表格密度和边框；Pro `mergeFields/autoMerge` 单独评估 | 已有且有明确语义的能力进入 `TableSchema`；特殊展开内容只能用命名的行内容 renderer，不能用 slot 接管 Table 布局。首版不提供通用合并单元格 API | **Schema + AntD**；虚拟化、树/展开/固定列交叉组合列为 P2 验证项；`mergeFields/autoMerge` 暂不纳入，避免把行分组规则、rowSpan 和可访问结构变成无业务边界的通用配置 |
| 容器表面与标准控件 | `cardProps`、`cardBordered`、`ghost`、`defaultSize`、`onSizeChange`、`options` 中的刷新/密度/列设置/全屏 | `page/embedded`、`content/fill` 高度策略、设计 token 和 Workbench 的固定控件组定义表面；`table` 声明是否支持密度/列设置，`toolbar.controls` 控制工作台何时显示刷新、密度、列设置、全屏 | **Schema + AntD**；不把 Card 任意属性或空白/边框样式暴露给业务页面 |
| 工具栏和区域自定义 | `headerTitle`、`toolbar`、`toolBarRender`、`optionsRender`、`tableExtraRender`、`searchFormRender`、`tableRender`、`tableViewRender` | 标准标题、工具按钮、摘要、视图、筛选和空态都由 schema 配置；特殊内容使用受限 renderer，但位置和主布局由 Workbench 固定 | **Schema + 宿主**；新标准列表不开放 JSX 工具栏/结果区插槽；所有列表级操作仍紧邻其结果区 |
| ProForm/SchemaForm 字段布局 | `Form`、`ModalForm`、`DrawerForm`、`QueryFilter`、`LightFilter`、`StepForm`、`StepsForm`、`Embed`；字段支持 `group/formList/formSet/divider/dependency`、`rowProps/colProps/grid/order/colSize/readonly/hidden` | 采纳字段类型注册、依赖、校验和布局声明的设计；ListSchema 只抽取筛选所需子集。FormSchema 首版只承诺 `sections/fields` 顺序、条件显示/禁用、固定纵向标签、`layout.columns` 和 `span:'full'`；完整表单容器和嵌套列表另有边界 | **业务扩展 + 独立契约**；不把 Pro 字段属性清单当作 FormSchema 已实现能力 |
| 表单校验、提交与 URL | `rules`、异步 `onFinish`、`submitter`、`loading`、`onInit`、`onValuesChange`、`syncToUrl`、`syncToInitialValues`、`extraUrlParams` | FilterForm 使用 AntD `Form` Rule；异步应用由工作台管理 loading 和错误；URL 同步为可选 host serializer，必须有字段白名单 | **AntD + 宿主**；URL 同步默认关闭，不能泄露关键词/敏感条件；编辑/创建表单提交不在本列表协议内 |

#### 筛选控件与单元格展示类型策略

- **首期筛选控件：** `text/number/select/multiSelect/date/dateRange/dateTime/boolean/treeSelect`。基线字段声明可见文本、数值、选择/多选、日期/日期范围、日期时间和布尔语义；`treeSelect` 虽只有 1 处直接声明，但层级选择语义清晰且可由 AntD 原生控件承载，纳入基础适配。关键词独立为 `query.keyword`，不重复成为普通表单字段。
- **后续筛选候选：** `numberRange/dateTimeRange/cascader/time/timeRange/radioGroup/checkGroup/segmented`。AST 未证明这些是基线列表的稳定查询模式；先不加入首期公开 `FilterControlKind`。若试点页面证明确有跨模块收益，再单独评审控件行为和值序列化。
- **首期单元格展示：** `text/number/date/dateTime/quantity/currency/status/tag/custom`。文本/数值/日期/日期时间/枚举映射由基线支持；数量与币种由 MES 业务语义补齐。`custom` 仅作为少量具名内容扩展，不是默认建模方式。
- **后续展示候选：** `time/duration/percent/relativeTime/avatar/image/progress/code/json/color`。没有足够基线用量时不增加类型分支；`indexBorder` 映射到 `table.rowIndex`，不另设单元格 `index` 类型。
- Pro 的完整类型清单已纳入研究，但不自动成为 Sunxu 类型集合。`week/month/quarter/year` 等日期粒度、评分、滑块、密码、上传、验证码等，只有真实列表/表单任务要求时才决定是否采用；密码、上传等不作为通用列表筛选控件。
- **`group/formList/formSet/divider/dependency` 是表单结构能力，不是表格值类型；**列表只复用筛选确实需要的分组和依赖语义。复杂嵌套编辑与多步流程由独立表单契约按真实任务设计。

这份矩阵要求所有已研究的关键能力都有产品结论和理由，但不要求 Pro 的每个公开属性进入 Sunxu API。对成熟且适配业务的设计优先直接采纳；对不适配、无用量或会扩张公共 API 面的部分，记录改造、暂缓或不采用的原因。Pro 的函数型配置不是可序列化 JSON；Sunxu schema 是带 TypeScript 类型的应用配置，不承诺跨端/后端无代码执行。

### 4.2 先采纳成熟设计，再按业务扩展

| 层次 | 设计要求 | 示例 |
|---|---|---|
| ProTable 设计 | 列与筛选共享字段、类型化值呈现、枚举、依赖、请求、排序/过滤、列状态和分页 | 适合的概念直接进入 Sunxu schema；例如字段目录、类型化选项、受控状态与规范化请求。筛选控件和单元格展示拆开定义，避免一种类型承担两种含义 |
| ProForm 设计 | 字段类型、校验、依赖、动态选项、值转换、字段布局和表单容器 | 列表筛选采用适用的字段和校验设计；复杂表单按真实新增/编辑任务单独定范围，避免为覆盖 Pro API 预先建设没有业务依据的结构 |
| Sunxu 业务扩展 | 在已采纳的成熟设计上补齐业务列表整页体验、状态所有权和 MES 业务约束 | 固定工作台布局、关键词与范围分层、个人视图快照、列偏好优先级、统一三点行操作菜单、批量风险合同、MES A/B/C profile |
| AntD 实现层 | 负责基础控件和可访问交互；Sunxu schema 固定业务列表的语义与布局 | 日期、金额、状态等字段由 AntD 基础控件组合渲染；请求和权限仍由宿主提供 |

Sunxu 直接复用适用的 Pro 设计，不为保持 API 外观逐项复刻 Pro。某个 Pro API 的名称和结构如果本身清晰、与业务语义和宿主边界吻合，可以直接沿用；只有语义冲突或业务规则要求时才改造，不为差异化而改名。当前 Sunxu/MES 旧调用的迁移另按真实用量制定，不提供 Pro schema 到 Sunxu schema 的通用兼容层或无损转换承诺。

## 5. 组件组合与数据流

```text
宿主页面
├─ 提供 ListSchema（字段、筛选、列、操作与列表行为配置）
├─ 提供 host request adapter（远程列表）或受控 dataSource（本地/嵌入表格）
├─ 提供授权过滤后的行操作、工具栏操作、选项数据与回调
└─ <ProTableSun schema={...} request={...} />
   ├─ 固定列表布局、筛选与结果区邻接关系
   ├─ FilterForm：AntD Form + schema 字段控件
   ├─ Table：AntD Table + schema 列/选择/展开/操作转换
   ├─ 列设置、保存视图、密度、汇总与空/加载态
   └─ request 模式调用宿主注入的 adapter；库不导入 Service、不拼 API endpoint
```

公开组件统一命名为 `ProTableSun`，以区别于上游 `ProTable`。schema 是该组件唯一的公开列表配置入口；不提供 `CrudListWorkbench` 别名或旧 API 适配层。远程 CRUD 列表以 `request` 模式为标准；只读静态/嵌入表格可选受控 `dataSource` 模式。两个模式在 TypeScript API 中互斥，不允许同时传 `request`、`dataSource` 和第二套分页/查询 state。

### 5.1 数据状态归属

| 状态 | 权威拥有者 | 说明 |
|---|---|---|
| Service、API 和参数适配 | 宿主 | 提供 request adapter；MES 可由现有 `createListRequest` 思路迁移；组件不导入 host Service、不知道 URL、权限码或后端 envelope |
| 远程 request 生命周期 | `ProTableSun` | request 模式统一持有列表数据、loading、错误、页码、页大小、已应用筛选和排序；通过 `onQueryChange` 观察已应用查询，通过 `onRequestError` 观察错误 |
| 受控数据模式 | 宿主 | 宿主提供 `dataSource`、loading/total 和受控 query/pagination 回调；只用于本地完整数据或已有外部状态控制的嵌入表格 |
| 查询草稿 | FilterForm | 用户正在编辑、尚未提交的字段值；快筛和高级筛选共享同一草稿记录 |
| 已应用查询 | request 模式由 Workbench 管，受控模式由宿主管 | 任一模式里只有一个权威；保存视图应用、清空 chip 和重置都更新同一状态 |
| 当前页、页大小、总数 | request 模式由 Workbench 管，受控模式由宿主管 | 搜索/排序/筛选/视图变化重置到第一页；服务端总数由 request 结果回传 |
| 当前排序与表单筛选 | request 模式由 Workbench 管，受控模式由宿主管 | 远程列表发给 request adapter；受控数据模式由宿主处理；没有首期本地筛选算法与表头过滤状态 |
| 行选择 | 宿主 | 支持跨页保留与清理策略；批量操作基于选择回调 |
| 列宽、顺序、可见列、密度 | schema 默认值 + 当前视图快照 + 个人偏好 | 归属优先级见第 5.5 节；宿主可用 `preferences` controller 接入账号同步或产品存储，未提供时组件用 `schema.id` 隔离的 localStorage 回退；宽度 key 可显式覆盖或关闭 |
| 保存视图及其业务范围 | 宿主 | 组件只渲染操作并回调；查询快照格式由公共 schema 稳定定义 |
| 权限结果与业务动作 | 宿主 | 宿主只将当前可执行动作传给共享组件；后端仍为最终校验权威 |

### 5.2 查询状态规则

- 快捷字段变化后自动提交。高级筛选抽屉中的编辑和重置只更新草稿，点击“应用”后统一提交快照。
- `resetTo` 只指定表单字段回到空值还是 schema 初始值；`resetScope` 指定是否同时清关键词/状态范围。默认 `allQuery`，与 MES 当前“高级筛选重置同时清关键词”一致；特殊场景才显式选 `formOnly`。`keyword.initialValue` 只用于首次初始化，重置到 `allQuery` 时仍清空关键词。一次重置要作为一个查询快照提交，不能分字段连发请求。
- 取消关闭高级筛选时，把草稿还原到当前已应用值；不能悄悄将未提交值带入下一次保存视图。
- 删除已应用条件 chip 时，同步修改表单已应用值并立即重新查询；“清空全部”按同一重置规则处理。草稿中的字段值不能被 chip 删除动作直接覆盖。
- 搜索关键词默认是临时条件，不放入保存视图快照；只有 `views.snapshot` 显式包含 `keyword` 时才持久化，避免关键词有两套配置来源。
- 保存视图快照使用 schema `field.key` 对应的标准化表单值，不保存后端请求 DTO；request adapter 负责映射 API 字段、分页、排序、枚举、日期范围和服务端特殊参数。
- `dataIndex` 是行数据路径，`field.key` 是表单/视图稳定身份，request adapter 将规范化查询快照映射成 API DTO；不在字段 schema 另设一套 `queryKey`，避免视图值和服务参数出现重复映射权威。日期/时间区间的时区、边界（含起/止日）和序列化格式由宿主 adapter 遵循后端合同。
- 同一组已应用查询是列表请求、导出、分页摘要/汇总和刷新动作的唯一条件来源；不得为导出或汇总维护隐藏的第二份筛选状态。
- request 模式对每个查询快照编号；新查询开始后取消或忽略迟到的旧响应，错误时让用户能识别当前结果是否过期并重试，不能由旧响应覆盖新条件结果。
- 每次应用查询、分页和排序的事件数据结构应稳定、可序列化，避免把 AntD 内部事件对象直接作为公共持久化协议。
- Form 控件值、规范化查询值和后端 DTO 是三个边界：日期控件通过 `valueCodec` 转成可持久化日期值；request adapter 才按接口合同处理时区和起止边界。空字符串、`null`、`undefined` 的清理策略需明确，避免照搬 ProForm `omitNil` 默认值却改变 MES 查询语义。
- URL 同步仅在宿主显式开启、字段列入白名单时生效；默认不写入 URL。不能同步口令、个人敏感字段或临时关键词；同一个字段不能由 URL、个人视图和组件内部 state 同时写入。

### 5.3 关键词、常用筛选与字段数量

先将筛选字段分为三类：**关键词**用于快速定位记录；**常用条件**用于列表范围内的高频收窄；**高级条件**用于偶发、精确或组合查询。字段归类由业务按岗位任务提供，不能按 schema 数组顺序自动取前几个，也不能单凭字段类型决定。优先级应来自业务流程/实际使用证据；没有使用数据时由业务负责人明确配置并标为待观察。

关键词是独立的高频入口，通常每张列表只保留一个。label/placeholder 要说明匹配范围，例如“搜索版本号、更新说明”；按 Enter 或点搜索提交，避免每敲一个字都请求。清除行为按列表契约立即提交空值，输入法组合期间按 Enter 不提交。关键词默认不进保存视图，只有当它代表稳定、可复用的任务条件时才显式持久化。`query.keyword.placement` 默认使用 `query` 放在筛选行；当关键词是列表首要定位入口时，可放到结果工具栏左侧并省略重复的 `schema.title`，输入仍由同一工作台管理，不另建宿主搜索状态。

下面的字段数量按**不同的表单查询字段**计算：同一字段同时在快捷区和高级区出现只计一次；关键词、Tab/状态范围和 Facet 不计入。数量是布局起点，最终由有效宽度、控件最小宽度、字段重要性和真实视口共同决定。列头筛选没有 MES 基线声明，暂不纳入首期。

| 表单查询字段数 | 推荐模式 | 首屏 / 快捷区 | 高级筛选区 |
|---:|---|---|---|
| 0 | 关键词 / 范围型 | 只展示关键词、Tab 或状态范围；不渲染空筛选表单 | 不显示“更多筛选” |
| 1–3 | 简单 inline | 展示全部高频且控件紧凑的字段；带明确查询/清空行为 | 复杂日期区间、远程选择等宽控件可转入抽屉 |
| 4–8 | Hybrid | 关键词旁保留 1–3 个最高频字段；其余放“更多筛选”，显示已应用字段数 | 抽屉内分组展示剩余字段；可统一应用、重置、取消 |
| 9–20 | 分组高级筛选 | 关键词、Tab/状态和至多 1–2 个最常用筛选；快捷区空间不足自动收起 | Drawer 内按业务组分区，桌面两列、窄屏单列；字段默认全部展开，分组标题帮助扫描 |
| 21–50 | 可搜索的分组筛选 | 只保留关键词和经业务确认的少数快捷条件 | Drawer 内提供字段搜索、业务分组和分组定位；搜索只缩小当前可见字段，不改条件值；默认字段展开，避免内层折叠 |
| >50 | 专项高级查询 | 关键词 + 少量已验证的高频条件 | 先做专门的高级查询交互评审；按需提供字段选择/条件构建器或领域自定义筛选。不得把 50+ 控件直接铺进通用 FilterForm |

实施细则：

- 桌面快捷区默认最多同时呈现 2–3 个完整筛选控件；动态测量空间，不够时保留最高频项，其余移入“展开筛选”。一个日期区间或远程树选择可占多个普通控件的空间。
- `query.mode` 定义整个表单布局：`inline` 所有查询项在行内，`advanced` 全部在 Drawer，`hybrid` 才按字段位置拆成快捷区和高级区。字段 `filter.surface` 可为 `quick` / `advanced` / `both`；同字段出现在两处时共享一个值。
- `frequency` 用于空间不足时的收纳优先级（默认 `medium`）；同频字段顺序由 `query.fields` 数组决定。组件不会把业务标为高级的字段悄悄提升到首屏。
- 9–50 个字段应在 `query.groups` 定义业务分组，字段以 `groupKey` 引用；字段搜索只过滤候选控件，不改动或清除已应用值。MES 复杂单据默认把字段全部展开，不新增 Drawer 内第二层折叠。
- 高级筛选 Drawer 的字段区独立滚动，底部应用/重置/取消操作固定可见；21 个以上字段可用分组定位，窄屏保留单列分组浏览。
- 窄屏下快捷区默认只显示关键词和一个最常用范围/条件，其余进入 Drawer；不以隐藏条件或横向滚动整页换取首屏密度。
- “更多筛选”显示**已应用的表单筛选字段数**，不是 schema 配置字段总数；关键词、Tab/状态和 Facet 分别呈现，不重复计数。日期区间、多选值各按一个字段计数。已应用表单条件以可移除的 chips 呈现；数量多时折叠显示并允许展开查看，不丢失清除单项/全部的能力。
- 快捷筛选值变化后经 300ms 防抖自动提交；高级筛选 Drawer 独立保留草稿，由“应用”提交、“取消”放弃。
- 若后续有多个页面证明确实需要列头过滤，再定义独立的 `columnFilters` 语义并明确它与 FilterForm 的字段映射；不得让同一业务条件在两处各自维护一份值。
- 1–3、4–8 等界限是第一轮布局规则；以 1440×900 和 390×844 真实路由测量后校准，不因某页空间不足就局部改 CSS 或另造工作台。MES 文档型列表沿用当前公共 Drawer“全部展开”的规则，不能直接采用可折叠示例。

### 5.4 保存视图的完整行为

保存视图是**用户管理的查询/显示预设**，由 schema 声明支持范围，由宿主管理数据、权限和持久化；现有 `SavedViewBar` 可继续负责标签与管理交互。

| 维度 | 方案 |
|---|---|
| 视图类型 | 通用契约支持 `personal-only` 与 `system-and-personal` 两种模式；系统视图只读，个人视图按宿主授权保存、另存为、重命名、删除、设为默认和排序 |
| 作用范围 | 按 `schema.id` 和业务范围隔离，并由宿主附加租户/组织/用户上下文；切换主 Tab 或业务对象范围时不可误用另一范围的视图 |
| 默认快照 | 已应用表单筛选、Tab/Facet 范围、排序、列顺序/显隐/宽度、密度；页大小可选。关键词默认不保存，只有显式把 `keyword` 放进 snapshot 才保存；列锁定状态来自 schema，不存入快照 |
| 不保存 | 未提交的草稿、当前页码、勾选行、展开行、抽屉开合、滚动位置、临时 loading/error |
| 应用视图 | 一次性恢复允许的快照，回到第一页，并发起一次查询；保留仍有效的稳定 row keys，若 scope 变化导致选择失效则可见地说明并清理，不能静默丢选。应用失败时保留原视图和页面状态 |
| 变更提示 | 编辑草稿不标记视图已修改；提交查询、改变排序或列状态后只比较 snapshot 中包含的状态。未保存为视图字段的关键词变化不标记视图脏。切换脏视图时提供保存、放弃、取消；保存冲突/失败时保留当前筛选、列状态和待切换目标 |
| 默认视图 | 通用模式按 host default → system default → schema defaults 决定。MES 的个人视图模式按显式路由视图 → 用户默认个人视图 → schema defaults 决定，不设置隐藏的 system fallback |
| 版本升级 | 快照包含 schema/version 标识；字段改名或删除由宿主迁移旧快照或移除失效 key，不把不认识的字段静默提交 |
| 视图很多 | 全部视图保留在同一行。列表超出可用宽度时在组件内横向滚动，视图名称完整保留 |

视图不只为字段很多时使用。若用户经常重复一组条件、不同岗位有固定工作队列，少量字段也值得保存；字段多但查询组合不重复时，不应为了“有视图”强行启用管理入口。启用与否是 schema 的明确能力项，视图值始终由宿主注入。

`SavedViewController.onSave/onRename/onDelete/onSetDefault` 使用 `SavedViewMutationResult` 明确区分成功、版本冲突和拒绝；更新操作传 `expectedVersion`，冲突反馈由固定视图管理 UI 呈现，宿主更新 `items` 后再确认当前视图状态。首次初始化按 schema defaults → 用户默认视图快照 → host `initialQuery` 的字段覆盖顺序；显式应用视图再覆盖它快照中允许的项。组件不在失败时先切换视图或丢弃未保存内容。

**MES 业务 profile：**现行 MES Admin 规则要求状态快捷项成为当前用户可维护的起始个人视图，不展示不可编辑的系统视图，也不在用户删除后自动补回。通用组件仍保留 `system-and-personal` 能力以服务其他消费项目；MES 通过 `personal-only` 配置，并由 MES 的视图宿主服务在首次初始化时创建个人 starter views。该初始化不是通用组件副作用。Obsidian 通用复杂列表规则倾向系统视图与个人视图并存；MES 项目规则明确禁止系统视图，是有证据的 MES 特例，不把它推广成组件默认。

### 5.5 列状态与偏好的唯一来源

列显隐、顺序、宽度和固定位置既可能来自 schema 默认值、个人列偏好，也可能包含在当前视图快照中。按以下顺序生成**一份当前生效列状态**：

1. schema `locked/required` 约束最后应用，锁定列不可由用户偏好或视图隐藏、重排到非法位置或解除固定；锁定列的位置始终取 schema 定义。
2. 个人偏好先用宿主 `preferences` controller；宿主未提供时由组件按 `schema.id` 保存在浏览器本地。活动视图快照明确包含 `columns` 时，视图布局覆盖个人偏好；快照未包含时仍使用个人偏好。
3. 没有视图布局或个人偏好时按 `ListSchema.fields` 的声明顺序和各字段 `table.width/visible/fixed` 默认值呈现。非锁定列快照/偏好可用 `fixed: false` 明确清除 schema 默认固定；宽度拖拽以有效列宽为准，来源可为视图、个人偏好或 schema，建议至少保留一列自适应宽度；该建议由宿主/schema 配置遵循，运行时不强制。
4. 丢弃未知或已废弃的 field key；消费端升级迁移失效偏好，不把未识别的列提交回服务端。

当前活动视图明确包含列状态时，用户改列状态令该视图变脏；否则改动更新个人列偏好。列宽按同一优先级处理：活动视图显式保存的宽度优先，本地 `schema.id` 宽度缓存作为个人偏好回退；`table.columnWidthPersistenceKey` 可用于兼容既有稳定 key。宿主未提供 `preferences` controller 时，组件统一保存列显隐、顺序、固定位置、密度和页大小；宿主提供时仍由宿主 controller 保存。设置 Drawer 提供列显隐、顺序、宽度和固定位置；恢复操作回到当前视图快照，或清理个人列/密度偏好。密度本身只在结果工具栏提供入口，不在 Drawer 重复显示。页大小按相同原则只产生一个生效值：活动视图明确包含 `pageSize` 时使用视图值，否则使用个人偏好，最后回退到 `pagination.defaultPageSize`。MES 的分页条数由宿主统一存储，不能再同时由 Table、视图、页面 state 各自维护。

密度沿用同一优先级：活动视图显式保存的快照 → 个人偏好（宿主 controller 或组件本地）→ `table.density` 默认值。排序与筛选是 query 状态，不进入 `preferences`；当前视图快照允许时以视图值恢复，否则用 `initialQuery`（仅首次）或 `table.defaultSort`。`fixedContext` 始终由宿主提供，既不被个人视图覆盖，也不因清空筛选而清除。

### 5.6 列呈现、设置与汇总的实现核验

以下表格把本轮稳定语义逐项关联到公开类型、运行时代码和可复核浏览器证据；未覆盖的交叉组合继续保持 `UNVERIFIED`。

| 设计语义 | 公开类型 | 运行时 | 验收证据 |
|---|---|---|---|
| formatter 使用缺失值与有限数值规则；局部 renderer 只提供单元格内容 | `ListFieldSchema.display/displayFormat`、`CellDisplayFormat`、`ListFieldTableSchema.rendererKey`、`ListRendererRegistry.cells` | `utils.tsx` 统一判断 null/undefined/空白和 finite number；`ProTableSun` 将 `{ value, row, index }` 交给命名 renderer | `docs/verification/protable-sun-domain-2026-11-28/`：null、空白、零金额、renderer 入参 |
| 列组声明成员；首个有效可见成员决定组位置，成员顺序跟随有效列顺序 | `TableSchema.columnGroups.fieldKeys` | `ProTableSun` 基于有效列顺序构造表头组；sort priority 仍由字段 schema 独立控制 | 同目录 `browser-observations.json`：改序后组头与字段顺序 |
| 默认保留多列排序；宿主可明确启用单列排序，且切换列时清除上一列 | `TableSchema.sortMode`、`TableSchema.defaultSort`、`ListFieldTableSchema.sortPriority` | `normalizeListSort` 在初始查询、视图应用、查询提交、回调和快照边界统一保留单列模式的最高优先级项；默认 `multiple` 不变 | 同目录 `single-sort-observations.json`：两列视图归一为价格降序；点击状态列后旧列清除，表头方向与回调一致，保存快照含一个状态排序项 |
| 列偏好/视图快照管理显隐、顺序、宽度和固定；锁定字段服从 schema | `ListPreferenceState.columns`、`SavedViewSnapshot.columns`、`TableSchema.columnState` | `resolveColumnPreferences` 以活动视图快照覆盖个人偏好，再按 schema 默认补齐；无视图布局时按 `schema.id` 读取本地偏好；`fixed:false` 清除未锁定列固定 | 同目录 `desktop-column-settings-edited.png`、`desktop-host-preferences-1440x900.png` |
| 列设置与密度入口各有唯一职责；视图恢复不依赖可选 host reset | `ColumnSettingsDrawer`、`ToolbarSchema.controls`、`ListPreferenceController.onReset?` | Drawer 管列状态；密度在结果工具栏；当前视图有 columns/density 快照即可恢复视图局部覆盖 | 同目录 `desktop-column-settings-reset.png`、桌面/手机 Drawer |
| 当前页摘要和服务端筛选结果摘要来源分离 | `SummarySchema`、`SummaryField`、`ListRequestResult.summary` | 当前页聚合仅计算实际返回行；`count` 数非缺失值，sum/min/max 忽略非有限数，零有效；result 摘要只读取请求返回对象 | 同目录 `browser-observations.json`：空值、零值、当前页与服务端计数/金额 |
| 树形行默认全部展开与详情展开分开配置 | `TableSchema.childrenColumnName/defaultExpandAllRows`、`TableSchema.expandable` | 树数据由宿主提供，`defaultExpandAllRows` 交给 AntD Table 初始展开所有子行；详情行 renderer 仍走 `expandable` | `docs/verification/protable-sun-domain-2026-11-28/tree-expanded-observations.json`：根节点、全部子行及收起操作 |
| `height='fill'` 表体内滚动并保持表头 | `ListSchema.height`、`TableSchema.stickyHeader/scroll` | AntD Table body 是纵向滚动容器；sticky 表头维持位置 | 同目录 `desktop-fill-sticky.png` 与 `geometry.fillSticky` |

## 6. 完整配置范围

下表是第一版需要考虑的列表能力清单。标注“可扩展”的项目不应因此遗漏：先明确宿主边界和配置类型，再决定它属于稳定 schema 还是适配器。

| 配置域 | 需要覆盖的能力 | 归属 / 约束 |
|---|---|---|
| 工作台布局 | `page / embedded`、单列表 `fill`、内容宽度、工具栏响应式、结果区位置 | Sunxu 固定布局；视口高度由工作台管理 |
| 范围与分面 | 主 Tab、状态筛选、Facet/目录、默认范围 | 值和选项由宿主提供；导航路由不属于列表 schema |
| 搜索与筛选 | 关键词、快捷筛选、高级筛选、应用/重置/取消、已应用条件展示、字段依赖、字段频率与数量分层 | schema 描述表单字段和交互；宿主控制应用查询和请求；列头筛选为待验证候选；数量布局见第 5.3 节 |
| 字段 | key、dataIndex、label、display/displayFormat、filter.control、字段显隐、默认值、必填/校验、依赖、选项、转换、控件 props | 公开类型与控件渲染由 Sunxu 固定；复杂字段用自定义 renderer |
| 表格列 | 列顺序、显隐、宽度/最小/最大宽度、拖拽调整、固定列、对齐、标题、单元格渲染、省略/换行、格式化、复制、响应式 | 列默认行为由 schema 控制；视图/个人状态可覆盖非锁定列，`fixed:false` 显式取消默认固定；宽度拖拽依赖有效宽度；自定义 `rendererKey` 只返回单元格内容 |
| 列排序/筛选 | 本地/服务端排序、单列/多列排序、默认排序；可选列头筛选 | 排序纳入首期；MES 直接字段清单没有列头 `filters` / `onFilter` 用量，列头筛选不进入首期 API，按未来复用证据再评审 |
| 分页 | 开关、页大小/选项、总数、位置、页码变化、页数变化、总量摘要 | 服务器返回总数；常用外观固定，极少数布局经显式变体配置 |
| 行选择 | checkbox / radio、默认选中、禁选规则、跨页保留、选择列宽、选中提示、批量动作 | 选择 keys 和批量行为由宿主管理 |
| 行操作 | 统一三点菜单、稳定顺序、危险语义、禁用/显示、菜单分组 | 行操作契约见第 9 节；业务规则仍由宿主提供 |
| 列表级操作 | 新增/导入/刷新/导出/打印/设置等 | 处于结果区紧邻工具栏；主操作最多一个视觉 primary |
| 行结构 | 展开行、树形数据、子表/详情区域、展开图标与默认展开项 | 数据结构由宿主提供；复杂详情使用命名的行内容 renderer，展开区位置和表格结构仍由 schema/工作台拥有 |
| 行交互 | 行点击、行级样式、拖拽排序、行内编辑 | 事件和保存由宿主处理；编辑表单规则复用表单 schema，不把领域保存流程写入 Table |
| 汇总 | 当前页 `sum/count/min/max`、服务端过滤结果摘要、具名 summary renderer | 当前页数值汇总忽略 null、undefined、空白字符串和非有限数值；`0` 是有效数值；`count` 统计 `valueKey` 非空值。跨页/筛选结果摘要仅显示 request 的 `summary`，不从当前页推算 |
| 列状态 | 用户调宽、排序、显隐、默认锁定列、恢复默认、列组 | 状态存储接口受控；持久化 key 必须按页面和租户范围隔离 |
| 保存视图 | 系统/个人视图、默认视图、重命名/删除/排序、未保存变更提示、快照字段白名单、视图过多时的收纳 | 宿主管理视图对象和授权；schema 定义允许快照的状态域，行为见第 5.4 节 |
| 表格显示 | 密度、行号、审计日期列、空态引导、单元格格式、边框、斑马纹 | 有明确业务价值的选项进入 schema；品牌表现由设计 token 固定 |
| 加载与错误 | 初次加载、刷新、局部加载、错误、重试、过期数据 | 错误原因与重试由宿主提供；组件按状态呈现 |
| 空状态 | 无数据、筛选无结果、尚未配置/缺少上游数据 | 区分原因并由宿主提供动作或说明；不只显示“暂无数据” |
| 滚动与大数据 | 横向滚动、固定表头、纵向滚动、工作台填充、虚拟列表 | 虚拟化须验证展开/选择/固定列兼容性；小屏不令整页横向溢出 |
| 导出 | 当前页/筛选结果、字段/列布局、导出入口 loading | 导出请求和数据权限由宿主处理；仅将列配置作为宿主输入 |
| 无障碍 | 表单 label、错误关联、菜单按钮名称、键盘顺序、选中/排序状态、响应式 | AntD 原生语义基础上补充 schema 生成的标签和状态说明 |
| 扩展 | 单元格/字段内容 renderer、特殊树/详情结构、原生 Table 窄扩展 | 标准列表必须由 schema 完整配置；扩展只补内容或底层缺口，不能接管筛选、工具栏、列/分页或工作台布局；重复出现的扩展要升级为正式 schema 能力 |

### 6.1 第一版能力分级

**P0：** 字段 schema、查询表单、关键词/快捷/高级筛选、表格列、服务端分页/排序/筛选、加载/错误/空态、工具栏、统一三点行操作、行选择/批量操作、固定布局、列显隐与默认宽度。

**P1：** 拖拽列宽/排序、保存视图、密度、Facet/状态 Tab、汇总、展开行/树形数据、填充高度、导出列布局。
**P2 / 待收口：** 大规模虚拟滚动组合、复杂多级表头、服务端全选、复杂本地聚合等仍需 MES 用量和交叉组合证据。当前类型已暴露 `TableSchema.virtual` 与 `columnGroups`，但其稳定支持范围尚未验收；正式发布前要么补齐示例/组合验证并写明限制，要么从公开 API 移除，不能用“类型已存在”替代该决策。

分级是实施次序，不是审计遗漏；列表 schema 的完整配置清单必须在稳定发布前逐项记录“已实现并验收 / 仅有类型 / 宿主适配 / 不支持及理由”。

### 6.2 MES 业务 profile 补充

以下是消费端业务配置和适配器要求，不下沉为 Sunxu Web 的 MES 专用字段或默认行为：

| MES 场景 / 既有规则 | schema 与工作台应提供的能力 | MES 消费端约束 |
|---|---|---|
| 轻量主数据列表 | 可不启用个人视图、Facet、抽屉；只配置关键词和少量常用条件 | 不因为 schema 统一而强制增加视图栏、更多筛选或复杂设置 |
| 复杂单据列表 | 支持关键词、组合筛选、排序、列配置、保存视图；状态快捷预设用个人视图或独立业务 Tab 承载，不能重复表达 | FilterForm schema 按现行 `DocumentFilterDrawer` 规则渲染：字段默认全部展开、不新增第二层收起；字段区独立滚动、底部重置/取消/查询固定；筛选内容左右边距沿用 24px。页面仅列字段配置，不传 Drawer children |
| 关键词 | 结果区工具栏内单独配置一条临时关键词；placeholder 说明真实匹配字段范围；Enter、搜索和清空均提交列表查询 | 使用现有 `DocumentKeywordSearch` / `ListKeywordSearch`；输入法组合期间不误提交；关键词不进入个人视图，视图栏不重复展示关键词 chip |
| 重复查询工作队列 | 支持用户个人视图，保存业务筛选、状态预设、排序和列设置 | MES 用 `personal-only`；首次建用户 starter views 由 host service 一次性完成，用户删除后不自动重建；升级旧“记住筛选”时按字段白名单迁移，失败/损坏需保留本地记忆并提示重试；导出、汇总、深链和刷新复用同一当前查询 |
| 请求、分页和排序 | Workbench request 模式接入规范化 request adapter，明确总数/错误/重试/并发请求行为 | 适配现有 `createListRequest`、`DEFAULT_PAGINATION` 和 ProTable 服务端排序映射；公共库不直接 import MES 工具；页大小记忆只有一个宿主存储 owner |
| 字典和关联候选 | 支持静态 `options`，以及宿主推送的 loading/error/搜索回调状态 | MES 状态枚举来自 `constants/status.ts`，字典通过 `useDict`，用户/设备/客户/供应商等候选优先通过 `selectOptions` 中的具名 request；页面不重复请求和映射 label/value |
| 行权限与状态动作 | 行操作 schema 支持三点菜单、稳定顺序、禁用原因；无动作时隐藏空操作列 | 列表与详情复用后端 `availableActions`、RBAC、状态机和主 Service；消费端传入可见动作数据，不能在 schema 复制状态分支或权限码；后端始终复核 |
| 批量动作 | 支持 `rowSelection` 和与选中状态相邻的批量操作区，保留已选数量和清除动作 | 只有后端提供批量 ID 合同、幂等、逐行权限/状态校验及逐行结果时才开放；事实类出入库还要预检和逐单复核；编辑、物流、数量/仓库/批次、退货默认逐单 |
| MES 列识别顺序 | `ListSchema.fields` 声明顺序决定默认列顺序；字段的 `table` 配置列固定、显隐和宽度；用户可调顺序由列状态管理 | 物料类列表优先展示物料名称、编码、规格/型号、单位、业务数量；审批、异常处置、时间线追踪或状态待办可将状态/时间前置，但不挤掉物料识别与数量核对信息；图片、备注、创建时间等辅助信息后置 |
| 可选上游配置 | 字段校验、disabled 和必要提示可以由宿主业务契约驱动 | 不把 BOM、路线、设备、仓库、质检模板、班次、审批链等增强配置写死为所有客户必填；仅 OpenAPI/后端策略明确阻断时才拦截主流程 |

基线证据包含 MES Admin 当前 `main` HEAD `ef2f8274d116ed4c0950a949959c4391eb2347c0`、规则文件和 `docs/migrations/mes-admin-component-usage-2026-11-19.json`。该 JSON 是基于旧基线提交的组件导入/JSX 使用快照，统计表格组件高频度，但不是当前 HEAD 的逐页 prop 使用清单。正式迁移前仍须生成字段、`ResizableProTable` 扩展 props、request、视图和操作列的逐页映射；不能把使用次数误写成 prop 完整审计结论。

### 6.3 MES 列表业务分类与配置决策

MES 列表不应只按“筛选字段有几个”决定配置。先判断当前结果区承载的对象和岗位任务，再选择列表 profile；同一页面内有多个结果区时，每个结果区可以采用不同 profile。

| 业务 profile | 主要任务与真实对象 | 默认列表配置 | 不能越界的业务语义 |
|---|---|---|---|
| A 级权威单据 | 采购、销售、生产计划/工单、质量等需多岗位反复定位和处理的计划、承诺或实际结果 | 关键词、结构化筛选；有重复查询任务时启用 `personal-only` 视图、筛选抽屉、排序与列状态 | 单据是唯一事实来源；状态快捷预设不能另造业务状态；列表动作与详情共用后端 `availableActions`、权限、状态机和 Service |
| B 级中等复杂列表 | 有若干查询维度，但尚无证据证明用户需管理多套长期查询组合 | 保留关键词、ProTable 式轻量搜索和基础列偏好；复杂度或重复任务被证实后再升级 | 不因字段数量达到通用阈值就强制加视图、抽屉或个人视图 API |
| C 级维护型主数据 | 客户、供应商、物料分类、组织、字典及低频配置 | 关键词/少量结构化条件和基础列设置；默认不启用视图栏、Facet 和筛选抽屉 | 维护动作使用当前列表/表单上下文；不能为统一外观增加无业务收益的配置状态 |
| 查询台账/追溯 | 批次、库存、线边库存、库存流水、仓储交易、明细合账等可筛选、钻取、导出的记录 | 按对象字段设计日期、物料、仓库、批次、来源单等查询；必要时单独评估台账视图 | 台账只承担查询、钻取和导出，不形成制单、确认或审批的第二入口；记录行与来源权威单据关联 |
| 任务队列/现场作业 | 有独立岗位、分派、扫码/设备交互或明确完成标志的高频作业 | 可配置岗位范围、状态、责任人、优先级及队列刷新；复杂处理可用专用工作区 | 只有满足独立岗位任务条件才建作业工作台；工作台委托权威单据动作，不复制事实或确认流程 |
| 报表、运行记录与多结果工作区 | 统计汇总、运行日志、监控面板或同页多个不同口径的结果区 | 每个记录结果区持有自己的查询和关键词；汇总由服务端返回并注明统计范围 | 不用一个页面级关键词同时改变多个结果区；总计/统计必须与当前完整筛选一致，不能把当前页求和伪装成结果集汇总 |
| 明细子表、嵌入表和选择弹窗 | 主单据下的行项目、详情子表、关联实体候选 | 继承父对象/路由的固定上下文；只启用局部需要的筛选和分页 | 不自动继承主列表的视图、关键词、导出或行操作；选择候选需能识别实体，不能把子表当成第二个权威列表 |

MES 已有单据列表盘点的 A/B/C 级规则可作为初始候选：A 级常见信号是至少 5 个有效筛选维度并覆盖状态、关联对象、日期中的两类，或 10 个以上主要业务字段且覆盖至少三类决策维度，或已有多岗位重复查询证据；B 级为中等复杂度但尚无稳定重复组合；C 级维护列表通常不超过 4 个有效筛选、8 个主要业务字段，以新增/编辑/停用和简单检索为主。**字段数是筛查信号，不是自动开关**；单据/台账/多结果区的业务对象判断优先于纯计数，最后由岗位任务和真实用量决定是否升级。

历史业务盘点中的采购订单和生产工单是复杂列表样板；销售订单、销售出库、采购入库/退货、销售退货和生产计划属于复杂单据改造范围，质检单为后续候选。采购申请、采购询价、销售报价及部分生产/委外作业先观察，不因字段多就统一启用保存视图。客户、供应商、物料分类、工艺路线、工作中心、会计科目等是轻量维护型主数据；库存、批次、交易和明细合账按只读台账另行审视。此名单来自不同日期的盘点文件，用作业务分类证据，实施迁移仍要按当前 HEAD 逐页复核。

### 6.4 查询上下文、视图与单据动作的 MES 约束

MES 的一个请求可能同时包含权限隔离范围、路由带入的来源单、用户可切换的状态范围、表单筛选和临时关键词。它们不能统称为一份可任意保存的 `scope`：

| 查询层 | 示例 | 请求中是否携带 | 能否写入个人视图 | 所有者 |
|---|---|---|---|---|
| 固定安全上下文 | 租户/公司、数据权限、当前组织授权范围 | 由宿主和后端授权上下文带入；组件不得覆盖 | 否 | 认证/授权与后端 |
| 路由/父对象上下文 | 从采购订单进入的来源单、从物料详情进入的物料 ID、子表所属单据 ID | 按页面/API 契约带入 | 默认否；只有业务明确允许跨入口复用时，宿主才将它映射为可保存的业务条件/范围 | 路由宿主/父对象 |
| 可切换业务范围 | 主 Tab、状态/队列范围、Facet 当前选择 | 是 | 仅当 `views.snapshot` 明确包含且该范围适合个人复用时 | 列表宿主 |
| 已应用查询条件 | 供应商、物料、日期、批次等结构化筛选 | 是 | 视图启用时按字段白名单保存 | 查询状态控制器 |
| 临时定位条件 | MES 通用关键词 | 是 | 默认否 | 当前结果区 |

保存视图只能保存业务允许的可切换范围与查询状态；不能保存、覆盖或泄漏租户/权限上下文，也不能让打开视图改变父对象、详情来源或用户授权。应用视图时始终保留当前 `fixedContext`；如果业务允许来源单等条件跨入口保存，宿主须把它显式建模成可保存的业务条件/范围，不能把它放入 `fixedContext`。页面深链可以预填/固定查询条件，但其优先级、是否可编辑、是否写入视图必须由宿主显式配置。对“全部”范围不得假设为一个状态码：有些现有列表的默认“全部”会排除取消/关闭记录，追溯页面则可能明确包含它们；request adapter 必须保持原接口语义。

MES 个人视图与快捷范围要选一种权威呈现。同一状态若已作为用户可编辑的起始个人视图，就不再额外渲染同义 `statusFilters` 或系统 Tab；状态名称用业务语言，隐藏后端状态码。独立于视图的工作队列范围才作为 Tab/Facet，并需说明是否可保存。销售订单/采购订单等已迁移列表中，排序由当前视图唯一控制，禁止叠加浏览器级表格排序缓存；列宽偏好可独立持久化。

单据操作配置只描述动作身份、呈现位置和宿主已计算的可见/禁用状态。标准动作遵循当前对象上下文，统一叫“新增”“编辑”；不同业务语义使用真实动作动词，不在按钮上重复单据名称。需要数量、仓库/库位、批次、物流、退货或冲正原因的动作必须打开对应单据上下文的业务表单；不能伪造成列表上一键确认。所有详情可执行的单据级动作，桌面列表行保留同一 `availableActions` 驱动的更多入口。批量动作除既有 `rowSelection + tableAlertOptionRender` 呈现外，还要有稳定 ID 合同、幂等键、权限/状态逐行复核和逐行结果；收发等事实动作先预检再实时复核，部分成功时明确成功、失败、跳过项，不得以整体 toast 掩盖逐行结果。

物料相关选择器、清单、单据行、导出和打印共用同一识别优先级：物料/产品名称、编码、规格/型号、单位、业务数量；然后才是来源单、客户/供应商、仓库、批次、交期、状态等上下文。审批、异常处置、时间线追踪或按状态处理待办时可以把状态/时间提前，但仍须保留物料识别和数量核对信息；图片/附件、备注、创建更新时间等辅助信息后置。数量列必须使用该流程的真实业务名（计划、需求、订购、报工、收发、库存等），不可统一叫“数量”。如果后端只返回物料 ID，候选项仍需由宿主注入可识别的名称、编码和规格；默认仓库/设备/路线/模板只能来自明确配置、唯一候选或用户选择，必须可见且可改。

上述 profile 以 MES Admin 的单据视图盘点、141 个列表关键词全量盘点和现行 AGENTS/项目规则为来源。它是消费端配置指引；不会要求 Sunxu Web 新增 MES 页面类型、状态常量、菜单、API 或跨结果区全局搜索。

### 6.5 基线 MES 字段覆盖核查

基线的查询字段和可参与 Pro 搜索的列表字段覆盖文本、数值、枚举单选/多选、日期/日期范围、日期时间、布尔、树选择和远程候选。AST 中没有发现级联、单选组/复选组、时分控件等直接声明；这些保留为后续候选，不作为首期 API。采购、销售、生产、仓储、质量、财务和系统维护字段都通过字段 `key`、`dataIndex`、`title`、`filter` 与 host options 表达；物料、供应商、客户、仓库、设备、工单、用户等不是新的通用控件类型。远程候选由宿主 loader 查询并注入；物料这类需要同时辨认名称、编码、规格、单位或自定义字段的复杂候选使用有名称的业务 renderer，不把实体专用字段写入通用 `ListOption`。

字段呈现仍需补两项 MES 明确需要的通用语义：

1. **数量与单位：** `CellDisplayKind` 增加 `quantity`，并支持精度和单位来源。MES 的计划量、订购量、收发量、库存量、报工量等必须使用具体业务字段名；需要带单位时引用单位字段或由具名 renderer 使用宿主单位字典。`SummaryField` 已有 quantity 格式，单元格 API 也必须覆盖。
2. **金额与币种：** `currency` 展示支持固定币种或引用记录中的币种字段，并采用该币种的格式规则；不能默认所有 MES 金额都使用人民币符号和两位小数。汇总格式与单元格格式统一使用 `currency` 语义。

例如，单位可引用行数据路径，也可固定为已本地化的单位文案；币种可固定或引用行数据。字典编码转换、复杂物料组合标签仍由宿主 formatter/具名 renderer 处理：

```ts
{
  key: 'receivedQty',
  dataIndex: 'receivedQty',
  title: '收货数量',
  display: 'quantity',
  displayFormat: { precision: 'auto', unit: { field: ['unit', 'name'] } },
}

{
  key: 'amount',
  dataIndex: 'amount',
  title: '金额',
  display: 'currency',
  displayFormat: { currencyCode: { field: 'currency' } },
}
```

Pro 基础类型、MES 使用的控件和上述字段语义足以构成通用 schema 首批能力；不建议继续增加物料选择器、仓库选择器、供应商选择器等领域专用 `FilterControlKind`。下节给出当前 MES Admin `main` 的静态字段/结果区盘点，并区分静态列声明、共享壳透传和运行时动态字段；它覆盖本方案相关的表格结果面，不等于 MES 全部页面、服务端 DTO 或运行时权限分支的穷举。

### 6.6 MES Admin 当前结果区盘点

盘点基线为 `/Users/suconnect/Desktop/code/mes-main/mes-admin` 的 `main` / `ef2f8274d116ed4c0950a949959c4391eb2347c0`，扫描 421 个运行时 `src/pages` 文件（排除测试/规格文件）。逐字段 AST 快照见 [`mes-list-schema-field-inventory-2026-11-28.json`](./migrations/mes-list-schema-field-inventory-2026-11-28.json)，每项带源文件、行号、路由（可映射时）、字段 key/dataIndex/title、Pro `valueType`、筛选/显示标志、枚举/选项引用和 renderer/helper 引用。

| 范围 | 基线计数 | 对方案的意义 |
|---|---:|---|
| 页面里的直接表格声明 | 251 个：207 个 ProTable、43 个 AntD Table、1 个 EditableProTable；分布于 150 个文件 | 是字段级静态清单主体；直接 JSX 里的 `columns` 和查询字段逐项纳入 JSON |
| 共享列表壳调用 | 64 处：30 个 `ListPageShell`、34 个 `CrudListWorkbench` | 与直接表格可能是同一个结果区，不和 251 相加；JSON 记录了调用点的 JSX 属性名和可静态展开的嵌套属性名，不等于已核对属性值、状态行为或服务端语义 |
| 其他表格型呈现 | 73 处：29 个 `DetailTable`、11 个 `DocumentDetailLedgerTable`、8 个 `AutoScrollTable`、5 个 `SelectedWorkOrdersTable`、4 个 `DocumentLineEditableTable`，以及 16 个单次出现的专用表格组件 | 按只读明细、单据台账、大屏、候选选择、可编辑明细、单次领域呈现分开判断，不全部改造成 ListWorkbench |
| 全部表格型 JSX 引用 | 324 处 | 等于 251 个直接表格声明 + 73 个专用表格呈现；共享列表壳是包裹层，不属于这个 Table/Grid 标签计数 |
| 直接声明的字段/列条目 | 2,636 项，含查询字段、操作列、辅助列与重复业务字段 | 这是字段声明次数，不是唯一业务字段数量；929 个不同的原始 `dataIndex` 表达式也不能当作业务字段总数 |

直接声明中的静态 `valueType` 计数如下（同一字段跨列表重复计数，默认值包含 AntD Table 列）：`select 322`、`dateTime 192`、`date 57`、`dateRange 54`、`digit 20`、`option 38`、`text 7`、`treeSelect 1`、`switch 1`、`money 1`、`indexBorder 1`，另有 1 个写作 `option as const`；其余 1,941 项使用默认/未显式指定类型。值类型计数用于确认字段语义覆盖，不据此推出要创建同名组件或独立控件。

其中静态标记为 **search-only** 的字段有 270 项：默认类型 137、`select` 59、`dateRange` 54、`date` 12、`text` 6、`digit` 1、`switch` 1。ProTable 数据列也可能按默认规则生成搜索项；列上显式 `search: false`、条件 `search` 和动态字段会改变运行时结果，因此这些静态计数不能直接当成全部可见筛选控件数。`mode: 'multiple'` 共 4 处，其中 2 处是 search-only；Schema 用明确的 `multiSelect` 表达其业务语义。

字段行为的静态证据：159 处 `valueEnum`、66 个远程 option `request`、37 个 `fieldProps.options` 引用、190 组 `fieldProps`，以及 1,419 个 render、187 个 sorter、38 个 `sortValue` 回调。直接声明字段中出现 `showSearch`（77 处）、`filterOption`（36）、`optionFilterProp`（35）、`allowClear`（16）、`mode: 'multiple'`（4）、日期 presets、数字 `min/precision` 等；共享壳透传字段另有单独记录，可能与直接列重叠，不加总成使用次数。Schema 把多选收敛成 `multiSelect` 语义类型，不透传原始 `mode` 或整份 AntD props。只把跨页面稳定、确有用途的控件属性纳入白名单。MES 当前 `formatCurrency` 默认输出人民币符号，`formatQty` 会拼接单位；这两个宿主函数不能成为通用默认币种/单位规则，所以数量与币种必须由字段格式配置或宿主 formatter 明确提供。

有 91 次 `createActionColumn` 工厂调用，动作集合还受权限、记录状态和业务数据影响。另有 56 个字段 spread/条件数组和若干工厂字段；其中可确认有 12 次单据行自定义列工厂、9 次物料自定义列工厂、7 组 `lineCustomFieldColumns`，以及条件/权限列和不同单据上下文的列集。物料字段可来自服务端字段 schema，带 `schemaVersion`，并含 `customValues`、`customComputedValues`、`customComputedErrors`；不能把字段名称预先写死到通用库里。JSON 保留动态入口的源位置，实际生效字段由宿主把本次 schema 解析结果注入列表。

以下实现分类是本轮设计边界：

- **标准可 schema 化列表：** 共享列表壳内的一般主数据、业务单据、队列和查询台账。用同一字段定义分别配置 `table` 与 `filter`。
- **共享单据台账：** 11 个 `DocumentDetailLedgerTable` 用保存视图、过滤、排序和导出，具备稳定复用价值；可复用 ListSchema 的字段、查询、列状态和结果请求契约，但业务台账组件继续负责其单据域呈现和导出接缝，不因此合并成一个新的“所有台账”组件。
- **只读明细与大屏：** `DetailTable` 用字段/展示类型即可，不需要关键词、视图、筛选 Drawer 和列表操作。`AutoScrollTable` 的自动滚动是 8 个大屏实例的独立展示交互，不纳入 ListWorkbench 查询 schema。
- **编辑明细与一次性业务表格：** `EditableProTable`、编辑型 document line 及单次出现的报价/财务/库存结果表属于表单或业务域，不把单据提交、行编辑和公式引入只读 ListSchema。

### 6.7 当前调用点配置面的覆盖状态

本轮补充了 JSX 属性级静态盘点。JSON 的 `summary.staticPropAudit` 给出调用频次；每个结果区还记录 `jsxPropNames` 与可静态展开的 `nestedPropNames`。它们只证明代码声明了哪些属性，不解析 spread 最终值、运行时条件、闭包状态或 API 请求结果；直接表格与工作台 wrapper 可能是同一结果区，计数不能相加。

| 范围 | 已静态确认的配置面 | 当前判断 |
|---|---|---|
| 251 个直接表格声明 | 高频属性包括 `columns` 247、`rowKey` 237、`pagination` 205、`scroll` 173、`search` 157、`request` 150、`params` 98、`toolBarRender` 98、`dataSource` 97、`rowSelection` 26、`tableAlertOptionRender` 23、`summary` 20、`expandable` 17、`columnsState` 12 | 字段、查询、请求、分页、排序、选择、汇总、展开和列状态在方案中均有目标 API；还没有逐个页面核对实际值与 API 映射 |
| 34 个 `CrudListWorkbench` 调用 | 全部出现 `tableProps`、`as`、`fill`、`renderTable`；32 处有 `search`、29 处有 `toolbarActions`、28 处有 `proTableSearch`。AST 已确认 34/34 个 `renderTable` 都包含一个直接表格声明，并关联到 34 个直接结果区、471 个字段条目 | `fields: []` 不能解释成缺列：26 个 wrapper 的列在 `renderTable` 内层表格；另外 8 个 wrapper 还有独立声明字段。字段条目有重复和不同用途，语义去重及逐页映射仍待完成；`renderTable` 不作为标准 schema 的扩展入口 |
| 30 个 `ListPageShell` 调用 | 全部有 `request/columns/tableProps/title`；静态展开得到 582 个 wrapper 字段条目，4 个调用点未从 wrapper 的 `columns` 中展开出字段。另识别到 13 个调用点子树中的 19 个直接表格声明、258 个字段条目 | 19 个子树表格还没有逐个判定是主结果表、弹窗表还是明细表，不能直接与 wrapper 字段相加。27 处有 `tablePersistenceKey`、25 处有 `containerMode`、14 处有 `extraToolbar`、13 处有 `exportConfig`、12 处有 `createPermission`、6 处有 `filterInitialValues`、6 处有 `documentSavedViews`；逐页参数、权限与导出条件仍待映射。`title/containerMode` 属页面容器，不应复制到列表 schema |
| `ListPageShell.tableProps` | 可解析嵌套键包括 `actionRef` 27、`formRef` 20、`search` 14、`params` 11、`rowSelection/tableAlertOptionRender` 各 7、`toolbar/columnsState` 等 | 分别映射到窄工作台句柄、query/fixedContext/scopes、selection、toolbar 和 preferences；`actionRef` 不能作为第二个全量 ProTable 控制面透传 |

以下能力目前只是**有目标归属，尚未完成逐调用点契约核对**：

- `createPermission/onCreate`、导入、导出、额外工具栏动作要统一复用 toolbar/action API。导出必须按每个列表核实当前已应用筛选、排序和导出列是否来自同一查询快照；静态属性名不能证明闭环。
- `formDrawer` 在 3 个 `ListPageShell` 调用点出现，但新增/编辑字段、容器、提交、校验和成功后刷新没有纳入本 ListSchema API。第 7.3 节只是 ProForm 设计盘点；独立 `FormSchema` 及其与列表动作的集成尚未完成。
- `batchActions/getBatchSelectionItem/extraBatchActionRender` 在共享壳中有使用。基线要求的选择覆盖范围、预检摘要、不透明准备结果、逐项结果和失败项重试已补入目标 API；幂等请求键、业务预检和逐项状态校验仍由宿主拥有，逐页适用性和后端契约尚未核对。
- helper、spread、条件列和服务端动态字段无法从 AST 展开。已记录 92 个 helper、56 个 spread 和动态 schema 入口，但尚未完成逐项“映射/renderer/业务组件/不迁移”判断。
- `style/className/locale/footer/postData/onRow` 等低频直接属性尚未逐项核实。样式类不应任意透传；其余必须判断是否落入设计 token、空态/汇总/行行为，或作为单页领域例外。

**覆盖结论：64 个共享列表入口的前端静态语义盘点已完成，不等于 MES 全链路场景已穷尽。** 新增的 [`MES 列表调用点语义审计`](./mes-list-callsite-audit.md) 逐项核对了 34 个 `CrudListWorkbench` 和 30 个 `ListPageShell` 的可见结果、查询/服务 mapper、权限/动作与迁移决定，并识别出两个结果区、`columns={[]}` 子树表格、动态 helper/spread 等例外。该审计没有修改 MES 来源仓，也没有追查 mes-node DTO、服务端权限/租户、mes-app 共享语义或浏览器运行时；其中明确标为迁移前回查的动态字段、值转换、排序白名单和导出快照仍须在消费工程核验。

### 6.8 表单、专用表格与操作闭环的专项结论

下表是补充的 MES Admin 只读调用点审计。调用次数来自 `src/pages` TSX 静态 AST，不等于独立业务流程数；以下判断不证明运行时权限、接口结果或交互状态。

| 范围 | 基线证据 | 对组件边界/API 的要求 | 尚未完成 |
|---|---|---|---|
| 新增/编辑与确认表单 | `ModalForm` 142 处/89 个文件、`DrawerForm` 16 处/15 个文件、业务 `FormDrawer` 21 处/17 个文件、`DocumentModalForm` 21 处/14 个文件；另有 `ProForm` 10、`ProFormList` 10、`Form.List` 11、根级 AntD `Form` 9。未发现 ProForm `SchemaForm`、`BetaSchemaForm`、`StepsForm` 或 `StepForm` 的调用。`ListPageShell.formDrawer` 仅 3 处，例如[设备维护](../../mes-main/mes-admin/src/pages/equipment/maintenance/index.tsx#L404)和[设备工装](../../mes-main/mes-admin/src/pages/equipment/tooling/index.tsx#L1023) | 已新增与 `ListSchema` 分离的独立 `FormSchema` / `SchemaForm`，承接可复用单记录字段、分组、基础规则和依赖布局；列表 schema 只引用宿主创建/编辑动作。动态业务字段、远程实体候选、DTO 映射、单据流程、确认动作、上传策略和业务计算仍归宿主/领域表单。ProForm 继续由根出口直接提供，不包装或转换 | 已有 FormSchema API 设计和首版实现，但字段值类型约束、校验边界、错误恢复、renderer 接缝及真实浏览器/辅助技术验收须以修订契约和集成验收为准；尚未逐类核实所有 MES 表单的完整提交闭环与状态机。动态 schema 入口示例：[应用注入自定义字段 schema](../../mes-main/mes-admin/src/app.tsx#L1190) |
| 只读明细、台账与大屏 | 73 个专用/非标准表格点：`DetailTable` 29、`DocumentDetailLedgerTable` 11、`AutoScrollTable` 8、`SelectedWorkOrdersTable` 5、`DocumentLineEditableTable` 4，以及 16 个单次领域表格。单据明细台账实例见[报价明细台账](../../mes-main/mes-admin/src/pages/sales/quotations/detail-ledger.tsx#L564)；大屏实例见[仓库大屏](../../mes-main/mes-admin/src/pages/large-screen/warehouse.tsx#L453) | `DetailTable` 只复用列/展示类型；台账可复用字段、筛选和偏好接缝，但保留单据域工作流；大屏自动滚动不拥有列表查询 API；批量选择预览、汇总报表和查询结果也不因视觉上是 Table 就归入 `ListWorkbench` | 73 处已分类，但未逐项核对专用组件内的完整字段、分页、权限和动态数据语义；专用表格不能据总数宣称已纳入 schema |
| 可编辑行项目 | `DocumentLineEditableTable` 4 处，唯一 `EditableProTable` 用在凭证分录编辑。实现有行新增/复制/批量编辑/展开/汇总/列宽等交互；例：[收货单行项目](../../mes-main/mes-admin/src/pages/warehouse/receipts/index.tsx#L1280)、[凭证编辑器](../../mes-main/mes-admin/src/pages/accounting/vouchers/editor.tsx#L625) | 不进入只读 `ListSchema`。只有多种表单真实复用时，再抽独立 `FormSchema` / 行项目契约；派生值、计算公式、编辑校验和提交仍由领域表单拥有 | 未完成所有行项目类型与字段、业务计算规则和跨表单共性盘点 |
| 筛选和视图 | `CrudListWorkbench` 有 `search` 32、`proTableSearch` 28、`viewBar` 5、`primaryTabs` 3、`quickFilters` 3、`filterActions` 1；`ListPageShell` 有 `documentSavedViews` 6、`filterInitialValues` 6。保存视图使用字段白名单和页面级值映射，见[视图 hook](../../mes-main/mes-admin/src/hooks/useDocumentListSavedViews.ts#L11) | 分开建模主范围 Tab、状态筛选、快捷条件、结构化筛选、个人视图；视图 UI/持久化状态可复用，筛选回填及到 request DTO 的映射由宿主注入 | 未完成 64 个列表逐页的查询条件、默认值、参数优先级、深链和视图字段白名单核对 |
| 导入/导出 | `ListPageShell.exportConfig` 13 处、`importConfig` 3 处。壳默认导出函数只拿临时关键词参数，保存视图条件和排序有页面自行组装的情况，例：[盘点导出查询](../../mes-main/mes-admin/src/pages/warehouse/stock-counts/index.tsx#L896) | 导出动作应收到同一份已应用 query snapshot，再由宿主适配导出服务；导入是宿主提供的业务动作，不扩大为通用列表 schema 的文件处理 DSL | 未逐页对齐筛选、排序、列、导出范围和权限；不能仅凭 prop 名认定结果与当前表格一致 |
| 批量操作 | `ListPageShell.batchActions/getBatchSelectionItem/extraBatchActionRender` 各 2 处，但采购订单等页面还在 `rowSelection + tableAlertOptionRender` 中自定义动作，见[采购订单批量操作](../../mes-main/mes-admin/src/pages/purchase/orders/index.tsx#L2399)。业务 hook 含 client request id、逐项失败/跳过、保留失败项及仅重试，内部领用还有 prepare 预览和业务日期，见[批量动作 hook](../../mes-main/mes-admin/src/hooks/useBusinessBatchAction.tsx#L178)及[领用预检](../../mes-main/mes-admin/src/pages/warehouse/internal-issue/index.tsx#L1584) | 新 API 已定义 `SelectionState` 覆盖范围、宿主预检摘要、不透明准备结果、逐项结果和失败项重试；幂等请求键、业务 prepare/执行、逐项状态校验仍由宿主拥有 | 后端契约、权限/状态校验和预检是否可复用尚未逐页核对；未验证运行时失败恢复 |
| 权限、排序和运行时分支 | 91 次 `createActionColumn` 调用；字段含 renderer/helper、条件列、动态 schema；`rowSelection` 26、`summary` 20、`expandable` 17、`columnsState` 12 等属性已静态计数 | 列表组件只呈现宿主已算出的可用动作和结果；排序/筛选白名单及权限来源由服务端/宿主决定，`summary` 不直接抽象成公式 DSL | 未运行权限态、API、租户数据或服务端排序白名单；条件闭包/helper/spread 仍需逐项解析 |

因此这轮进一步补齐了**静态用量与组件边界证据**，但没有把全基线所有业务场景核验完。当前扫描仅覆盖 `mes-main/mes-admin` 指定 HEAD 下的 Web `src/pages`；没有对 `mes-node`、`mes-app`、桌面端/小程序、接口白名单和运行时页面做全量审计。

#### 基线做法的保留与纠偏

以下是根据基线规则和明确审计证据做出的方案修正，不代表已经修改 MES 消费页面。通用契约保留可复用的业务价值；有害或不一致的既有表现不因“兼容现状”而固化：

| 基线做法 / 证据 | 纠偏后的设计 | 适用范围 |
|---|---|---|
| 固件与 App 发布行操作由 JSX 按状态拼接；旧审计指出全部进入更多菜单会增加一次点击 | 列表行操作统一使用三点菜单以保证页面间一致；高频主任务应由列表工具栏或行选择后的批量操作承载。危险语义、顺序、授权和确认流程仍由宿主处理，不删减必要动作 | 发布列表和通用 `RowActions`；依据[操作列审计](../../dongjian/ux-audit-operation-column-2026-11-28.md) |
| 复杂单据有很多筛选字段，容易通过嵌套折叠或把所有字段挤在首行解决 | 首行只留关键词和业务确认的高频条件；多字段进入统一 Drawer。MES 文档筛选继续全部展开、固定底部操作、不新增第二层折叠；字段超过 20 个时加分组/字段搜索，而不是再隐藏字段 | 通用布局策略 + MES 文档筛选特例；字段数量策略见 5.3 |
| 关键词、范围和不同结果区可能被页面放到一个共享状态中，重置或查询时跨结果区联动 | 每个结果区拥有自己的关键词和查询快照；关键词默认临时、不进视图；默认重置 `allQuery`，显式选择 `formOnly` 才保留关键词/范围 | 通用多结果页规则；关键词值与重置规则见 5.2、5.3 |
| MES `formatCurrency` 默认人民币符号、`formatQty` 自动拼单位，直接通用化会误报外币、计价精度或单位 | 金额必须声明币种或币种字段，数量必须声明单位或具名 formatter；汇总只有在币种/单位一致时才允许相加 | 所有跨业务消费方；具体格式由字段 schema / 宿主 formatter 提供 |
| MES 个人视图业务规则与通用视图策略不同：要求用户可维护的个人起始视图，不展示不可编辑系统视图，也不在删除后自动补回 | 通用 schema 保留 `personal-only` 和 `system-and-personal` 两种能力；MES 选 `personal-only`，由宿主仅在首次初始化创建起始视图，不设置隐藏 system fallback 或自动重建 | MES 专属 profile，不推广为所有产品的默认规则 |
| 基线里有只读明细、大屏滚动、可编辑子表和一次性业务表格；它们都“长得像表格” | 只把具有列表查询/操作任务且能减少跨页重复的结果区纳入 ListWorkbench；明细、大屏、编辑表和专用报表留在现有领域组件或 AntD Table | 以职责和复用收益决定组件边界；不按 JSX 标签或扫描数量强制迁移 |

**静态盘点限制：** AST 能确认代码中声明了哪些字段与回调引用，但无法确定当前用户权限、远程 schema 返回的动态字段、条件表达式实际取值、接口是否接受某一参数、日期边界/时区和服务端排序白名单。因此 JSON 不是后端 DTO 字段清单，也不把运行时行为标成已验证。涉及动态自定义字段时保存视图必须记录字段 schema 版本；未知/失效 field key 不得静默提交。

## 7. Schema 模型建议

以下类型是**设计示意，不是当前导出 API**。它优先沿用 Pro 中适合业务的字段目录、类型化渲染和表单声明理念，并按 MES 的字段使用方式拆分查询控件与单元格展示；列表工作台另配置范围、视图、操作和状态。字段 key 是 UI/视图快照身份；后端参数映射只在 host request adapter 中定义。

```ts
type FilterControlKind =
  | 'text'
  | 'number'
  | 'select'
  | 'multiSelect'
  | 'treeSelect'
  | 'date'
  | 'dateRange'
  | 'dateTime'
  | 'boolean' // tri-state filter: undefined=unfiltered, true/false=explicit values
  | 'custom';
type CellDisplayKind =
  | 'text'
  | 'number'
  | 'date'
  | 'dateTime'
  | 'quantity'
  | 'currency'
  | 'status'
  | 'tag'
  | 'custom';
type FieldKey<Values> = Extract<keyof Values, string>;
type ListFilterValuePath = readonly [string | number, ...(string | number)[]]; // 非空路径
type DynamicFieldKey = `dynamic:${string}:${string}`;
type FieldFilterValue<Values, Key extends string> = Key extends keyof Values ? Values[Key] : unknown;
type ValueAtPath<Source, Path extends readonly (string | number)[]> =
  Path extends readonly [infer Head, ...infer Tail]
    ? Head extends keyof NonNullable<Source>
      ? ValueAtPath<NonNullable<Source>[Head], Extract<Tail, readonly (string | number)[]>>
      : unknown
    : Path extends readonly [] ? Source : unknown;
type FieldFilterValueAtPath<Values, Key extends string, Path extends ListFilterValuePath | undefined> =
  Path extends ListFilterValuePath ? ValueAtPath<Values, Path> : FieldFilterValue<Values, Key>;
type ListQueryScalar = string | number | boolean;
type DateOnlyValue = string; // 仅 YYYY-MM-DD
type DateTimeValue = string; // ISO 8601，必须含 Z 或明确偏移量
type DateRangeValue = readonly [start: DateOnlyValue, end: DateOnlyValue];
type MultiSelectValue<Value extends ListQueryScalar = ListQueryScalar> = readonly Value[];
type BuiltInFilterValue = ListQueryScalar | MultiSelectValue | DateRangeValue | undefined;
type DynamicFilterValues = {
  customFilters?: Readonly<Record<string, Readonly<Record<string, BuiltInFilterValue>>>>;
};
type RowDataPath<Row> = Extract<keyof Row, string> | readonly (string | number)[];
type ListFieldValueGetter<Row, Key extends string> = (
  row: Row,
  context: { fieldKey: Key; rowIndex: number },
) => unknown;
type CellDisplayFormat<Row> = {
  precision?: number | 'auto';
  unit?: string | { field: RowDataPath<Row> }; // quantity；字段值应已本地化，编码映射由宿主 formatter 负责
  currencyCode?: string | { field: RowDataPath<Row> }; // currency；可固定币种或读取行数据
  dateFormat?: string;
  timeZone?: 'local' | string;
  emptyText?: string;
};
type ListOption<Value extends ListQueryScalar = ListQueryScalar> = {
  label: string;
  value: Value;
  count?: number;
  disabled?: boolean;
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'processing';
  children?: readonly ListOption<Value>[]; // 首期用于 treeSelect；级联候选属于后续评审
};
type FieldGroup = { key: string; label: string };
type SafeFilterControlProps = {
  allowClear?: boolean;
  showSearch?: boolean;
  optionFilterProp?: 'label' | 'value';
  filterOption?: boolean;
  min?: number;                     // number；仅字段确有下界时配置
  precision?: number;               // number；MES 数值筛选已有使用
  presets?: readonly { label: string; value: DateRangeValue }[];
};
type FilterFormItemSchema = {
  tooltip?: string;
  extra?: string;
  colon?: boolean;
  validateTrigger?: string | readonly string[];
};

type ListFieldUnion<
  Row,
  Values extends object,
  Keys extends string,
  ValuePaths extends Partial<Record<Keys, ListFilterValuePath>> = {},
> = {
  [Key in Keys]: ListFieldSchema<Row, Values, Key,
    FieldFilterValueAtPath<Values, Key, Key extends keyof ValuePaths ? ValuePaths[Key] : undefined>,
    Key extends keyof ValuePaths ? ValuePaths[Key] : undefined,
    Keys>;
}[Keys];

type ListFieldSchema<Row, Values extends object, Key extends string = string, CodecValue = FieldFilterValue<Values, Key>, Path extends ListFilterValuePath | undefined = undefined, Dependencies extends string = string> = {
  key: Key;                        // 稳定 field key，同时作为默认表单值 key
  title: string;
  getSortValue?: (row: Row) => string | number | boolean | null | undefined;
  display?: CellDisplayKind;       // 单元格展示；默认按值安全呈现
  displayFormat?: CellDisplayFormat<Row>;
  table?: ListFieldTableSchema<Row>; // 有 table 才是表格列
  filter?: ListFieldFilterSchema<Values, Key, CodecValue, Path, Dependencies>;
} & (
  | { table: ListFieldTableSchema<Row>; dataIndex: RowDataPath<Row>; getValue?: never }
  | { table: ListFieldTableSchema<Row>; dataIndex?: never; getValue: ListFieldValueGetter<Row, Key> }
  | { table?: undefined; dataIndex: RowDataPath<Row>; getValue?: never }
  | { table?: undefined; dataIndex?: never; getValue: ListFieldValueGetter<Row, Key> }
  | { table?: undefined; dataIndex?: never; getValue?: never }
);

type ListFieldTableSchema<Row> = {
  visible?: boolean;
  exportable?: boolean;             // 默认 true；操作列、序号列不进入字段导出
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  fixed?: 'start' | 'end';
  align?: 'left' | 'center' | 'right';
  ellipsis?: boolean;
  wrap?: boolean;
  copyable?: boolean;
  settingsVisible?: boolean;        // 是否出现在列设置中；列是否默认显示只由 visible 管
  resizable?: boolean;
  sortable?: false | 'local' | 'remote';
  sortPriority?: number;            // 多列排序优先级；数值越大越先比较
  sortKey?: string;                 // 远程排序稳定字段 key；host adapter 再映射后端白名单
  valueMap?: readonly ListOption[] | ((row: Row) => readonly ListOption[]);
  rendererKey?: string;             // 只有 display + valueMap 无法表达的单元格内容才配置
};

type ListFieldFilterSchema<Values extends object, Key extends string, CodecValue = FieldFilterValue<Values, Key>, Path extends ListFilterValuePath | undefined = undefined, Dependencies extends string = string> = {
  label?: string;                   // 默认使用 title；筛选标签确需不同文案时显式指定
  surface?: 'quick' | 'advanced' | 'both';
  frequency?: 'high' | 'medium' | 'low';
  groupKey?: string;
  dependencies?: readonly (Dependencies | DynamicFieldKey)[];
  valuePath?: Path extends ListFilterValuePath ? Path : ListFilterValuePath;
  clearOnDependencyChange?: boolean;
  visibleWhen?: (values: Readonly<Values>) => boolean;
  disabledWhen?: (values: Readonly<Values>) => boolean;
  placeholder?: string;
  controlProps?: SafeFilterControlProps;
  formItem?: FilterFormItemSchema;
  valueCodec?: {
    toControlValue?: (value: CodecValue, values: Readonly<Values>) => unknown;
    fromControlValue?: (value: unknown, values: Readonly<Values>) => CodecValue;
  };
  rules?: readonly FormRule[];
} & (
  | { control: 'custom'; rendererKey: string; options?: never; optionSourceKey?: never }
  | ({ control?: Exclude<FilterControlKind, 'custom'>; rendererKey?: never } & (
      | { options?: readonly ListOption[]; optionSourceKey?: never }
      | { options?: never; optionSourceKey?: string }
    ))
);

// table 列必须且只能提供 dataIndex 或 getValue；自定义筛选必须提供 rendererKey；
// 标准筛选的静态 options 与 optionSourceKey 互斥。这些边界由真实 TS 联合类型强制。

type ListSchema<
  Row,
  FilterValues extends object,
  Summary = unknown,
  Key extends string = Extract<keyof Row | keyof FilterValues, string>,
  ValuePaths extends Partial<Record<Key, ListFilterValuePath>> = {},
> = {
  id: string;
  schemaVersion: string | number;
  layout?: 'page' | 'embedded';
  height?: 'content' | 'fill'; // fill 仅在列表拥有独立视口时启用；嵌入区默认继承父级滚动
  rowKey: keyof Row | ((row: Row) => React.Key);
  fields: readonly ListFieldUnion<Row, FilterValues, Key, ValuePaths>[]; // ValuePaths 可为字段 key 提供嵌套值路径的编解码类型
  dynamicFieldSets?: readonly DynamicFieldSet<Row, FilterValues>[]; // 使用动态字段时，FilterValues 应包含 DynamicFilterValues
  query?: FilterFormSchema<FilterValues, Key>;
  scopes?: ListScopesSchema;
  table: TableSchema<Row, Summary>;
  pagination?: PaginationSchema;
  selection?: SelectionSchema;
  rowActions?: RowActionsSchema<Row>;
  toolbar?: ToolbarSchema;
  views?: SavedViewsSchema;
  states?: ListStateSchema;
};

type DynamicFieldSet<Row, FilterValues extends object> = {
  key: string;
  schemaVersion: string | number;
  fields: readonly ListFieldSchema<Row, FilterValues, DynamicFieldKey>[]; // key 必须为 dynamic:<setKey>:<fieldKey>
};

type FacetNode<Value = string> = {
  key: string;
  label: string;
  value: Value;
  count?: number;
  disabled?: boolean;
  children?: readonly FacetNode<Value>[];
};
type FacetSchema<Value = string> = {
  key: string;
  label: string;
  ariaLabel: string;
  placement?: 'sidebar' | 'drawer';
  searchable?: boolean;
  defaultExpandedKeys?: readonly string[];
  items: readonly FacetNode<Value>[];
} & (
  | { selection?: 'single'; defaultValue?: Value }
  | { selection: 'multiple'; defaultValue?: readonly Value[] }
);

type ListScopeSchema<Value = unknown> = {
  key: string;
  ariaLabel: string;
  items: readonly ListOption<Value>[];
  defaultValue?: Value;
  persistence?: 'view' | 'transient'; // 仅 persistence=view 且 views.snapshot 含 scope 时保存；固定路由/权限上下文不属于可切换 scope
};
type ListScopesSchema = {
  primaryTabs?: ListScopeSchema;
  statusFilters?: ListScopeSchema; // MES 已由个人视图承载的状态不重复做快捷筛选
  facet?: FacetSchema & { persistence?: 'view' | 'transient' };
};

type FilterFormSchema<
  FilterValues extends object,
  Key extends string,
> = {
  mode: 'inline' | 'advanced' | 'hybrid';
  ariaLabel: string;
  fields: readonly (Key | DynamicFieldKey)[]; // 引用字段 key；动态 key 使用 dynamic:<setKey>:<fieldKey>
  groups?: readonly FieldGroup[]; // 数组顺序就是分组顺序；字段顺序由 fields 数组唯一决定
  keyword?: {
    initialValue?: string;         // 首次查询默认关键词；可由宿主按路由/父对象上下文组装
    placeholder?: string;
    ariaLabel: string;
    mode?: 'expanded' | 'collapsible';
  };
  searchable?: boolean | { enabled?: boolean; threshold?: number; placeholder?: string; ariaLabel?: string };
  columns?: { default: number; breakpoints?: Record<string, number> };
  resetTo?: 'empty' | 'initialValues';
  resetScope?: 'allQuery' | 'formOnly';
  initialValues?: Partial<FilterValues>; // 首次按字段路径合并：schema < 启用视图快照 < initialQuery.values
};

type ListSort = { fieldKey: string; sortKey?: string; direction: 'ascend' | 'descend'; priority?: number };
type ListPaginationParams =
  | { mode: 'none' }
  | { mode: 'offset'; current: number; pageSize: number }
  | { mode: 'cursor'; cursor?: string; direction?: 'next' | 'previous'; pageSize: number };
type ListRequestParams<FilterValues extends object> = {
  applied: {
    values: Readonly<FilterValues>;
    keyword?: string;
    fixedContext: Readonly<Record<string, unknown>>; // 路由/父对象上下文；租户与授权由 host/server 保证，不接受 schema 覆盖
    scopes: Readonly<Record<string, unknown>>;       // 用户可切换业务范围；视图只保存明确允许的 scope
    sort: readonly ListSort[];
  };
  pagination: ListPaginationParams;
};
type ListRequestResult<Row, Summary = unknown> = {
  data: readonly Row[];
  success?: boolean;
  total?: number;                 // offset pagination
  nextCursor?: string;            // cursor pagination
  previousCursor?: string;
  emptyKind?: 'not-configured';   // 空结果因缺少上游配置/数据时由 host 明确标记
  summary?: Summary;              // 服务端汇总，不伪装成当前页合计
};
type ListRequest<Row, FilterValues extends object, Summary = unknown> = (
  params: ListRequestParams<FilterValues>,
  context: {
    signal: AbortSignal;
    reason: 'initial' | 'keyword' | 'filter' | 'scope' | 'view' | 'sort' | 'pagination' | 'refresh';
  },
) => Promise<ListRequestResult<Row, Summary>>;

type QueryStateController<FilterValues extends object> = {
  value: ListRequestParams<FilterValues>;
  onChange: (next: ListRequestParams<FilterValues>) => void;
};
type ListDataMode<Row, FilterValues extends object, Summary = unknown> =
  | {
      request: ListRequest<Row, FilterValues, Summary>;
      fixedContext?: Readonly<Record<string, unknown>>; // request mode 的宿主上下文；不可由 schema/用户表单改写
      dataSource?: never;
      queryController?: never;
    }
  | {
      request?: never;
      dataSource: readonly Row[];
      loading?: boolean;
      error?: unknown;
      onRetry?: () => void;
      total?: number;
      summary?: Summary;
      queryController?: QueryStateController<FilterValues>; // 配置 query/sort/pagination 时必须提供；纯静态无查询列表可省略
    };
type ListInitialQuery<FilterValues extends object> = {
  values?: Partial<FilterValues>;
  keyword?: string;
  scopes?: Readonly<Record<string, unknown>>;
  sort?: readonly ListSort[];
};
type ListColumnSnapshot = {
  fieldKey: string;
  title: string;
  dataIndex?: string | readonly (string | number)[];
  visible: boolean;
  order: number;
  width?: number;
  fixed?: 'start' | 'end';
  exportable: boolean;
};
type ListActionContext<Row, FilterValues extends object> = {
  applied: ListRequestParams<FilterValues>['applied']; // 不含 pagination；筛选、范围与排序的已应用快照
  pagination: ListPaginationParams;
  selection?: SelectionState<Row>;
  columns: readonly ListColumnSnapshot[]; // 当前生效列状态；导出使用同一快照
};
type ExportActionContext<Row, FilterValues extends object> =
  | { scope: 'current-query'; applied: ListRequestParams<FilterValues>['applied']; columns: readonly ListColumnSnapshot[] } // 不含 pagination
  | { scope: 'selected-rows'; applied: ListRequestParams<FilterValues>['applied']; columns: readonly ListColumnSnapshot[]; selection: SelectionState<Row> }; // keys 可跨页
type SelectionState<Row> = {
  selectedRowKeys: readonly React.Key[];
  selectedRows?: readonly Row[];
  // all-selected 覆盖所有 keys；current-page-only 只含当前已加载页；keys-only 时消费者按 keys 解析并忽略 rows
  selectedRowsCoverage: 'all-selected' | 'current-page-only' | 'keys-only';
};
type SelectionController<Row> = {
  selectedRowKeys: readonly React.Key[];
  selectedRows?: readonly Row[];
  selectedRowsCoverage?: SelectionState<Row>['selectedRowsCoverage']; // 未提供时视为 keys-only；跨页 rows 范围必须如实声明
  getRowState?: (row: Row) => { selectable: boolean; reason?: string }; // 宿主预计算，不在 schema 内编码权限/状态机
  onChange: (next: SelectionState<Row>, reason: 'row' | 'page' | 'all-visible' | 'clear') => void;
  onInvalidated?: (keys: readonly React.Key[], reason: 'scope-changed') => void; // 组件仅能识别自身触发的范围变化；其他失效由宿主按权威数据处理
};
type ListActionItemResult = {
  rowKey: React.Key;
  outcome: 'succeeded' | 'failed' | 'skipped';
  message?: string;
  retryable?: boolean;
};
type ListActionResult =
  | { status: 'completed'; message?: string }
  | { status: 'partial'; message?: string; items: readonly ListActionItemResult[] }
  | { status: 'processing'; message?: string; taskId: string }
  | { status: 'rejected'; message?: string };
type BatchActionContext<Row, FilterValues extends object> = ListActionContext<Row, FilterValues> & {
  selection: SelectionState<Row>;
  attempt: 'initial' | 'retry-failures';
  preparation?: BatchActionPreparation;
};
type BatchActionPrepareContext<Row, FilterValues extends object> = Omit<BatchActionContext<Row, FilterValues>, 'preparation'>;
type BatchActionPreparation = {
  title: string;
  description?: string;
  affectedCount: number;
  items?: readonly {
    rowKey: React.Key;
    label: string;
    status: 'ready' | 'blocked' | 'skipped';
    reason?: string;
    details?: readonly { label: string; value: string }[];
  }[];
  opaqueToken?: unknown; // 仅原样返回宿主；组件不解释业务预检令牌
};
type ListSchemaDiagnostic = {
  severity: 'error' | 'warning';
  code: string;
  path: string;
  message: string;
};
type ListOptionSource<FilterValues extends object> = (context: {
  fieldKey: string;
  search?: string;
  cursor?: string;
  values: Readonly<FilterValues>; // 当前筛选草稿，供依赖字段决定候选范围
  fixedContext?: Readonly<Record<string, unknown>>; // 宿主路由/父对象上下文；变化会使候选请求失效
  signal: AbortSignal;
}) => Promise<{ items: readonly ListOption[]; nextCursor?: string }>;
type ListPreferenceState = {
  columns?: readonly { fieldKey: string; visible?: boolean; order?: number; width?: number; fixed?: 'start' | 'end' }[];
  pageSize?: number;
  density?: 'compact' | 'middle' | 'comfortable';
};
type ListPreferenceController = {
  value: ListPreferenceState;
  onChange: (next: Partial<ListPreferenceState>) => void | Promise<void>;
  onReset?: () => void | Promise<void>;
};
type ProTableSunProps<Row, FilterValues extends object, Summary = unknown> = {
  schema: ListSchema<Row, FilterValues, Summary>;
  ref?: React.Ref<ListWorkbenchHandle<FilterValues>>;
  initialQuery?: ListInitialQuery<FilterValues>; // 只用于首次初始化；default view 后叠加 host 指定项，之后显式应用视图覆盖白名单内项目
  optionSources?: Readonly<Record<string, ListOptionSource<FilterValues>>>;
  renderers?: ListRendererRegistry<Row, FilterValues, Summary>;
  viewController?: SavedViewController<FilterValues>;
  selectionController?: SelectionController<Row>;
  preferences?: ListPreferenceController;
  actionAvailability?: Readonly<Record<string, ListActionAvailability>>; // Toolbar/export/空态/状态/row-click 按 actionKey fail-closed；rowActions 由 getActions 筛选
  onAction?: (actionKey: string, context: ListActionContext<Row, FilterValues>) => void | ListActionResult | Promise<void | ListActionResult>; // 空态与配置了 actionKey 的状态触发
  onRowAction?: (actionKey: string, row: Row, context: ListActionContext<Row, FilterValues>) => void | ListActionResult | Promise<void | ListActionResult>;
  onToolbarAction?: (actionKey: string, context: ListActionContext<Row, FilterValues>) => void | ListActionResult | Promise<void | ListActionResult>;
  onBatchAction?: (actionKey: string, context: BatchActionContext<Row, FilterValues>) => void | ListActionResult | Promise<void | ListActionResult>;
  onPrepareBatchAction?: (actionKey: string, context: BatchActionPrepareContext<Row, FilterValues>) => Promise<BatchActionPreparation>;
  onExport?: (context: ExportActionContext<Row, FilterValues>) => void | ListActionResult | Promise<void | ListActionResult>;
  onQueryChange?: (query: ListRequestParams<FilterValues>, source: 'initial' | 'filter' | 'keyword' | 'scope' | 'view' | 'sort' | 'pagination' | 'reset' | 'refresh') => void;
  onRequestError?: (error: unknown, query: ListRequestParams<FilterValues>) => void;
  onSchemaDiagnostic?: (issues: readonly ListSchemaDiagnostic[]) => void; // 开发态/动态 schema 配置诊断
} & ListDataMode<Row, FilterValues, Summary>;

type TableSchema<Row, Summary = unknown> = {
  density?: 'compact' | 'middle' | 'comfortable';
  rowIndex?: boolean;
  resizableColumns?: boolean;
  columnSettings?: boolean;
  columnState?: {
    orderable?: boolean;          // 默认允许拖拽排序；false 禁止调整列顺序
    lockedKeys?: readonly string[]; // 禁止隐藏/移位/解除固定的列 key
  };
  columnGroups?: readonly { key: string; title: string; fieldKeys: readonly string[] }[];
  defaultSort?: readonly ListSort[];
  sortMode?: 'single' | 'multiple'; // 默认 multiple；single 保留最高 priority 的一项
  childrenColumnName?: string;
  defaultExpandAllRows?: boolean; // 首次渲染时展开全部树形子行；默认子字段为 children
  stickyHeader?: boolean;
  virtual?: boolean;
  bordered?: boolean;
  showHeader?: boolean;
  tableLayout?: 'auto' | 'fixed';
  scroll?: { x?: number | string; y?: number | string };
  rowTone?: (row: Row, index: number) => 'default' | 'muted' | 'warning' | 'danger';
  rowClickActionKey?: string; // 要求 onRowAction 和 availability.visible=true；Enter/Space 触发
  expandable?: {
    childrenField?: keyof Row;
    rowExpandable?: (row: Row) => boolean;
    rendererKey?: string; // 特殊详情内容由宿主注册；展开区布局由工作台固定
  };
  summary?: SummarySchema<Row, Summary>;
};

type ListStateSchema = {
  loading?: { label?: string; delayMs?: number };
  requestError?: { title?: string; retryLabel?: string; retryActionKey?: string };
  staleResult?: { label: string; refreshActionKey?: string };
  empty?: Partial<Record<EmptyStateSchema['kind'], EmptyStateSchema>>;
};

type SummaryField<Values> = {
  key: string;
  label: string;
  valueKey: keyof Values;
  format?: 'number' | 'currency' | 'quantity' | 'text';
  formatOptions?: Pick<CellDisplayFormat<Values>, 'precision' | 'unit' | 'currencyCode' | 'emptyText'>; // 金额/数量汇总声明币种/单位来源与精度
};
type SummarySchema<Row, Summary> = {
  currentPage?: {
    label?: string; // 缺省“当前页合计”，不得伪装成筛选结果总计
    fields: readonly (SummaryField<Row> & { aggregate: 'sum' | 'count' | 'min' | 'max' })[];
  };
  result?: {
    label?: string;
    fields: readonly SummaryField<Summary>[]; // 仅显示 request 返回的服务端汇总
  };
  rendererKey?: string; // 特殊业务 footer 仅填充固定汇总区；不得替换或重排 Table
};

type PaginationSchema = {
  mode?: 'none' | 'offset' | 'cursor'; // 默认 offset；none 返回完整数据且不渲染分页控件
  defaultPageSize?: number;
  pageSizeOptions?: readonly number[];
  position?: 'top' | 'bottom' | 'both';
  showSizeChanger?: boolean;    // false 同时隐藏 offset 与 cursor 页大小控件
  showQuickJumper?: boolean;
  showTotal?: boolean;
  hideOnSinglePage?: boolean;
  totalLabel?: string;
};

type ListActionAvailability = {
  visible: boolean;               // 由宿主预计算；actionAvailability 未提供该 key 时默认隐藏
  disabled?: boolean;             // 宿主预计算的可执行状态
  disabledReason?: string;
};

type SelectionSchema = {
  type?: 'checkbox' | 'radio';
  preserveAcrossPages?: boolean;
  retention?: 'preserve-valid' | 'clear-with-notice'; // 默认 preserve-valid
  columnWidth?: number;
  batchActions?: readonly BatchActionSchema[];
};
type BatchActionSchema = {
  key: string;
  actionKey: string;
  label: string;
  iconKey?: string;
  danger?: boolean;
  preparation?: 'none' | 'required'; // required 时必须提供 onPrepareBatchAction
  retryFailures?: boolean; // 仅对 result.items 中 retryable=true 的失败项开放重试
};
type ExportSchema = {
  actionKey: string;
  label?: string;
  iconKey?: string;
  scope: 'current-query' | 'selected-rows'; // current-query 不含分页；selected-rows 只传明确选择 keys
  columns?: 'visible' | 'all-exportable';
};

type ToolbarActionSchema = {
  key: string;
  actionKey: string;
  label: string;
  iconKey?: string;
  labelMode?: 'visible' | 'icon-only'; // 次要、低风险且语义清楚的动作可只显示图标；名称作为 Tooltip 和 aria-label
  danger?: boolean;
};
type ToolbarSchema = {
  controls?: readonly ('refresh' | 'density' | 'columnSettings' | 'fullscreen')[];
  primary?: ToolbarActionSchema;
  secondary?: readonly ToolbarActionSchema[];
  overflow?: readonly ToolbarActionSchema[];
  export?: ExportSchema; // 固定放入列表工具栏；文件格式和导出服务由宿主决定
};

type SavedViewsSchema = {
  enabled: boolean;
  mode?: 'personal-only' | 'system-and-personal';
  // 默认快照不含 keyword；columns 包含顺序、显隐、宽度和非锁定列固定位置，不包含 schema 锁定约束
  snapshot: readonly ('scope' | 'filters' | 'keyword' | 'sort' | 'columns' | 'density' | 'pageSize')[];
};

type SavedViewSnapshot<FilterValues> = {
  schemaVersion: string | number;
  dynamicFieldVersions?: Readonly<Record<string, string | number>>;
  scopes?: Readonly<Record<string, unknown>>; // 仅保存声明 persistence='view' 的可切换业务范围，不保存 fixedContext
  filters?: Readonly<FilterValues>;
  keyword?: string;               // 只有 schema 明确允许保存关键词时出现
  sort?: readonly ListSort[];
  columns?: readonly { fieldKey: string; visible?: boolean; order?: number; width?: number; fixed?: 'start' | 'end' | false }[];
  density?: 'compact' | 'middle' | 'comfortable';
  pageSize?: number;
};

type SavedViewRecord<FilterValues> = {
  id: string;
  name: string;
  scope: 'system' | 'personal';
  isDefault?: boolean;
  version: number;
  snapshot: SavedViewSnapshot<FilterValues>;
};
type SavedViewMutationResult<FilterValues> =
  | { status: 'success'; record?: SavedViewRecord<FilterValues> }
  | { status: 'conflict'; currentVersion?: number; message?: string }
  | { status: 'rejected'; message?: string };

type SavedViewController<FilterValues> = {
  items: readonly SavedViewRecord<FilterValues>[];
  activeId?: string;
  loading?: boolean;
  error?: unknown;
  onApply: (id: string) => void | Promise<void>;
  onSave: (input: { id?: string; expectedVersion?: number; name: string; snapshot: SavedViewSnapshot<FilterValues> }) => SavedViewMutationResult<FilterValues> | Promise<SavedViewMutationResult<FilterValues>>;
  onRename?: (input: { id: string; expectedVersion: number; name: string }) => SavedViewMutationResult<FilterValues> | Promise<SavedViewMutationResult<FilterValues>>;
  onDelete?: (input: { id: string; expectedVersion: number }) => SavedViewMutationResult<FilterValues> | Promise<SavedViewMutationResult<FilterValues>>;
  onSetDefault?: (input: { id: string; expectedVersion: number }) => SavedViewMutationResult<FilterValues> | Promise<SavedViewMutationResult<FilterValues>>;
  onReorder?: (ids: readonly string[]) => void | Promise<void>;
  onRetry?: () => void;
};

type EmptyStateSchema = {
  kind: 'no-data' | 'no-match' | 'not-configured' | 'filtered-or-empty' | 'custom';
  title?: string;
  description?: string;
  actionLabel?: string;
  actionKey?: string;             // 动作处理器由宿主注入
  rendererKey?: string;           // 仅 kind=custom 使用；不能替换状态容器布局
};

type ListRendererRegistry<Row, FilterValues extends object, Summary = unknown> = {
  icons?: Readonly<Record<string, React.ReactNode>>;
  cells?: Readonly<Record<string, (context: { value: unknown; row: Row; index: number }) => React.ReactNode>>;
  filters?: Readonly<Record<string, (context: {
    fieldKey: FieldKey<FilterValues> | DynamicFieldKey;
    value: unknown;
    onChange: (value: unknown) => void;
    disabled?: boolean;
    id: string;
    errorId?: string;
  }) => React.ReactNode>>;
  expandedRows?: Readonly<Record<string, (row: Row, index: number) => React.ReactNode>>;
  summaries?: Readonly<Record<string, (context: { rows: readonly Row[]; result?: Summary }) => React.ReactNode>>;
  emptyStates?: Readonly<Record<string, (state: EmptyStateSchema) => React.ReactNode>>;
};
```

### 7.1 字段定义原则

- `key` 是持久字段身份；`dataIndex` 是行数据路径；规范化筛选值是保存视图/查询快照；后端 DTO 由 request adapter 生成。四者不可互相推导。首期内置筛选值使用 `string/number/boolean`、原始值只读数组、日期范围 tuple 或空值 `undefined`；日期时间用含时区信息的 ISO 8601 字符串。控件清空统一规范化为 `undefined`，包括把空多选数组 `[]` 归一化为空值。表格列需要 `dataIndex` 或 `getValue` 提供行值；筛选字段可以没有表格数据路径；同一字段不可同时配置 `dataIndex` 与 `getValue`。
- `title`/`label` 由字段的业务名称提供；只有配置 `table` 的字段才进入列目录，`table.visible` 控制其默认显隐；`query.fields` 是筛选字段的唯一纳入与顺序来源。字段上的 `filter` 只描述已纳入字段的控件和呈现，不再加一份 `filter.enabled` 开关；`query.fields` 中每个 key 都必须对应带 `filter` 配置的字段。`filter.groupKey` 必须引用 `query.groups` 中的定义，未引用字段/分组在 schema 校验时报告错误。
- `display` 与 `filter.control` 分别决定单元格呈现和筛选控件；同一字段可使用不同的呈现/输入方式。业务字典通过宿主给出的 `options` 注入；远程字段使用 `optionSourceKey` 关联 Workbench props 上的 `optionSources`。组件统一持有候选加载状态，不让字段各自重复传入 `loading/onSearch/retry`。
- 未配置 `display` 时按安全文本呈现；未配置 `filter.control` 时默认为 `text`，不能从单元格 `display` 推断查询控件类型。非文本条件应显式声明 `control`。
- `boolean` 查询控件保留“未筛选 / 是 / 否”三态；清空是 `undefined`，显式值为 `true/false`。不能默认用不可清空的 Switch 替代，否则会丢失“未筛选”语义。
- `controlProps` / `formItem` 只暴露筛选控件的稳定属性白名单和 AntD Form.Item 的有限呈现项；校验规则使用 AntD Form Rule。静态 `options` 与远程 `optionSourceKey` 互斥，避免候选数据有两个来源。禁止任意对象透传、内部 class、私有 DOM 属性或依赖内部结构的 CSS 选择器。
- `custom` 必须在 schema 指定 `rendererKey`，并由 `renderers` 注册表提供内容 renderer；renderer 不能替换字段布局，且要保留值、无障碍名称、错误呈现和窄屏行为。不作为逃避 schema 设计的默认路径。
- 控件值与规范化筛选值之间用 `valueCodec`；request adapter 统一把筛选快照转为后端参数，不在字段上重复定义接口转换。
- 静态候选 `options` 与 `optionSourceKey` 二选一；时间区间等一个 UI 字段映射多个 API 参数由 request adapter 负责；保存视图继续存一个稳定日期范围字段，不保存展开后的接口 DTO。

### 7.2 完整 Schema 的配置面与运行时 API

标准列表中，下面各视觉域都必须在同一个 `ListSchema` 声明；页面代码不传 `children` 拼任一标准区域，也不另写一套查询、操作栏或表格。

| Schema 区域 | 负责配置的主要 API | 渲染后的固定职责 |
|---|---|---|
| 工作台与范围 | `layout`、`height`、`scopes.primaryTabs/statusFilters/facet`、各范围项的 `persistence` | 页面/嵌入边界、内容/填充高度、范围控件、Facet 位置和响应式行为 |
| 查询表单 | `query.mode/fields/keyword/resetScope`，字段上的 `filter` | 关键词、自动提交的快捷条件、高级 Drawer 的草稿与应用、分组、重置、依赖和错误呈现 |
| 字段目录 | `fields[].key/dataIndex/title/display/displayFormat/filter.control` | 一份字段定义驱动列和筛选；单元格展示与查询控件各有明确类型、格式、选项和必要 renderer key |
| 表格 | `table` 与 `fields[].table` | 表头、行、宽度/固定/排序、密度、滚动、树/展开、汇总和列设置 |
| 选择与操作 | `selection`、`rowActions`、`toolbar`、`onPrepareBatchAction/onBatchAction` | 选择提示、批量预检摘要/逐项结果、三点行操作菜单、列表级主次操作、刷新和列设置按钮；业务预检/执行由宿主注入 |
| 导入与导出 | `toolbar.export`、普通 `toolbar` action | 导出取得当前已应用 query 和有效列快照；导入只作为宿主动作入口，不在通用 schema 重做文件解析流程 |
| 分页与状态 | `pagination`、`states`、`table.summary` | 页码、页大小、总数、加载/错误/过期、空态、当前页汇总及服务端结果汇总 |
| 个性化 | `views`、`table.columnState`、`preferences`、`viewController` | 视图入口、版本化快照、列/密度/页大小唯一有效值与冲突/失败反馈 |

目标模式只有一个公开列表工作台入口：`<ProTableSun schema={...} request={...} />` 或受控数据模式。`FilterForm`、结果表、范围栏、视图栏、列设置和操作区是工作台内部区域，不要求业务分别拼装或重复传 props。`schema` 必填；request 模式可注入不可变 `fixedContext`，本地/外部受控模式传 `dataSource` 与必要的 `queryController`；二种数据模式互斥。宿主接缝为 `initialQuery`、`optionSources`、`viewController`、`preferences`、`selectionController`、`actionAvailability`、`renderers`、`onAction/onRowAction/onToolbarAction/onPrepareBatchAction/onBatchAction/onExport/onQueryChange/onRequestError/onSchemaDiagnostic`。候选组件的搜索、分页、loading/error/retry 状态由工作台统一管理。标准页面不能通过 JSX 或任意 AntD props 接管固定视觉区域。

“完整 schema”不等于零函数或纯 JSON：schema 是带 TypeScript 类型的应用配置，request、远程选项、行动作解析及少数 renderer 可以是函数。标准字段名、按钮文案、范围项、状态说明和布局属性使用普通类型化值，不接受 JSX label/toolbar。图标注册表和 `renderers` 中被 schema 以 key 点名的极少数内容扩展可以返回 ReactNode，但只能填充受控内容位。边界是：**函数负责取数、提供局部内容或触发业务行为；展示顺序、组件类型、区域位置、状态样式和响应式规则由 Sunxu schema/renderer 固定拥有。**

### 7.3 ProForm 设计与独立 FormSchema 边界

ListSchema 只承载列表查询表单；新增/编辑记录使用独立 `FormSchema`，公开 API 及当前状态见 [`FormSchema 设计`](./form-schema-design.md)。ProForm 能力盘点用于校准字段结构与职责，不是 Sunxu 必须逐项复制的 API 清单。首版采用适合重复单记录字段的分组、校验、依赖和布局配置；复杂容器、异步业务字段、明细行和流程继续由 ProForm 或领域表单承载，DTO 转换由宿主 `onFinish` 负责：

| ProForm Schema 面 | Sunxu `FormSchema` 归属 |
|---|---|
| 字段注册和值类型 | 首版 `FormFieldSchema`：`text/textarea/number/select/multiSelect/radio/switch/date/dateTime/dateRange/custom`；Pro 的 `password/rate/slider/upload` 不在当前 API |
| 字段关系与结构 | `sections[].fields[]` 顺序、`dependencies`、条件显示/禁用和显式依赖清值；不提供 `formList/formSet/divider` |
| 表单排版 | 固定纵向标签；`layout.columns: 1/2/3` 为宽屏最大列数，窄屏固定单列；字段可 `span:'full'`。不提供 Pro `formWidth/colSize` 或任意 row/col 属性 |
| 表单容器 | Modal、Drawer、Page、Steps 和嵌入边界由宿主选择；FormSchema 不负责容器、标题、宽度或流程 |
| 提交与校验 | 沿用 AntD `FormRule` 并调用宿主 `onFinish/onFinishFailed`；提交按钮、提交中状态和业务反馈由宿主控制 |
| 值与 URL | FormSchema 保留类型化表单值；DTO/date/空值转换由宿主 `onFinish` 完成，URL 序列化由宿主白名单负责；不提供共享 FormSchema codec |

Pro `readonly`、`hidden`、`formWidth`、`colSize` 不作为兼容字段：条件隐藏由 `visibleWhen` 表达；`readonly` 需要跨控件一致的只读呈现，首版不把 `disabled` 冒充为只读；只读详情由宿主/领域组件呈现。字段尺寸由 `layout.columns` 与 `span:'full'` 覆盖当前稳定需求。

直接使用 ProForm 根出口满足它的高阶表单能力；当多个标准记录表单确有字段/分组/栅格复用收益时使用 `SchemaForm`。组件不复制 ProForm、ModalForm、DrawerForm 或 SchemaForm 上游实现，也不在 Sunxu API 中兼容/转换 Pro schema。未进入首版的字段类型和流程只有在真实跨页面复用证据出现后才扩展。

### 7.4 MES 基线收敛后的字段值、函数与公开 API

本节记录已冻结的 API 意图，并与首版实现对照。当前公开类型定义位于 `src/components/listSchema.types.ts`，运行时实现位于 `src/components/listSchema/`；源码是具体字段、联合类型和回调签名的权威依据。这里借鉴 Pro 的字段目录、静态/动态选项、依赖、转换、字段排序、请求生命周期和列状态设计，不复刻 `ProColumns` / `valueType` 对象结构，也不提供 Pro schema 兼容导入。ProComponents 源码可用于理解实现机制与边界，不直接复制其组件实现。

#### Schema 的字段与值类型

| API 区域 | 配置和值 | 函数/运行时输入 | MES 基线证据与决策 |
|---|---|---|---|
| 列表身份 | `id`、`schemaVersion`、`layout`、`height`、`rowKey` | `rowKey(row)` 允许复合业务键 | 固定视图、列偏好和选择状态身份；`height:'fill'` 仅用于独立视口列表；版本改变时检查旧快照 |
| 字段身份/取值 | `key`、`title`、`dataIndex` 或 `getValue(row, context)` | `getValue` 读取派生列；`getSortValue(row)` 处理显示值与排序值不同 | 38 个 `sortValue` 回调和无直接 `dataIndex` 的计算列证明必须允许访问器；不得为此强造虚假字段路径 |
| 列显示 | 首期 `text/number/date/dateTime/quantity/currency/status/tag/custom`；列宽/最小/最大宽度、固定、对齐、换行/省略、复制、显隐、可导出；响应式断点由工作台容器和查询列布局控制，当前没有独立列级 breakpoint API | `renderers.cells[rendererKey]` 接收 `{ value, row, index }` 且只返回单元格内容；列组只声明成员，组位置由当前有效顺序首个可见成员决定，组内按有效顺序排列；宽度拖拽依赖有效宽度，建议至少一列自适应，运行时不强制；`fixed: false` 显式清除非锁定列的 schema 固定 | 1,419 个 render 与 151 个日期格式器使用；未证实的低频图片、进度、代码、JSON 等先不进入公开类型 |
| 筛选控件 | 首期 `text/number/select/multiSelect/treeSelect/date/dateRange/dateTime/boolean/custom`；关键词单独为 `query.keyword` | `valueCodec.toControlValue/fromControlValue`；`visibleWhen/disabledWhen(values)`；`dependencies` 与 `clearOnDependencyChange` | 覆盖文本、数字、日期、布尔、枚举单/多选和层级选择；基线 4 处 `mode:'multiple'` 收敛为 `multiSelect`；布尔筛选保持 true/false/空值三态；候选控件另列为后续评审 |
| 标准筛选值 | 文本/关键词为 `string`；数字为 `number`；布尔为 `boolean`；多选为只读原始值数组；日期为 `YYYY-MM-DD`；日期时间为含明确偏移的 ISO 8601 字符串；日期区间为两个日期边界的只读 tuple；空值统一为 `undefined` | request adapter 才转换为 MES DTO；日期区间可由一个 UI 值映射到起止两个 API 参数 | 保存视图与查询状态使用标准化值，不保存 dayjs 对象、AntD 事件或展开后的 API DTO |
| 静态选项/字典 | `{ label, value, disabled?, count?, tone? }[]`；tone 仅用中性/信息/成功/警告/危险/处理中等语义值 | 静态 `options` / `valueMap` 由宿主传入；枚举字段由 `display:'status'|'tag'` 渲染 label/tone | 159 个 `valueEnum` 引用；常量名称和字典内容属于 MES 宿主，组件不携带业务状态字典 |
| 远程候选 | 字段声明 `optionSourceKey`、依赖字段、是否支持搜索/分页 | `optionSources[key]({ fieldKey, search, cursor, values, fixedContext, signal }) => Promise<{items,nextCursor?}>`；候选并发去重应区分固定父对象/路由上下文 | 66 个远程 `request` 回调；组件负责 debounce、loading/empty/error/retry 和迟到响应保护，宿主负责请求、映射和权限；仅 select/multiSelect/treeSelect/boolean 可声明远程候选 |
| 自定义字段集 | `dynamicFieldSets[{key,schemaVersion,fields}]`；字段 key 固定为 `dynamic:<setKey>:<fieldKey>`，set/field key 不含冒号；筛选值按集合归属写入 `customFilters[setKey][fieldKey]` | 宿主加载字段 schema 并组装本次 schema；组件不请求字段定义服务 | 物料和单据行自定义字段按服务端 schema、版本、`customValues/customComputedValues/customComputedErrors` 展示；视图快照保存动态字段版本 |
| 分组和布局 | `query.groups`、有序 `query.fields`、`surface`、筛选列数/断点、字段搜索 | 不在每个字段重复定义分组标签/顺序；不开放 `children/rowRender` 改写整体布局 | 1–3、4–8、9–20、21–50 字段的布局策略沿用 5.3；查询字段与表格列可分别显示 |

`valueType` 到 Sunxu schema 的语义映射：Pro `select` → `filter.control: select/multiSelect`，状态列 → `display: status` + `valueMap`；`dateRange` → `dateRange` 控件；`dateTime/date` → 相应显示类型；`digit` → `number`；`money` → `currency`；`treeSelect` → `treeSelect`；布尔 `switch` → `boolean`；`option` → `rowActions`；`indexBorder` → `table.rowIndex`。Pro 的 `hideInTable` 映射为省略 `table` 或设置 `table.visible:false`，`hideInSearch` 映射为该字段不出现在 `query.fields`。列表筛选的 `valueCodec` 只转换控件值与标准化查询值；API/DTO 转换由唯一 request adapter 完成。FormSchema 不共享此 codec，记录表单转换由宿主 `onFinish` 负责。

#### 表格、查询与操作 API

下表的“完整配置项”描述目标能力集合；首版是否已接通以具体类型和运行时为准。某配置有类型并不自动表示其交叉组合已经通过验证，未完成真实示例/视觉检查的组合保持 **UNVERIFIED**。

| API | 完整配置项 | 规则 |
|---|---|---|
| `table` | 密度、边框、表头、固定表头、横/纵滚动、`auto/fixed` 布局、虚拟化开关、列宽拖拽/列设置、简单列分组、默认排序、树形行及默认展开、详情展开行、行状态、汇总；默认列顺序来自 `fields` 声明顺序，每列的显隐/宽度/固定来自 `fields[].table`，`table.columnState` 只声明用户可否调序和锁定列 | 运行时列组按有效顺序定位和排列成员；树行以 `childrenColumnName` 指定子字段（默认 `children`），`defaultExpandAllRows` 控制初始展开，详情内容单独由 `expandable` 配置；列偏好覆盖非锁定字段并支持 `fixed:false`；拖拽用视图/宿主/schema 有效宽度；密度入口只在结果工具栏，Drawer 提供列显隐/顺序/宽度/固定位置。虚拟化/树/展开/固定列交叉组合仍为 **UNVERIFIED**；不把 `TableProps` 任意透传 |
| `pagination` | `none` / offset / cursor、默认页大小/选项、位置、页数跳转、总数、单页隐藏 | `mode:'none'` 一次请求返回完整数据且隐藏分页控件；offset 请求返回 `total`；cursor 请求返回 `nextCursor` / `previousCursor`。游标页码/历史仅在请求成功后移动，失败重试重放原请求；`showSizeChanger:false` 在两种分页控件都生效。MES 首期以已有 offset 分页为默认；页大小优先由显式视图快照、宿主 `preferences.pageSize` 或组件的 `schema.id` 本地回退管理 |
| `query` | keyword、inline/advanced/hybrid、字段清单、字段分组和顺序、提交/变更模式、初值、重置目标/范围、依赖、表单规则、字段数自适应 | 草稿和已应用值分开；表单筛选、排序、scope 和分页只形成一份规范化 `ListRequestParams`；列头筛选不属首期 |
| `request` | `(params, {signal, reason}) => Promise<{data,total?,nextCursor?,previousCursor?,emptyKind?,summary?}>` | 结果必须包含 `data` 数组；offset 分页必须返回非负整数 `total`，不允许用本页长度推断总数；cursor 使用 `nextCursor` / `previousCursor`。仅空结果可通过 `emptyKind:'not-configured'` 明确标记缺少上游配置/数据，文案与动作由 `states.empty['not-configured']` 提供。服务端请求由 Workbench 管唯一生命周期；取消/忽略旧响应，错误通过 `states` 和可用 retry 入口处理；宿主把 MES `createListRequest` 与 Service 映射接到此处 |
| `selection` | 单选/多选、当前页选择、跨页 key 保留、禁选行、失效选择策略、选择列宽、批量动作、宿主已知选择行覆盖范围 | `selectionController` 提供 keys、已知 rows/覆盖范围和逐行可选状态；P0 支持显式 row keys 跨页保留。“选择全部符合查询结果”没有基线后端 token 证据，先不公开 |
| `batchActions` | action key、危险语义、是否需要预检、逐项预览、结果状态、失败项保留/重试 | 组件呈现选择工具栏/标准摘要/逐项结果；`onPrepareBatchAction` 和 `onBatchAction` 由宿主注入，幂等键和业务状态校验不由组件生成 |
| `rowActions` | 每项 key/actionKey/文案/iconKey/危险语义/禁用状态/菜单分组 | 宿主纯函数 `getActions(row)` 只返回当前行应显示的动作；用 `disabled/disabledReason` 表示可见但暂不可执行。所有可见动作进入三点菜单；权限码、状态机和确认流程留宿主 |
| `toolbar` | 最多一个主操作、次操作、溢出项、刷新/密度/列设置/全屏能力 | 静态动作外观写入 schema；实时状态从宿主 `actionAvailability[actionKey]` 注入。handler 收到 applied query、分页、选择与列状态；所有操作紧邻结果区 |
| `export` | 导出 action key、范围 `current-query/selected-rows`、列范围 `visible/all-exportable` | `onExport` 收到不含当前分页的 query snapshot 和稳定列 key；宿主选格式、取数、权限和文件下载。导入不建通用 `ImportSchema`，只由普通 toolbar action 打开宿主导入流程 |
| `views/preferences` | 系统/个人模式、snapshot 白名单、列宽/顺序/显隐、密度、页大小、视图版本与并发写入结果 | `viewController` 与 `preferences` 是宿主存储接缝；快照含 `schemaVersion`/动态字段版本；脏视图切换/冲突/失败不丢当前编辑状态 |
| `states/summary` | loading、request error/retry、stale result、no-data/no-match/not-configured/custom；当前页合计、服务端汇总、受控 summary renderer | 当前页 `count` 是 `valueKey` 非空数；sum/min/max 只解析有限数字并忽略缺失值，零有效。筛选结果摘要只能消费 request 的 `summary`，不可推算当前页以外的结果；复杂 footer 必须是具名内容 renderer 或领域组件 |
| `initialQuery/fixedContext` | 首次筛选值、关键词、范围和排序；路由/父对象的固定查询上下文 | `initialQuery` 只初始化一次；`fixedContext` 由宿主提供且不被表单/视图覆写，也不随“重置筛选”清除 |

标准列表必须由同一 schema 提供筛选字段、列、工具栏、操作和分页，不允许业务通过旧 `tableProps` 或一组互相独立的受控 props 再声明同一份状态。数据/操作由以下类型化函数接入：

```ts
type ListWorkbenchHandle<Values> = {
  refresh(): Promise<void>;
  submitQuery(values?: Partial<Values>): Promise<void>;
  resetQuery(scope?: 'allQuery' | 'formOnly'): Promise<void>;
  getAppliedQuery(): ListRequestParams<Values>;
  clearSelection(): void;
  focusFilter(fieldKey: string): void;
};
```

动作 handler 接收稳定的 `actionKey`、当前记录（行操作时）、已应用 query、页码、选择状态和有效列快照，返回 `void` 或 `ListActionResult`。批量项可先由宿主 `onPrepareBatchAction` 返回预检摘要及不透明 token；用户确认后再交 `onBatchAction` 执行。预检回调不应产生不可逆副作用；执行时宿主仍须重验状态/权限，token 失效时返回可恢复拒绝。逐项结果支持失败保留；启用 `retryFailures` 后，重试回调只收到可重试失败 keys，且 `attempt='retry-failures'`。导出走独立 `onExport`，拿到不含当前分页的 query snapshot 与列快照。`AbortSignal` 只用于可安全取消的列表和候选读取，不传给可能已经产生业务副作用的动作；幂等请求键、业务确认、状态校验、权限和服务调用仍由宿主负责。`onQueryChange` 和 `onRequestError` 是观察接缝，不作为第二份状态写入入口。

#### 组件选择结果

| 业务需要 | 组件/API 决定 | 是否新增独立组件 |
|---|---|---|
| 一般列表页面的布局、查询、视图、表格、分页、操作 | 统一 `ProTableSun + ListSchema`；内部用 AntD `Form/Table` | 是，复用范围与固定交互足以证明价值 |
| 筛选表单 schema | `ListSchema.query + fields[].filter`，由 Workbench 内部渲染 | 暂不单独增加一个可任意组合的 `FilterForm` 页面容器；需要独立复用后再公开 |
| 表格列 schema | `ListSchema.fields[].table` 和内部 AntD `Table` | 暂不再造 `SchemaTable` 包装；单独表格需要多个业务复用时再评审 |
| 状态、数量、金额、日期显示 | `display/valueMap/displayFormat` 和少量格式化函数 | 不按字段类型创建一套 React 组件；语义渲染被多处调用时复用 formatter |
| 实体远程选项 | `optionSourceKey + optionSources`；复杂识别信息用业务域 renderer | 不给每个实体都做一款通用 Select；确有多个消费方且交互一致时才做业务组件 |
| 行操作、保存视图、远程候选 | 复用已有 `RowActions`、SavedView 思路和候选 loader 合同 | 不复制第二套菜单/视图/请求组件 |
| 只读明细、大屏滚动、编辑子表、专用报表表格 | 继续用已有领域组件/AntD Table；编辑 schema 归 FormSchema | 不强迫这些表进入 ListWorkbench |

#### 明确留待后续的 API

MES 当前主列表证据不要求首期支持表头列筛选、任意表格编辑、批量行内编辑、自动轮询、窗口聚焦刷新、任意合并单元格、低代码表达式、JSON 页面配置或服务端全选。ProTable 有对应能力也不等于应加入本组件。列头筛选只有在多个页面证明其交互价值、且与 FilterForm 条件有明确映射后才进入公共 API。编辑字段/提交进入独立 `FormSchema`；cursor pagination、服务端全选、树/展开/虚拟化组合先做交互示例和后端接缝审查。其他未被基线证明且没有跨页面价值的属性暂不变成公开 API。

### 7.5 公开组件 API 清单与边界

| API 层 | 公开入口 | 包含内容 | 边界 |
|---|---|---|---|
| 列表组件 | `ProTableSun<Row, FilterValues, Summary>` | `ProTableSunProps`、`request` 或 `dataSource` 二选一、宿主状态/行为接缝 | 这是标准业务列表唯一复合入口；不再增加平行 `SchemaTable` 或产品专属 workbench |
| 列表配置 | `ListSchema` | `fields/query/scopes/table/pagination/selection/rowActions/toolbar/views/states` | TypeScript 配置对象，不要求 JSON；字段和区域只使用一份状态权威 |
| 查询字段 | `ListFieldSchema`、`FilterFormSchema` | 字段身份、列呈现、筛选控件、校验/依赖/选项、布局顺序 | `FilterForm` 是 Workbench 内部实现；不单独暴露可任意替换布局的表单容器 |
| 运行时适配器 | `ListRequest`、`ListOptionSource`、`SelectionController`、`ListPreferenceController`、`SavedViewController`、`actionAvailability`、`onSchemaDiagnostic` | 数据请求、动态候选、选择、列偏好、保存视图、权限/状态结果和 schema 诊断 | Service、DTO、持久化、权限、幂等和业务副作用归宿主；request/候选查询可取消，业务动作不由 Workbench 取消 |
| 内容扩展 | `ListRendererRegistry` | `cells/filters/expandedRows/summaries/emptyStates/icons` 的具名注册 | 只填充受控内容位；不能接管工具栏、表单、表格布局或整块区域 |
| 命令式句柄 | `ListWorkbenchHandle` | `refresh/submitQuery/resetQuery/getAppliedQuery/clearSelection/focusFilter` | 只覆盖外部确实需要的列表命令；不暴露 ProTable `actionRef` 或 AntD 内部 ref |
| 专用呈现 | 既有 `DetailTable`、`DocumentDetailLedgerTable`、`AutoScrollTable`、行项目编辑表 | 保持各自领域 API；按用量复用稳定字段/格式化类型 | 不套用 ListWorkbench 完整查询 API；编辑行项目另归独立 `FormSchema` 评审 |

工具栏、导出、空态、配置了 action key 的重试/过期刷新和行点击使用 `actionAvailability` 按稳定 `actionKey` fail-closed；缺少 key 或 `visible: true` 时隐藏且不能执行，disabled 保留可访问的宿主原因。状态 action 配置 key 后，权限未通过不得回退到内部刷新；没有 key 时才使用内部重试。行操作由宿主 `getActions(row)` 逐行过滤；`rowClickActionKey` 另要求 `onRowAction` 与明确的 `visible: true`，支持 Enter/Space，并忽略行内链接和控件。隐藏入口不能代替服务端授权。当前查询导出不包含 pagination，选中行导出携带完整声明的外部选择快照；列快照已按配置的导出范围和顺序解析。导入不单独定义通用配置对象：当前仅 3 个不同业务导入入口，统一提供工具栏动作即可，解析、模板、字段校验和预览留给宿主导入流程。

配置一致性检查由 `ProTableSun` 内部执行，不要求消费者单独调用校验函数；可通过 `onSchemaDiagnostic` 观察。首版已实现的检查项以运行时 `diagnostics` 逻辑为准，覆盖重复字段 key、筛选字段/分组/依赖引用、列分组、必要 handler（包括行点击、重试和刷新）、缺失 renderer/option source、受控数据缺 query controller、请求模式本地排序等。此诊断机制不是完整静态 schema validator；视图 snapshot、动态字段组合和生产剔除策略须在有实际验证证据后再记录为已支持，不应把设计愿望描述成当前运行时行为。

## 8. FilterForm Schema

筛选表单是列表查询的字段呈现层。`mode` 选择整个表单布局：`inline`、`advanced` 或 `hybrid`；`hybrid` 下由字段 `surface` 决定显示位置。同一字段可在快捷区和 Drawer 同时呈现，但只维护一份草稿/已应用值；同一个候选 loader、字段、搜索词、游标、依赖和完整筛选上下文的并发请求会合并，任一控件取消时仅在所有订阅方都取消后终止请求。远程 loader 应把收到的 `signal` 传给底层请求并在取消后尽快 settle。它借鉴 ProForm Schema 的字段类型、排序、依赖、校验、控件 props、表单项 props、转换和自定义渲染，但不把 ModalForm/StepsForm 业务流程塞入列表。

当前 `FilterFormSchema` 是 `ListSchema.query` 的筛选布局/行为配置；其 `fields` 按有序 key 引用 `ListSchema.fields`，字段类型、label、选项、依赖和规则仍只维护一次，泛型约束筛选 key。控件初值按字段路径依次合并 `query.initialValues`、启用视图快照和 `initialQuery.values`，`initialQuery.values` 优先。依赖变更递归清除下游值，除非字段配置 `clearOnDependencyChange: false`；查询值的空字符串、空数组及空嵌套对象在应用时归一化移除。它是列表查询表单子集，不是独立的 ProForm 替代品或完整 `FormSchema`。

交互契约：

1. `inline` 只承载少数高频条件；空间不足时统一折叠为“展开筛选”，不得裁切控件或在工具栏远处新建独立筛选区。
2. `advanced` 由工作台统一打开 Drawer；字段和查询状态来自 schema/controller，字段默认全部展开。Drawer 内容区独立滚动，底部操作固定；MES 复杂单据继续使用公共 Drawer 的 24px 左右内边距，不新增内部折叠。
3. `hybrid` 用快捷字段筛选常用条件，高级区承载其余条件；`surface: 'both'` 的重复字段共享 key 和生效状态。
4. 快捷筛选在最后一次变更 300ms 后自动提交，联动清值和宿主补丁一并校验并提交。需要组合编辑的条件放在高级筛选抽屉中。
5. 表单项必须有可见标签；placeholder 仅作示例，不替代 label。错误信息关联对应字段，提交失败反馈在表单附近可见。选项依赖上游字段时，清除或禁用无效下游值，异步候选加载/失败/重试均可见。
6. “清空草稿”“恢复初始值”“应用查询”是不同动作，不混成一个不确定的“重置”。默认重置范围为 all-query，需显式配置为 form-only 才保留关键词或范围条件。

## 9. 行操作 schema（含审计要求）

操作列配置是本方案的 P0 核心。为统一列表页操作方式，`RowActions` / `rowActions` schema 将每行所有可见操作收纳在最右侧 48px 三点菜单中，并支持稳定顺序、组别与禁用状态。旧 `placement`、`priority`、`maxInline` 和 `columnWidth` 调用仍可读取，但不再影响呈现；新页面不得依赖行内/更多混排。行操作的权限和状态判断仍由宿主提供。

### 9.1 操作项契约

```ts
type RowActionItem = {
  key: string;
  actionKey: string;              // 稳定事件名；宿主通过 onRowAction 处理副作用
  label: string;
  iconKey?: string;               // 由 Sunxu/host 图标注册表解析，不直接传 JSX
  tone?: 'default' | 'danger';
  placement?: 'inline' | 'overflow' | 'auto'; // deprecated；保留字段不改变三点菜单呈现
  priority?: number;              // deprecated；不再用于改变行内/菜单位置
  group?: string;
  disabled?: boolean;             // getActions 返回该项时已经确认可见；仅描述是否可执行
  disabledReason?: string;
};

type RowActionsSchema<Row> = {
  getActions: (row: Row) => readonly RowActionItem[];
  maxInline?: number;             // deprecated；所有动作均进入三点菜单
  overflowLabel?: string;         // 默认“更多操作”
  columnWidth?: number | 'auto';  // deprecated；操作列固定为 48px
  headerLabel?: string;
};
```

### 9.2 呈现决策

- 所有可见行操作均进入三点菜单，遵循宿主传入顺序和可选分组；旧 `placement`、`priority`、`maxInline` 不改变菜单位置。
- 操作列固定在最右侧 48px，列不可拖动、不可由个人列设置隐藏或移出最后位置。
- 高频主任务由列表工具栏或行选择后的批量操作承载；行级动作统一通过三点菜单进入。
- 危险操作使用 `danger` 标记，并由宿主按业务风险决定确认流程。共享组件只呈现危险和禁用状态，不生成权限判断、确认文案、API 或成功/失败消息。
- 行操作由宿主 `getActions(row)` 预先筛选；工具栏和批量动作由 `actionAvailability[actionKey].visible` 预先决定。缺少 availability key 时默认隐藏。不可在 schema 中写 `visibleIf`、角色名、权限码或状态机条件；隐去按钮不构成服务端授权。
- 刷新、分页、排序、筛选或视图切换后，不得静默清除仍有效的已选 row keys；无效/已删除/越权项需由宿主确认或由后端批量结果逐项揭示，并提供可理解的清理反馈。若某业务必须切换 scope 时清空选择，应显式选择 `clear-with-notice`。
- 当所有动作因宿主规则不可见时，不显示空操作列或空的“更多”按钮。
- 菜单需支持键盘打开、方向键导航、Escape 关闭；图标触发器有可访问名称；同一行多个次级动作保持稳定顺序。

### 9.3 固件列表映射示例

| 动作 | 建议位置 | 呈现层级 | 业务所有者 |
|---|---|---|---|
| 上传固件 | 结果区紧邻工具栏 | 页面唯一主 CTA | 宿主 |
| 编辑版本 | 三点菜单 | 常规操作 | 宿主按状态提供 |
| 按版本查看更新记录 | 三点菜单 | 常规操作 | 宿主 |
| 发布 | 三点菜单 | 危险语义与确认由宿主按状态提供 | 宿主按草稿状态提供 |
| 停用 | 三点菜单 | 危险操作；宿主确认 | 宿主按发布状态提供 |
| 重新启用 | 三点菜单 | 常规操作 | 宿主按停用状态提供 |
| 按设备查看更新记录 | 三点菜单或当前版本详情入口 | 辅助操作 | 宿主 |

不合并“上传”和“发布”；也不将发布成功、设备下载成功、设备安装成功合并为同一状态。该审计还指出当前 Air8000 固件结果上报链路与更新记录页面之间存在闭环证据缺口；列表 schema 只能保留查看入口，不能替代业务链路修复。

审计还记录了 `core_delta` 可从管理端上传、而当前设备 OTA 查询固定选取 `SCRIPT_FULL` 的消费范围差异。列表配置应完整保留包类型、基线版本等业务字段，不替业务擅自隐藏差分包能力；该差异应由固件 / 后端业务闭环另行确认。

对照：[MUI X 行操作 `showInMenu`](https://mui.com/x/react-data-grid/column-definition/) 支持逐项混排；[Carbon 数据表指南](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines)建议将低频或破坏性操作收纳到溢出菜单。Sunxu MES 列表采用统一三点菜单以保持页面间一致；动作仍全部保留，高频任务应由结果工具栏或批量操作承载。

## 10. Schema 页面示意

下面表示目标使用方式。具体属性名和泛型签名须在实施前冻结，不能当作已经发布的 API。

```tsx
type ReleaseFilterValues = {
  version?: string;
  packageType?: string;
  createdAtRange?: DateRangeValue;
};

const releaseListSchema: ListSchema<FirmwareRelease, ReleaseFilterValues> = {
  id: 'firmware-releases',
  schemaVersion: 1,
  layout: 'page',
  rowKey: 'id',
  fields: [
    {
      key: 'version',
      dataIndex: 'version',
      title: '版本号',
      display: 'text',
      table: { width: 140, fixed: 'start', sortable: 'remote' },
      filter: { surface: 'advanced', control: 'text' },
    },
    {
      key: 'packageType',
      dataIndex: 'packageType',
      title: '包类型',
      display: 'tag',
      table: { width: 130, valueMap: packageTypeOptions },
      filter: {
        surface: 'quick',
        frequency: 'high',
        control: 'select',
        options: packageTypeOptions,
      },
    },
    {
      key: 'createdAtRange',
      dataIndex: 'createdAt',
      title: '创建时间',
      display: 'dateTime',
      table: { width: 180, sortable: 'remote' },
      filter: {
        surface: 'advanced',
        frequency: 'medium',
        control: 'dateRange',
      },
    },
  ],
  query: {
    mode: 'hybrid',
    ariaLabel: '固件版本筛选',
    fields: ['packageType', 'version', 'createdAtRange'],
    keyword: {
      placeholder: '搜索版本号、更新说明',
      ariaLabel: '关键词搜索',
    },
    resetTo: 'initialValues',
    resetScope: 'allQuery',
    initialValues: {},
  },
  table: {
    density: 'compact',
    resizableColumns: true,
    columnSettings: true,
    rowIndex: true,
  },
  states: {
    empty: {
      'filtered-or-empty': { kind: 'filtered-or-empty', title: '没有符合条件的记录' },
    },
    requestError: { title: '列表加载失败', retryLabel: '重试' },
  },
  pagination: { mode: 'offset', defaultPageSize: 20, pageSizeOptions: [10, 20, 50, 100] },
  views: {
    enabled: true,
    mode: 'personal-only',
    snapshot: ['scope', 'filters', 'sort', 'columns', 'density'],
  },
  toolbar: {
    controls: ['refresh', 'density', 'columnSettings'],
    primary: { key: 'upload', actionKey: 'upload', label: '上传固件' },
    export: { actionKey: 'export', label: '导出', scope: 'current-query', columns: 'visible' },
  },
  rowActions: {
    getActions: (row) => actionsFromAvailableActions(row.availableActions),
  },
};

<ProTableSun
  schema={releaseListSchema}
  request={requestAdapter}
  viewController={releaseViewController}
  preferences={releasePreferences}
  actionAvailability={releaseActionAvailability}
  onRowAction={handleReleaseAction}
  onToolbarAction={handleToolbarAction}
  onExport={handleReleaseExport}
/>
```

`requestAdapter` 由 MES 宿主把规范化 `ListRequestParams` 映射到现有列表 service 和 `createListRequest` 规则，再返回 `{ data, total, success, summary }`；`viewController` 负责给出个人视图状态并处理保存、重命名、删除、默认项和重试回调，首次初始化仍由 MES host service 一次性完成；`preferences` 是宿主范围已隔离的列/密度/页大小偏好；`releaseActionAvailability` 由宿主提供当前权限/状态的布尔结果。普通 toolbar 动作走 `onToolbarAction`，导出走 `onExport` 并获得当前已应用 query 和有效列快照。受控本地数据列表则传 `dataSource` 并由宿主管理 loading/query，不得同时传 `request`。公开 API 不能让分页、查询和列状态在 `pagination.current`、`queryState.page`、`tableProps.pagination` 等多个入口重复受控。

## 11. 交互原型（文本）

### 列表首屏 / 桌面

```text
┌────────────────────────────────────────────────────────────────────┐
│ 范围 Tab / 状态筛选 / 个人视图：[全部] [待发布] [我的默认] [更多 ▾] [保存] │
├────────────────────────────────────────────────────────────────────┤
│ [搜索版本号、更新说明……] [包类型 ▾] [更多筛选 2] [重置] [上传]        │
├────────────────────────────────────────────────────────────────────┤
│ 已选 2 项  [批量操作 ▾]                 [列设置] [密度] [刷新]       │
│ □ 版本   包类型   租户   状态   创建时间              操作             │
│ □ 2.1.0  全量     A      草稿   11-28 10:00  编辑 更新记录 发布 更多 │
│ □ 2.0.9  全量     A      已发布 11-27 16:30  编辑 更新记录    更多 │
│                                                    合计 / 分页       │
└────────────────────────────────────────────────────────────────────┘
```

视图有未保存变更时，在当前视图旁显示状态标记并提供“保存”入口；切换到其他视图前提示“保存当前 / 放弃变更 / 取消切换”，不静默丢弃已应用查询或列配置。

### 高级筛选

```text
┌ 高级筛选 ───────────────────────┐
│ 版本号       [请输入版本号……]    │
│ 创建时间     [开始时间] ~ [结束] │
│ 租户         [选择租户……]        │
│                                  │
│ [重置]              [取消] [应用]│
└──────────────────────────────────┘
```

页面级主操作与结果区相邻；筛选、批量操作和列设置都在所属结果区附近。空间不足时，工作台换行/折叠快捷条件，表格保留局部横向滚动；不将核心操作移到远离表格的独立页头。

## 12. 响应式、状态与无障碍

### 12.1 空间预算

- 桌面首屏优先显示范围/状态、关键词和一到两个高频筛选、主要 CTA、表头和首批结果。
- 列表工具栏始终紧邻结果区；筛选、批量操作和列表级动作不拆到远置标题行。
- 1280px 以上按完整桌面列和工具栏布局；768–1279px 减少同时可见的低频控件、折叠快捷筛选；低于 768px 使用紧凑筛选/抽屉和表格局部横向滚动，不发生页面级横向溢出。
- 操作列宽度由明确 inline 项和更多触发器共同确定；不得为保住固定宽度而截断动作名称或隐藏必要操作。
- 单列表视口页可以 `fill`；嵌入式表格继承父容器滚动，长页面列表不锁定高度。

### 12.2 必须呈现的状态

| 状态 | 期望行为 |
|---|---|
| 首次加载 | 在结果区说明加载状态；保留筛选区可见，防止布局跳变 |
| 查询刷新 | 明确局部 loading；避免把旧结果误认为新条件结果 |
| 请求失败 | 展示宿主提供的可理解错误和重试回调；错误不能只显示在控制台 |
| 无记录 | 可显示创建/导入等宿主动作和原因说明 |
| 筛选无结果 | 显示已应用条件或提供清除筛选入口；不误导成系统无数据 |
| 未配置 / 缺少上游依赖 | 展示具体前置条件和宿主提供的处理入口 |
| 禁用行操作 | 保留原因可见/可访问；确认真实权限由服务端校验 |
| 视图有未保存变更 | 切换前提示保存/放弃/取消；当前 `SavedViewBar` 的受控动作模式继续复用 |
| 选择中 | 显示已选数量、批量操作及清除入口；明确跨页保留策略 |

### 12.3 可访问性约束

- 所有表单字段使用可见 label；字段错误与对应输入关联，错误状态有文字信息。
- 搜索、筛选、列设置、更多操作等图标按钮都有可访问名称；键盘能完成筛选、表头排序、列菜单、分页和行操作。
- 排序、选择、禁用、危险等状态不只依赖颜色；重要条件不只出现在 Tooltip。
- 单元格自定义 render 需保留必要的文本语义；表格结构在窄屏滚动时仍能通过键盘和辅助技术理解。
- 自动将操作移入菜单时，菜单项顺序应与配置优先级一致；焦点不丢失，触发器 `aria-expanded` / 菜单关系由实现补齐。

## 13. 与现有组件迁移

| 既有调用/能力 | 新契约映射 | 当前迁移规则 |
|---|---|---|
| 旧 `CrudListWorkbench.tableProps.columns` / ProColumns | `schema.fields + schema.table` | 逐列按业务语义重配；不自动转换、不保留兼容 props；旧页面若尚未迁移，可继续使用其明确依赖的专用表格组件 |
| `proTableSearch` | `schema.query` / `fields[].filter` | 显式迁移字段、值转换和请求 DTO 映射；不提供 Pro schema 导入器 |
| `advancedFilters.children` | `query.mode='advanced'` + `fields[].filter`，孤立控件才用具名 filter renderer | 标准字段直接声明；不得把整个筛选区作为 renderer/children 交回消费页 |
| `quickFilters` / `statusFilters` / `primaryTabs` / `facetSidebar` | `schema.scopes` | 统一稳定 key、选项和值，再映射到 primaryTabs/statusFilters/facet；不平行维护同一查询状态 |
| `ResizableProTable` / `ResizableTable` | 适用的通用能力映射到 `schema.table` / field table config | 按页面审查列宽、排序、列状态、密度、分页和汇总；专用/编辑/多结果区表格可以继续用领域组件，不强制迁移 |
| `RowActions` | `schema.rowActions` + `actionAvailability` + handlers | 新页面使用新的行操作合同；迁移按真实行状态重新定义每项操作的呈现和禁用原因，不保留旧调用签名的兼容承诺 |
| `SavedViewBar` | `schema.views` + `viewController` | 显式定义 snapshot 白名单与宿主持久化合同；视图数据需按 `schemaVersion` 校验 |
| `renderTable` / `results` | 标准列表由 Workbench 内 AntD Table 渲染；专用结果使用适合的领域组件 | 不增加整块 Table/workbench 透传入口；不适合通用 schema 的结果留在专用组件，而不是伪装成普通 CRUD 列表 |

### 13.1 对 MES 基线的迁移要求

- 已基于 MES Admin 基线 HEAD 建立机器可读字段清单，并完成 64/64 个共享列表调用点的前端静态语义审计；34 个 `CrudListWorkbench` 和 30 个 `ListPageShell` 的结果区、可见字段、查询/服务 mapper、权限/动作及迁移决定见 [`MES 列表调用点语义审计`](./mes-list-callsite-audit.md)。该审计不追查后端 DTO、服务端租户/授权或页面运行时。
- 对每个现有参数标记：一对一映射、需业务确认、由 Sunxu 默认吸收、保留适配器、明确淘汰。不能因新 schema 覆盖常见列表就假定财务、明细、树表等例外也覆盖；helper、spread、动态字段和条件分支要逐项消解。
- 已完成目录 schema 示例及 FQC 规则列表试点；发布状态操作、复杂真实视图、批量预检等仍需通过可运行目录/真实消费端验收。静态逐调用点映射已完成，MES 消费代码仍未迁移。
- `tableProps` / `advancedFilters.children` / `renderTable` 不进入新 API，也不在库内保留迁移适配器。每个消费端按自身发布计划显式改用新 schema 或保留专用表格实现；Pro Components 仍由其他组件继续使用，是否调整依赖独立按 import 证据判断。

## 14. 实施阶段与验收门槛

以下阶段用于跟踪实现状态，不再表示待开始的纯计划。当前状态见每阶段标题。

### 阶段 0：契约与基线盘点（前端静态盘点完成，跨端核验未完成）

- 新契约命名、所有权、Pro 设计采纳边界及无兼容迁移原则已确定。
- 本文保留基线 MES 静态字段盘点以及 ProComponents API 研究；64 个共享壳调用的逐页前端语义映射已完成，分类与证据见 [`MES 列表调用点语义审计`](./mes-list-callsite-audit.md)。
- 公开组件规范、库存、目录和迁移记录需同步到当前实现，且不得声称 MES 消费端已完成迁移。

**剩余门槛：** 对实际准备迁移的页面回查 DTO、服务端权限/租户、动态选项与状态机；所有 P0 能力有明确 schema/host owner 和迁移选择。静态调用点盘点不替代运行时和后端验证。

### 阶段 1：字段 + FilterForm + AntD Table 最小闭环（首版已实现，基础路由验收通过）

- 首版 `ListFieldSchema`、`FilterFormSchema`、受控查询/排序/分页、AntD Table 和目录示例已在工作区实现。
- 类型检查、构建和 Catalog 真实路由的桌面/窄屏、筛选 Drawer、复杂视图、Facet、列设置、fill 已通过；证据见 `docs/verification/list-schema-2026-11-28/README.md`。列头筛选不属于首期契约。

**剩余验收门槛：** 行操作呈现已改为统一三点菜单，当前页面的真实路由、视口和 DOM 几何证据仍为 `UNVERIFIED`；无结果/请求失败与重试、必填/规则校验后的首错聚焦、请求取消和键盘滚动也需在真实状态下补证。

### 阶段 2：列表操作与列状态（API / runtime 首版已实现，组合验收中）

- 新版统一三点行操作、选择/批量动作、工具栏、列宽/显隐/顺序、密度、分页和视图 controller 已形成公开 schema/runtime API。
- 固件操作审计用例、已选行、批量预检/逐项失败、列偏好与视图冲突等状态仍要通过目录示例和真实 render 验收，不能仅以类型存在作为完成依据。

**验收门槛：** 通过固件/App 发布操作场景；动作可达且危险动作有明确层级；权限/禁用原因在 UI 可理解，服务端拒绝由宿主处理。

### 阶段 3：复杂表格与消费端迁移（未完成）

- 按真实组合验证树数据、展开详情、汇总、虚拟列表、导出布局、视口 fill 与领域适配器；不把存在的 props 当成组合兼容证据。
- 按逐页 MES 清单显式迁移普通 CRUD 页面，记录并保留应继续使用领域组件的例外。

**门槛：** 每个迁移调用点的字段、查询、请求、权限、动作、视图和例外均有映射与验收证据；不适合的专用列表保留理由明确；不要求维持旧 API 兼容。

### UI 交付硬门禁

对真实路由至少检查 1440×900 桌面和 390×844 窄屏；覆盖初次加载、查询无结果、错误或重试、已选择、操作菜单打开、筛选抽屉打开等相关状态。留存截图、DOM 几何和溢出数据；检查焦点、键盘、筛选标签、操作列宽及结果区邻接关系。尚未实现/未实际渲染的项目标为 **UNVERIFIED**，不能把方案文档写成已验收功能。

## 15. 文档与公开 API 同步清单

实现收口时同步核对以下权威文档。已完成的文件应描述当前新契约；未完成项保留为明确待办，不要沿用旧 ProTable 默认路径：

1. `design-system/sunxu-web/MASTER.md`：AntD primitives 与 Pro Components 的职责边界、新列表首屏和响应式规则。
2. `docs/component-contracts.md`：schema、字段、状态、布局、列表筛选表单、行操作、无障碍和组合边界；说明 Pro 源码是设计参考，不是复制实现/兼容承诺。
3. `docs/component-usage-policy.md`：新列表和现有例外的必用映射。
4. `docs/component-inventory.md`：来源能力映射到 AntD 基础组件和 Sunxu 复合层。
5. `docs/migration-record.md`：ProTable/ProForm 研究过的设计、实际采纳点、明确不复制源码与不提供兼容转换的依据。
6. `docs/dependencies.md`、根 `package.json` 和 `src/upstream.ts`：只有在代码和公开出口确已不需要 Pro Components 后才能调整 peer 依赖。
7. `examples/catalog/**`：普通列表、复杂筛选、三点行操作菜单、列设置、状态示例和移动窄屏示例。

## 16. 证据与待核实项

### 本方案依据

- 当前列表实现与组件约定：[ProTableSun](../src/components/ProTableSun.tsx)、[RowActions](../src/components/RowActions.tsx)、[ResizableProTable](../src/business/domains/shared/ResizableTable.tsx)、[SavedViewBar](../src/components/SavedViewBar.tsx)、[组件契约](component-contracts.md)、[组件使用规范](component-usage-policy.md)、[CRUD Workbench 审计](ux-audit-protable-crud-workbench-2026-11-10.md)。
- 表格消费基线：[MES 组件用量快照](migrations/mes-admin-component-usage-2026-11-19.json)。快照记录基线仓与扫描范围；实际迁移时需要重新核对新增页面和当前分支差异。
- MES 业务 profile 另参考 [单据列表视图与筛选改造盘点](../../mes-main/mes-admin/docs/2026-08-22-单据列表视图与筛选改造盘点.md)、[列表关键词落地契约](../../mes-main/mes-admin/docs/2026-11-28-列表关键词落地契约.md) 和 [141 个列表关键词全模块盘点](../../mes-main/mes-admin/docs/2026-11-27-列表关键词全模块盘点.md)：用于区分 A/B/C 单据/主数据、只读台账和多结果区；这些盘点记录各自时间点与范围，不被当作当前实时用量计数。
- MES Admin 业务规则和 request adapter 只读核对了 [AGENTS.md](../../mes-main/mes-admin/AGENTS.md)、[CLAUDE.md](../../mes-main/mes-admin/CLAUDE.md)、[config-driven.md](../../mes-main/mes-admin/.claude/rules/config-driven.md)、[common-components.md](../../mes-main/mes-admin/.claude/rules/common-components.md)、[component-patterns.md](../../mes-main/mes-admin/.claude/rules/component-patterns.md)、[state-management.md](../../mes-main/mes-admin/.claude/rules/state-management.md)、[abstraction-reuse.md](../../mes-main/mes-admin/.claude/rules/abstraction-reuse.md)、[data-fetching.md](../../mes-main/mes-admin/.claude/rules/data-fetching.md) 和 [createListRequest / DEFAULT_PAGINATION](../../mes-main/mes-admin/src/utils/table.ts)，来源分支 `main` HEAD 为 `ef2f8274d116ed4c0950a949959c4391eb2347c0`。新字段库存记录了当前 Admin HEAD 的字段和属性名；它仍不能替代逐页查询/权限/动作映射。
- 行操作业务审计：[固件版本列表操作列与上下游业务审查](../../dongjian/ux-audit-operation-column-2026-11-28.md)。该审计文件位于工作区相邻的 `dongjian` 工程；方案保留了审计列出的上传、编辑、发布、停用/重新启用、按版本查看记录和按设备查看记录等入口。
- ProComponents 能力清单依据当前 [package.json](../package.json) 中锁定的 beta 版本和本地类型声明：`node_modules/@ant-design/pro-components/lib/table/typing.d.ts`、`form/components/SchemaForm/typing.d.ts`、`utils/typing.d.ts`、`form/BaseForm/BaseForm.d.ts`；官方 API：[SchemaForm](https://procomponents.ant.design/en-US/components/schema-form/)、[ProForm](https://procomponents.ant.design/en-US/components/form/)、[ProTable](https://procomponents.ant.design/en-US/components/table/)、[ProTable 设计指南](https://github.com/ant-design/pro-components/blob/master/guidelines/components/pro-table.md)。
- 其他交互能力：[Ant Design Table API](https://ant.design/components/table/?locale=en-US)、[MUI X 行操作](https://mui.com/x/react-data-grid/column-definition/)、[Carbon 数据表指南](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines)。

### 尚需确认的技术与覆盖项

- 64 个共享列表入口的前端静态语义映射已完成，专用表格主/次结果角色、列表表单入口、批量摘要/结果合同和导入/导出 snapshot 的 API 归属已形成结论；独立 `FormSchema` 首版契约见设计文档。迁移前仍须在实际消费工程回查服务端 DTO、权限/租户、运行时状态和具体导出一致性；不得据静态盘点声明 MES 全链路已穷尽或新 schema 可无验证替换所有入口。
- 按实际涉及的筛选字段、状态枚举、字典、动作和接口回查 `mes-node` DTO/权限/状态机及 `mes-app` 共享语义。本方案没有审计这两个仓库的全部调用场景，也没有对动态权限、租户数据或后端排序白名单做端到端验证。
- AntD 6 `Table` 对树形数据、固定列、虚拟滚动、展开行和受控筛选的组合限制；每种组合应有例子，不只列出属性。
- schema 的远程候选项已由 `optionSources` 接收宿主 loader，并有搜索、分页、loading/error/retry、迟到响应保护和同上下文并发去重；仍需验证 delayed/error/retry 与多展示面取消行为。不得把 `request` 当作组件内可任意触发的接口。
- 每个 MES 列表逐项确认 `views.snapshot` 白名单；通用 schema 已支持列宽、密度和可选页大小，默认排除临时关键词、当前页码与勾选行。列头筛选只有进入后续版本后才能加入快照。
- 跨页选择和服务端全选的后端语义；不能只靠浏览器已有的 row keys 代表全量查询结果。
- Pro Components 是否仍作为其他表单/卡片/旧列表能力依赖；依赖删除必须由实际 import 和发布包证据驱动。
- 操作列自动收纳的最大宽度、自动项优先规则及紧窄视口阈值；由真实渲染和操作频率审查后定值，不在方案阶段伪称完成。

**UI verification：部分通过，整体未完成。** Catalog 真实路由的桌面/手机筛选、复杂视图、Facet、列设置、fill、表格横向滚动已有截图和 DOM 证据，见 [`docs/verification/list-schema-2026-11-28/README.md`](./verification/list-schema-2026-11-28/README.md)。错误/空状态、行菜单/选择/批量结果、键盘/读屏、深色主题、真实 MES 路由以及虚拟化/列分组/树/展开交叉组合仍为 **UNVERIFIED**。

## 列设置排序交互

管理端使用者在列表的列设置抽屉内调整展示顺序。直接拖动列名前的手柄可一次移动多项，点击手柄也可逐项上移或下移。键盘可聚焦手柄，以空格或回车开始，方向键移动，再次确认，Esc 取消并保留抽屉。拖至列列表外松手时取消移动。逐项点击按钮占用列设置空间且移动距离较远，因此收进手柄菜单。

| 项目 | 约定 |
|---|---|
| 组件与边界 | `ColumnSettingsDrawer` 通用复合组件，负责列显隐、固定、宽度和顺序；请求、保存和视图归宿主。 |
| 来源与结构 | Ant Design Drawer、Checkbox、Select、InputNumber、Button、Dropdown；dnd-kit 负责拖拽与键盘排序。每行依次为手柄、列名与显隐、固定位置和宽度。 |
| 输入与事件 | 受控 `columns/onColumnsChange`；`orderable` 默认开启，显式 false 隐藏手柄；`locked` 列保持位置，其他列不可跨越锁定列。 |
| 状态 | 默认显示手柄，悬停与焦点沿用按钮状态，拖动行显示抬升与位置变化，释放后提交顺序，取消不提交。锁定列不可拖动。空列表显示空态。排序无独立加载或错误状态，持久化和失败反馈由宿主管理。 |
| 布局与无障碍 | 使用主题颜色和 Ant Design 控件尺寸，窄抽屉内控件换行，长列名可换行。触屏手柄至少 44×44px。手柄有列名与动作名称，提供键盘排序、读屏反馈和点击菜单。遵循减少动态效果偏好。 |
| 恢复与证据 | 沿用抽屉重置与现有偏好保存链路。目录的复杂列设置提供演示。静态类型与构建检查覆盖代码契约。目录复杂列表已在 1440×900 桌面和 390×844 触屏模拟下验证拖拽、键盘、菜单、取消与窄屏溢出。 |
