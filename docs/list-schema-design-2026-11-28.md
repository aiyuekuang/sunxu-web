# 配置驱动列表 Schema 方案

> **状态：** 方案稿，供列表组件与消费页面后续实施依据；此文档不代表 API 已实现。
> **日期：** 2026-11-28
> **范围：** Sunxu Web 中的标准业务列表、筛选表单、数据表格、工具栏、列状态、行操作和批量操作。

## 1. 结论

采用 **ProTable / ProForm 的 schema 描述方式**，由 Sunxu Web 定义稳定、类型明确的列表配置契约；**渲染层以 Ant Design `Form`、`Table`、`Input`、`Select`、`DatePicker`、`Dropdown`、`Button` 等基础组件为主**，Sunxu Web 固定列表工作台布局、字段渲染、筛选行为、表格交互和操作层级。

以当前 `CrudListWorkbench` 作为标准列表组合根，新增统一的 `ListSchema` / `FilterFormSchema` 配置入口。新列表优先写 schema，不在页面 JSX 中重复拼筛选项、表格列和操作按钮；现有 `tableProps`、`advancedFilters.children`、`renderTable` 在迁移期间继续作为兼容/扩展入口。

这个 schema 描述的是**业务列表的稳定能力面**，不等于暴露 Ant Design 的全部内部参数，也不做成后端驱动的低代码页面 DSL。请求、查询转换、权限结果、路由、确认流程和业务副作用始终由宿主注入。列表 schema 可以声明控件类型、布局和呈现策略，但不在组件库内推导业务权限或执行服务请求。

### 需要先处理的架构冲突

当前工程权威规范把 Pro Components 定义为 ProTable / ProForm 等页面模板的所有者，`CrudListWorkbench` 当前也直接使用 ProTable；本方案将新 schema 列表的渲染实现调整为 Ant Design 基础组件。这是一次明确的架构方向变更。进入实现前，应同步修订项目级组件边界、`design-system/sunxu-web/MASTER.md`、组件使用规范、组件库存和依赖说明；在这些文档及包依赖尚未同步前，**不得把新方案描述成现行组件契约，也不得直接替换现有列表实现**。

## 2. 背景与当前缺口

### 2.1 现有列表能力

- `CrudListWorkbench` 已有页面 / 内嵌布局、状态 Tab、关键词、快捷筛选、高级筛选插槽、保存视图、Facet、列表级操作、填充高度和 ProTable / 自定义结果区等组合能力。
- 标准表格目前通过 `tableProps` 传入 ProTable 参数和 `columns`；筛选字段大多由宿主传 ProTable 列 schema 或在 `advancedFilters.children` 中自行拼 JSX。
- `ResizableProTable` / `ResizableTable` 已经承载列宽、列顺序/显隐、密度、行号、分页摘要、空态引导、导出布局等长期积累的列表能力。schema 方案应把这些能力纳入同一配置面，而不是再造平行状态。
- 当前 `RowActions` 将所有动作放进“更多”菜单。它无法表达“保留常用且安全的动作在行内、将低频或危险操作收进菜单”的混合模式。
- MES 用量快照显示，公共表格已经是高频基础设施：基线仓扫描了 1,066 个运行时代码文件；`ResizableProTable` 有 322 处 JSX 使用、分布在 175 个导入文件中，`ResizableTable` 有 172 处、分布在 62 个导入文件中。方案必须支持分阶段迁移，不能一次性改变所有既有调用的语义。

### 2.2 目标问题

1. 一个列表的字段定义不能同时、清晰地驱动筛选表单和表格列。
2. 查询草稿、已应用条件、表格筛选、排序和保存视图的归属分散，容易出现状态不同步。
3. 页面 JSX 隐含了列宽、显隐、筛选控件、格式化、操作列等配置，难以查阅和复用。
4. 行操作由业务页面手工排列，组件又只有“全部收进更多”的能力，复用容易造成多一次点击或主次失衡。
5. `CrudListWorkbench` 的插槽已经解决了布局组合，但还没有统一的声明式列表 API。

## 3. 设计目标与边界

### 3.1 目标

- 列表页面的稳定结构由工作台统一拥有：筛选区、已生效条件、视图区、紧邻结果区的操作栏、表格区和分页区。
- 单一字段 schema 可分别声明表格呈现与筛选字段；字段在不同上下文中的显隐、宽度、校验和查询映射可独立配置。
- 支持服务端查询、受控本地数据、分页、排序、列筛选、行选择、批量操作、行操作、展开行/树形数据、汇总、列设置、保存视图、密度、空态及填充高度。
- 组件库提供统一默认值；业务只配置差异，不需要每页重复布局和视觉样式。
- 不支持的领域特殊结果仍可通过明确的插槽或表格适配器接入，不把异常需求塞进通用字段类型。

### 3.2 不做

- 不增加后端“页面配置”接口、用户配置后台或运行时表达式引擎。
- 不将权限码、权限判断、状态机、业务校验、接口、导航和确认文案写入通用组件。
- 不让列表 schema 接管新增/编辑业务单据的完整流程。列表上的创建/编辑表单可以复用 `FormSchema` 思路，但 Modal / Drawer / 页面流程仍按独立表单契约设计。
- 不以 schema 取代所有 Ant Design API。仅稳定、常见、可跨业务复用的能力进入公开配置；罕见的 AntD 属性由窄范围 `tableProps` 扩展或 `renderTable` 适配器承接。
- 不承诺 Ant Design Table 每个实验性参数都由 Sunxu Web 长期支持；需按使用证据纳入能力矩阵。

## 4. 竞品与技术路线判断

| 路线 | 优点 | 风险 | 结论 |
|---|---|---|---|
| 直接使用 ProTable / ProForm | 已有列到查询表单的 schema、请求和分页组合，开发接入较快 | 当前方向希望以 AntD 基础组件实现；Pro Components 当前处于 beta；现有 `ResizableProTable` 还叠加了不少 ERP 约定 | 保留为参考和迁移输入，不作为新 schema 渲染内核 |
| Sunxu schema + Ant Design 基础组件 | 表现、布局、状态与 API 可由 Sunxu 固化；依赖边界清晰；字段和操作契约可以按真实用量取舍 | 需要承担表格/筛选/分页/列状态的组合实现与完整视觉验收；需要审慎处理现有能力迁移 | **推荐** |
| 全量通用 JSON / 低代码 DSL | 看似覆盖所有属性，可序列化 | 类型安全与业务边界差；函数、权限、复杂交互无法安全表达；最后容易变成第二套组件框架 | 不采用 |

ProTable 的可借鉴点是列 schema 同时描述 `valueType`、查询显隐、表格显隐、`formItemProps`、查询转换和依赖关系；ProForm 的可借鉴点是字段类型驱动控件、表单项配置和依赖更新。Ant Design Table 则提供列、分页、排序/筛选、行选择、展开、滚动、汇总和虚拟列表等底层能力。方案保留这些“声明能力”的经验，以 Sunxu schema 转换为 AntD 基础组件 props。

参考：[Pro Components SchemaForm](https://procomponents.ant.design/en-US/components/schema-form/)、[ProTable 指南](https://github.com/ant-design/pro-components/blob/master/guidelines/components/pro-table.md)、[Ant Design Table](https://ant.design/components/table/?locale=en-US)。

## 5. 组件组合与数据流

```text
宿主页面
├─ 提供 ListSchema（字段、筛选、列、操作与列表行为配置）
├─ 提供查询/分页/排序状态，以及请求和错误处理
├─ 提供授权过滤后的行操作、工具栏操作、选项数据与回调
└─ <CrudListWorkbench schema={...} controller={...} />
   ├─ 固定列表布局、筛选与结果区邻接关系
   ├─ FilterForm：AntD Form + schema 字段控件
   ├─ Table：AntD Table + schema 列/选择/展开/操作转换
   ├─ 列设置、保存视图、密度、汇总与空/加载态
   └─ 将用户交互事件回调给宿主；不直接请求业务 API
```

建议继续使用现有 `CrudListWorkbench` 名称，避免出现第二个相互竞争的列表工作台。schema 模式应作为其新增的受控 API 分支，旧 API 通过适配层逐步迁移。

### 5.1 数据状态归属

| 状态 | 权威拥有者 | 说明 |
|---|---|---|
| 请求、结果、错误与重试 | 宿主 | 列表组件接收 `dataSource` / `loading` / `error`，或接收宿主提供的 `onQuery` 控制器；组件不调用服务 |
| 查询草稿 | FilterForm | 用户正在编辑、尚未提交的字段值 |
| 已应用查询 | 宿主 | 作为请求和列表范围的唯一依据；应用筛选/重置时回调宿主 |
| 当前页、页大小、总数 | 宿主 | 服务端分页时由宿主回传，组件只发事件 |
| 当前排序与表头筛选 | 宿主 | 受控回传；远程和本地模式不可在同一字段上混用 |
| 行选择 | 宿主 | 支持跨页保留与清理策略；批量操作基于选择回调 |
| 列宽、顺序、可见列、密度 | schema 默认值 + 宿主持久化适配器 | 库内控制交互，不擅自选择 localStorage 键或产品专属存储 |
| 保存视图及其业务范围 | 宿主 | 组件只渲染操作并回调；查询快照格式由公共 schema 稳定定义 |
| 权限结果与业务动作 | 宿主 | 宿主只将当前可执行动作传给共享组件；后端仍为最终校验权威 |

### 5.2 查询状态规则

- **草稿值不等于已应用值。** `FilterForm` 在用户点“查询”前只更新草稿；点击应用后统一提交快照。
- 重置行为按 schema 的 `resetTo` 约定执行：可重置为空条件或恢复页面初始默认值；清楚区分“重置草稿”和“立即应用重置”。
- 取消关闭高级筛选时，把草稿还原到当前已应用值；不能悄悄将未提交值带入下一次保存视图。
- 搜索关键词默认是临时条件，不放入保存视图快照；只有 `views.snapshot` 显式包含 `keyword` 时才持久化，避免关键词有两套配置来源。
- `queryKey` 与数据字段路径分离，支持单字段映射、多字段 `transform` 和日期区间展开；映射回调由宿主提供，不执行字符串表达式。
- 每次应用查询、分页、排序和列筛选的事件数据结构应稳定、可序列化，避免把 AntD 内部事件对象直接作为公共持久化协议。

### 5.3 关键词、常用筛选与字段数量

先将筛选字段分为三类：**关键词**用于快速定位记录；**常用条件**用于列表范围内的高频收窄；**高级条件**用于偶发、精确或组合查询。字段归类由业务按岗位任务提供，不能按 schema 数组顺序自动取前几个，也不能单凭字段类型决定。优先级应来自业务流程/实际使用证据；没有使用数据时由业务负责人明确配置并标为待观察。

关键词是独立的高频入口，通常每张列表只保留一个。label/placeholder 要说明匹配范围，例如“搜索版本号、更新说明”；按 Enter 或点搜索提交，避免每敲一个字都请求。清除行为按列表契约立即提交空值，输入法组合期间按 Enter 不提交。关键词默认不进保存视图，只有当它代表稳定、可复用的任务条件时才显式持久化。

下面的字段数量按**不同的表单查询字段**计算：同一字段同时在快捷区和高级区出现只计一次；关键词、Tab/状态范围、Facet 和表头过滤不计入。数量是布局起点，最终由有效宽度、控件最小宽度、字段重要性和真实视口共同决定。

| 表单查询字段数 | 推荐模式 | 首屏 / 快捷区 | 高级筛选区 |
|---:|---|---|---|
| 0 | 关键词 / 范围型 | 只展示关键词、Tab 或状态范围；不渲染空筛选表单 | 不显示“更多筛选” |
| 1–3 | 简单 inline | 展示全部高频且控件紧凑的字段；带明确查询/清空行为 | 复杂日期区间、远程选择等宽控件可转入抽屉 |
| 4–8 | Hybrid | 关键词旁保留 1–3 个最高频字段；其余放“更多筛选”，显示已应用字段数 | 抽屉内分组展示剩余字段；可统一应用、重置、取消 |
| 9–20 | 分组高级筛选 | 关键词、Tab/状态和至多 1–2 个最常用筛选；快捷区空间不足自动收起 | Drawer 内按业务组分区，桌面两列、窄屏单列；组可折叠，当前条件可见 |
| 21–50 | 可搜索的分组筛选 | 只保留关键词和经业务确认的少数快捷条件 | Drawer 内提供字段搜索和业务分组；默认只展开最常用组，其他组折叠；条件较多时可按组逐步展开，不一次铺满首屏 |
| >50 | 专项高级查询 | 关键词 + 少量已验证的高频条件 | 先做专门的高级查询交互评审；按需提供字段选择/条件构建器或领域自定义筛选。不得把 50+ 控件直接铺进通用 FilterForm |

实施细则：

- 桌面快捷区默认最多同时呈现 2–3 个完整筛选控件；动态测量空间，不够时保留最高频项，其余移入“展开筛选”。一个日期区间或远程级联选择可占多个普通控件的空间。
- `filter.mode` 明确字段属于快捷区、高级区还是列头筛选；未配置时默认为 `advanced`。`frequency` 用于同一快捷区内的布局优先顺序（默认 `medium`），可用 `order` 固定同频字段次序；组件不会把业务标为高级的字段悄悄提升到首屏。
- 9–50 个字段应在 schema 中配置 `group`，按业务任务分组；字段搜索只过滤候选条件，不改动已应用值。
- 高级筛选 Drawer 的字段区独立滚动，底部查询/重置/取消操作固定可见；21 个以上字段按组折叠，桌面可用分组导航，窄屏保留单列分组浏览。
- 窄屏下快捷区默认只显示关键词和一个最常用范围/条件，其余进入 Drawer；不以隐藏条件或横向滚动整页换取首屏密度。
- “更多筛选”显示**已应用的表单筛选字段数**，不是 schema 配置字段总数；关键词、Tab/状态、Facet 和列头筛选分别显示，不重复计数。日期区间、多选值各按一个字段计数。已应用表单条件以可移除的 chips 呈现；数量多时折叠显示并允许展开查看，不丢失清除单项/全部的能力。
- 快捷筛选在提交模式下共享同一草稿与查询按钮；选择变化不会造成快捷区已查询、高级区未查询的双重状态。
- 列头过滤只适合针对单列、局部、可从列值直接理解的条件。跨字段组合、区间、关联条件归 FilterForm，不同时在两处维护同一个字段的两份值。
- 1–3、4–8 等界限是第一轮布局规则；以 1440×900 和 390×844 真实路由测量后校准，不因某页空间不足就局部改 CSS 或另造工作台。

### 5.4 保存视图的完整行为

保存视图是**用户管理的查询/显示预设**，由 schema 声明支持范围，由宿主管理数据、权限和持久化；现有 `SavedViewBar` 可继续负责标签与管理交互。

| 维度 | 方案 |
|---|---|
| 视图类型 | 系统视图只读；个人视图可按宿主授权保存、另存为、重命名、删除、设为默认和排序。视图对象继续使用 `system / personal` 范围 |
| 作用范围 | 按 `schema.id` 和业务范围隔离，并由宿主附加租户/组织/用户上下文；切换主 Tab 或业务对象范围时不可误用另一范围的视图 |
| 默认快照 | 已应用筛选、Tab/Facet 范围、排序、列顺序/显隐/宽度、密度；页大小可选。关键词默认不保存，只有显式把 `keyword` 放进 snapshot 才保存 |
| 不保存 | 未提交的草稿、当前页码、勾选行、展开行、抽屉开合、滚动位置、临时 loading/error |
| 应用视图 | 一次性恢复允许的快照，清除选择，回到第一页，并发起一次查询；不能对每个筛选字段分别触发请求 |
| 变更提示 | 编辑草稿不标记视图已修改；提交查询、改变排序或列状态后只比较 snapshot 中包含的状态。未保存为视图字段的关键词变化不标记视图脏。切换脏视图时提供保存、放弃、取消 |
| 默认视图 | 首次进入优先应用宿主配置的个人默认视图，其次系统默认视图，最后应用 schema 初始值；顺序固定 |
| 版本升级 | 快照包含 schema/version 标识；字段改名或删除由宿主迁移旧快照或移除失效 key，不把不认识的字段静默提交 |
| 视图很多 | 1–5 个视图可直接作为标签；更多视图进入“更多视图”菜单/选择器，管理入口里可搜索；窄屏采用横向滚动或选择器，不撑宽页面 |

视图不只为字段很多时使用。若用户经常重复一组条件、不同岗位有固定工作队列，少量字段也值得保存；字段多但查询组合不重复时，不应为了“有视图”强行启用管理入口。启用与否是 schema 的明确能力项，视图值始终由宿主注入。

## 6. 完整配置范围

下表是第一版需要考虑的列表能力清单。标注“可扩展”的项目不应因此遗漏：先明确宿主边界和配置类型，再决定它属于稳定 schema 还是适配器。

| 配置域 | 需要覆盖的能力 | 归属 / 约束 |
|---|---|---|
| 工作台布局 | `page / embedded`、单列表 `fill`、内容宽度、工具栏响应式、结果区位置 | Sunxu 固定布局；视口高度由工作台管理 |
| 范围与分面 | 主 Tab、状态筛选、Facet/目录、默认范围 | 值和选项由宿主提供；导航路由不属于列表 schema |
| 搜索与筛选 | 关键词、快捷筛选、高级筛选、列头筛选、应用/重置/取消、已应用条件展示、字段依赖、字段频率与数量分层 | schema 描述字段和交互；宿主控制应用查询和请求；数量布局见第 5.3 节 |
| 字段 | key、dataIndex、label、valueType、字段显隐、默认值、必填/校验、依赖、选项、转换、控件 props | 公开类型与控件渲染由 Sunxu 固定；复杂字段用自定义 renderer |
| 表格列 | 列顺序、显隐、宽度/最小/最大宽度、拖拽调整、固定列、对齐、标题、单元格渲染、省略/换行、格式化、复制、响应式 | 列默认行为由 schema 控制；自定义 `render` 由宿主提供 |
| 列排序/筛选 | 无 / 本地 / 服务端排序，单列/多列排序；本地/服务端过滤；默认排序；筛选菜单 | 一列一种数据权威模式；服务端事件回传宿主 |
| 分页 | 开关、页大小/选项、总数、位置、页码变化、页数变化、总量摘要 | 服务器返回总数；常用外观固定，极少数布局经显式变体配置 |
| 行选择 | checkbox / radio、默认选中、禁选规则、跨页保留、选择列宽、选中提示、批量动作 | 选择 keys 和批量行为由宿主管理 |
| 行操作 | 行内/更多混排、顺序、优先级、危险语义、禁用/显示、菜单分组、操作列宽 | 行操作契约见第 9 节；业务规则仍由宿主提供 |
| 列表级操作 | 新增/导入/刷新/导出/打印/设置等 | 处于结果区紧邻工具栏；主操作最多一个视觉 primary |
| 行结构 | 展开行、树形数据、子表/详情区域、展开图标与默认展开项 | 数据结构由宿主提供；复杂详情通过插槽渲染 |
| 行交互 | 行点击、行级样式、拖拽排序、行内编辑 | 事件和保存由宿主处理；编辑表单规则复用表单 schema，不把领域保存流程写入 Table |
| 汇总 | 表头/表尾汇总、自定义汇总行、过滤结果摘要、金额等业务汇总 | 数值和权限过滤由宿主决定；组件只按固定位置呈现 |
| 列状态 | 用户调宽、排序、显隐、默认锁定列、恢复默认、列组 | 状态存储接口受控；持久化 key 必须按页面和租户范围隔离 |
| 保存视图 | 系统/个人视图、默认视图、重命名/删除/排序、未保存变更提示、快照字段白名单、视图过多时的收纳 | 宿主管理视图对象和授权；schema 定义允许快照的状态域，行为见第 5.4 节 |
| 表格显示 | 密度、行号、审计日期列、空态引导、单元格格式、边框、斑马纹 | 有明确业务价值的选项进入 schema；品牌表现由设计 token 固定 |
| 加载与错误 | 初次加载、刷新、局部加载、错误、重试、过期数据 | 错误原因与重试由宿主提供；组件按状态呈现 |
| 空状态 | 无数据、筛选无结果、尚未配置/缺少上游数据 | 区分原因并由宿主提供动作或说明；不只显示“暂无数据” |
| 滚动与大数据 | 横向滚动、固定表头、纵向滚动、工作台填充、虚拟列表 | 虚拟化须验证展开/选择/固定列兼容性；小屏不令整页横向溢出 |
| 导出 | 当前页/筛选结果、字段/列布局、导出入口 loading | 导出请求和数据权限由宿主处理；仅将列配置作为宿主输入 |
| 无障碍 | 表单 label、错误关联、菜单按钮名称、键盘顺序、选中/排序状态、响应式 | AntD 原生语义基础上补充 schema 生成的标签和状态说明 |
| 扩展 | 单元格自定义渲染、筛选控件自定义、结果区适配器、table 原生窄扩展 | 只能用于明确场景；不允许业务页重造工具栏或覆盖公共布局 |

### 6.1 第一版能力分级

**P0：** 字段 schema、查询表单、关键词/快捷/高级筛选、表格列、服务端分页/排序/筛选、加载/错误/空态、工具栏、行操作混排、行选择/批量操作、固定布局、列显隐与默认宽度。

**P1：** 拖拽列宽/排序、保存视图、密度、Facet/状态 Tab、汇总、展开行/树形数据、填充高度、导出列布局。
**P2：** 虚拟滚动、复杂多级表头、列分组、跨页大规模选择、复杂本地聚合等，需要 MES 用量和兼容性证据后再进入公开契约。

分级是实施次序，不是审计遗漏；列表 schema 的完整配置清单在第一版开始前必须逐项记录“支持 / 适配器 / 明确不支持及理由”。

## 7. Schema 模型建议

以下类型是**设计示意，不是当前导出 API**。最终 TypeScript 类型应从受支持的字段和列能力推导，避免以 `any` 或任意对象作为公共配置。

```ts
type ListFieldType =
  | 'text'
  | 'textarea'
  | 'digit'
  | 'money'
  | 'select'
  | 'multipleSelect'
  | 'treeSelect'
  | 'cascader'
  | 'date'
  | 'dateRange'
  | 'dateTime'
  | 'dateTimeRange'
  | 'time'
  | 'switch'
  | 'custom';

type ListFieldSchema<Row, Query> = {
  key: string;                    // 唯一稳定字段 ID，不依赖中文标题
  dataIndex?: keyof Row | readonly (string | number)[];
  title: React.ReactNode;
  valueType: ListFieldType;
  table?: {
    visible?: boolean;
    width?: number;
    minWidth?: number;
    maxWidth?: number;
    fixed?: 'start' | 'end';
    align?: 'left' | 'center' | 'right';
    ellipsis?: boolean;
    wrap?: boolean;
    copyable?: boolean;
    resizable?: boolean;
    sortable?: false | 'local' | 'remote';
    filterable?: false | 'local' | 'remote';
    filterOptions?: readonly { text: React.ReactNode; value: unknown }[];
    render?: (value: unknown, row: Row, index: number) => React.ReactNode;
  };
  filter?: {
    visible?: boolean;
    label?: React.ReactNode;      // 默认使用 title；筛选标签确需不同文案时显式指定
    queryKey?: keyof Query | readonly (keyof Query)[];
    mode?: 'quick' | 'advanced' | 'column';
    frequency?: 'high' | 'medium' | 'low'; // 帮助布局排序；由业务按任务频率声明
    order?: number;
    group?: { key: string; label: React.ReactNode; order?: number };
    valueType?: ListFieldType;    // 默认继承字段 valueType
    dependencies?: readonly string[];
    initialValue?: unknown;
    placeholder?: string;
    options?: readonly { label: React.ReactNode; value: unknown }[];
    fieldProps?: object;          // 限定到对应 AntD 控件的公开 props
    renderControl?: (field: {
      value: unknown;
      onChange: (value: unknown) => void;
      disabled?: boolean;
      id: string;
      errorId?: string;
    }) => React.ReactNode;
    transform?: (value: unknown, values: Partial<Query>) => Partial<Query>;
    rules?: readonly unknown[];   // 实现时映射到 AntD Form Rule[]
  };
};

type ListSchema<Row, Query> = {
  id: string;
  layout?: 'page' | 'embedded';
  rowKey: keyof Row | ((row: Row) => React.Key);
  fields: readonly ListFieldSchema<Row, Query>[];
  query?: FilterFormSchema<Query>;
  scopes?: ListScopesSchema<Query>;
  table: TableSchema<Row>;
  pagination?: PaginationSchema;
  selection?: SelectionSchema<Row>;
  rowActions?: RowActionsSchema<Row>;
  toolbar?: ToolbarSchema;
  views?: SavedViewsSchema;
};

type ListScopesSchema<Query> = {
  primaryTabs?: {
    queryKey: keyof Query;
    ariaLabel: string;
    items: readonly { value: unknown; label: React.ReactNode; disabled?: boolean }[];
  };
  statusFilters?: {
    queryKey: keyof Query;
    items: readonly { value: unknown; label: React.ReactNode; disabled?: boolean }[];
  };
  facet?: {
    queryKey: keyof Query;
    label: string;
    placement?: 'sidebar' | 'drawer';
    renderContent: () => React.ReactNode; // 树/目录数据和交互由宿主注入
  };
};

type FilterFormSchema<Query> = {
  mode: 'inline' | 'advanced' | 'hybrid';
  label: string;
  fields: readonly string[];      // 引用 ListFieldSchema.key；正式类型应收窄为字段 key 联合类型
  keyword?: {
    queryKey: keyof Query;
    placeholder?: string;
    matchDescription?: string;
  };
  columns?: { default: number; breakpoints?: Record<string, number> };
  applyMode?: 'submit' | 'change';
  showApply?: boolean;
  showReset?: boolean;
  showCancel?: boolean;
  resetTo?: 'empty' | 'initialValues';
  initialValues?: Partial<Query>;
  hideWhenNoFields?: boolean;
};

type TableSchema<Row> = {
  density?: 'compact' | 'middle' | 'comfortable';
  rowIndex?: boolean;
  resizableColumns?: boolean;
  columnSettings?: boolean;
  columnState?: {
    orderable?: boolean;
    defaultOrder?: readonly string[];
    defaultVisibleKeys?: readonly string[];
    lockedKeys?: readonly string[];
  };
  defaultSort?: readonly {
    fieldKey: string;
    direction: 'ascend' | 'descend';
    priority?: number;
  }[];
  childrenColumnName?: string;
  rowReorder?: { enabled: boolean; handleColumnKey?: string };
  inlineEdit?: { mode: 'row' | 'cell'; editableFieldKeys?: readonly string[] };
  stickyHeader?: boolean;
  virtual?: boolean;
  bordered?: boolean;
  showHeader?: boolean;
  tableLayout?: 'auto' | 'fixed';
  scroll?: { x?: number | string; y?: number | string };
  rowClassName?: (row: Row, index: number) => string;
  onRow?: (row: Row, index: number) => Record<string, unknown>;
  expandable?: {
    expandedRowRender?: (row: Row, index: number) => React.ReactNode;
    rowExpandable?: (row: Row) => boolean;
  };
  summary?: (pageData: readonly Row[]) => React.ReactNode;
  empty?: EmptyStateSchema;
};

type PaginationSchema = {
  enabled: boolean;
  defaultPageSize?: number;
  pageSizeOptions?: readonly number[];
  position?: 'top' | 'bottom' | 'both';
  showSizeChanger?: boolean;
  showQuickJumper?: boolean;
  showTotal?: boolean;
  hideOnSinglePage?: boolean;
  summary?: React.ReactNode;
};

type SelectionSchema<Row> = {
  type?: 'checkbox' | 'radio';
  preserveSelectedRowKeys?: boolean;
  columnWidth?: number;
  getCheckboxProps?: (row: Row) => { disabled?: boolean; name?: string };
  batchActions?: readonly {
    key: string;
    actionKey: string;
    label: React.ReactNode;
    danger?: boolean;
  }[];
};

type ToolbarSchema = {
  primary?: { key: string; actionKey: string; label: React.ReactNode; disabled?: boolean };
  secondary?: readonly {
    key: string;
    actionKey: string;
    label: React.ReactNode;
    danger?: boolean;
  }[];
  overflow?: readonly {
    key: string;
    actionKey: string;
    label: React.ReactNode;
    danger?: boolean;
  }[];
};

type SavedViewsSchema = {
  enabled: boolean;
  // 默认快照不含 keyword；columns 包含顺序、显隐、宽度、锁定状态，pageSize 可选
  snapshot: readonly ('scope' | 'filters' | 'keyword' | 'sort' | 'columns' | 'density' | 'pageSize')[];
  maxVisible?: number;            // 默认 5；超出项进入视图选择器
  overflow?: 'menu' | 'select';
};

type EmptyStateSchema = {
  kind: 'no-data' | 'no-match' | 'not-configured' | 'filtered-or-empty' | 'custom';
  description?: React.ReactNode;
  actionKey?: string;             // 动作处理器由宿主注入
};
```

### 7.1 字段定义原则

- `key` 是持久字段身份；`dataIndex` 是数据路径；`queryKey` 是查询协议字段。三者不可混用。
- `title`/`label` 由字段的业务名称提供，`table` 与 `filter` 分别配置可见性和呈现，不通过 `hideInTable`/`hideInSearch` 的反向布尔组合表达所有情况。
- `valueType` 负责选择默认 AntD 控件或展示格式。业务字典可以由宿主给出 `options`，远程选项通过宿主注入的加载结果和 `onSearch` 回调提供，不由字段 schema 发起请求。
- `fieldProps` 只接受对应控件支持的公共属性；校验规则使用 AntD Form 公共 `Rule` 类型。禁止放入内部 class、私有 DOM 属性或依赖内部结构的 CSS 选择器。
- `custom` 必须显式提供 renderer，并应能说明其值、无障碍名称、错误呈现和窄屏行为；不作为逃避 schema 设计的默认路径。
- `transform` 只允许宿主代码回调；不在库内解析字符串函数或任意脚本。
- 时间区间等一个 UI 字段映射多个查询字段的行为必须在 schema 中明确 `queryKey` / transform，提交时生成稳定查询值。

## 8. FilterForm Schema

筛选表单是列表查询的字段呈现层，不拥有请求。表单支持 `inline` 快捷条件、`advanced` 高级条件两种布局，同一字段可只出现在其中一种，也可以在两处以相同 `key` 复用。

`FilterFormSchema.fields` 通过 key 引用统一 `ListSchema.fields[].key`；字段类型、label、查询映射、选项和规则只维护一次。正式实现应通过 TypeScript 泛型将 key 限制为 schema 中已经定义的字段联合类型。

交互契约：

1. `inline` 只承载少数高频条件；空间不足时统一折叠为“展开筛选”，不得裁切控件或在工具栏远处新建独立筛选区。
2. `advanced` 由工作台统一打开 Drawer 或其确定的覆盖层；字段和查询状态来自 schema/controller。
3. `hybrid` 用快捷字段筛选常用条件，高级区承载其余条件；重复字段共享 key 和生效状态。
4. `submit` 模式必须有明确“查询”操作；`change` 仅用于低成本、单值条件，并按固定节流策略提交。日期区间、多字段联动默认 `submit`。
5. 表单项必须有可见标签；placeholder 仅作示例，不替代 label。错误信息关联对应字段，提交失败反馈在表单附近可见。
6. “清空草稿”“恢复初始值”“应用查询”是不同动作，不混成一个不确定的“重置”。

## 9. 行操作 schema（含审计要求）

操作列配置是本方案的 P0 核心。固件 / App 发布列表审计发现：宿主页面现在按状态直接拼 JSX；当前 Sunxu `RowActions` 将动作全部塞进菜单，会让常用动作多一次点击。新契约必须允许**每个动作分别指定行内、更多菜单或自动收纳**。

### 9.1 操作项契约

```ts
type RowActionItem = {
  key: string;
  actionKey: string;              // 稳定事件名；宿主通过 onRowAction 处理副作用
  label: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'default' | 'danger';
  placement?: 'inline' | 'overflow' | 'auto';
  priority?: number;              // auto 收纳时，数值高的优先留在行内
  visible?: boolean;              // 宿主已计算的呈现结果；不传权限规则/表达式
  disabled?: boolean;             // 宿主已计算的可执行状态
  disabledReason?: React.ReactNode;
  group?: string;
};

type RowActionsSchema<Row> = {
  getActions: (row: Row) => readonly RowActionItem[];
  maxInline?: number;             // 默认 2；只约束 placement=auto
  overflowLabel?: string;         // 默认“更多操作”
  columnWidth?: number | 'auto';
  headerLabel?: string;
};
```

### 9.2 呈现决策

- `placement: 'inline'` 明确要求保留行内；`'overflow'` 明确进入更多；`'auto'` 由组件结合优先级和可用宽度收纳。
- 未指定 `placement` 时，按 `auto` 处理。默认先保留高频、低风险操作；低优先级和危险动作默认放入菜单。业务可显式指定例外，并由宿主审查其必要性。
- `maxInline` 只约束 `auto` 项，不覆盖明确的 inline/overflow。窄屏或操作列宽度不足时，组件只能把 `auto` 项移入菜单；不得丢弃动作。
- 行内常规操作统一使用轻量文本/链接样式，行内不渲染高强调的 `primary` 按钮。页面结果区可以有一个主 CTA；行级发布、启用等状态动作使用次级强调。
- 危险或低频操作优先进入菜单，并由宿主按业务风险决定确认流程。共享组件仅呈现 `danger`、`disabled` 和可选原因，不生成权限判断、确认文案、API 或成功/失败消息。
- `visible` 是宿主预计算的布尔结果，组件只决定是否渲染。不可在 schema 中写 `visibleIf`、角色名、权限码或状态机条件。隐去按钮不构成服务端授权。
- 当所有动作因宿主规则不可见时，不显示空操作列或空的“更多”按钮。
- 菜单需支持键盘打开、方向键导航、Escape 关闭；图标触发器有可访问名称；同一行多个次级动作保持稳定顺序。

### 9.3 固件列表映射示例

| 动作 | 建议位置 | 呈现层级 | 业务所有者 |
|---|---|---|---|
| 上传固件 | 结果区紧邻工具栏 | 页面唯一主 CTA | 宿主 |
| 编辑版本 | 行内 | 轻量操作 | 宿主按状态提供 |
| 按版本查看更新记录 | 行内 | 与“编辑”同级轻量操作 | 宿主 |
| 发布 | 行内优先或 `auto` | 次级强调，不用 primary | 宿主按草稿状态提供 |
| 停用 | 更多菜单 | 危险操作；宿主确认 | 宿主按发布状态提供 |
| 重新启用 | 行内优先或 `auto` | 次级强调，不用 primary | 宿主按停用状态提供 |
| 按设备查看更新记录 | 更多或当前版本详情入口 | 低频辅助操作 | 宿主 |

不合并“上传”和“发布”；也不将发布成功、设备下载成功、设备安装成功合并为同一状态。该审计还指出当前 Air8000 固件结果上报链路与更新记录页面之间存在闭环证据缺口；列表 schema 只能保留查看入口，不能替代业务链路修复。

审计还记录了 `core_delta` 可从管理端上传、而当前设备 OTA 查询固定选取 `SCRIPT_FULL` 的消费范围差异。列表配置应完整保留包类型、基线版本等业务字段，不替业务擅自隐藏差分包能力；该差异应由固件 / 后端业务闭环另行确认。

对照：[MUI X 行操作 `showInMenu`](https://mui.com/x/react-data-grid/column-definition/) 支持逐项混排；[Carbon 数据表指南](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines)建议将低频或破坏性操作收纳到溢出菜单。这些依据支持按语义分层，不支持把所有动作统一隐藏。

## 10. Schema 页面示意

下面表示目标使用方式。具体属性名和泛型签名须在实施前冻结，不能当作已经发布的 API。

```tsx
const releaseListSchema: ListSchema<FirmwareRelease, ReleaseQuery> = {
  id: 'firmware-releases',
  layout: 'page',
  rowKey: 'id',
  fields: [
    {
      key: 'version',
      dataIndex: 'version',
      title: '版本号',
      valueType: 'text',
      table: { width: 140, fixed: 'start', sortable: 'remote' },
      filter: { visible: true, mode: 'advanced', queryKey: 'version' },
    },
    {
      key: 'packageType',
      dataIndex: 'packageType',
      title: '包类型',
      valueType: 'select',
      table: { width: 130, filterable: 'remote' },
      filter: {
        visible: true,
        mode: 'quick',
        frequency: 'high',
        queryKey: 'packageType',
        options: packageTypeOptions,
      },
    },
    {
      key: 'createdAt',
      dataIndex: 'createdAt',
      title: '创建时间',
      valueType: 'dateTime',
      table: { width: 180, sortable: 'remote' },
      filter: {
        visible: true,
        mode: 'advanced',
        frequency: 'medium',
        queryKey: 'createdAtRange',
        valueType: 'dateTimeRange',
      },
    },
  ],
  query: {
    mode: 'hybrid',
    label: '固件版本筛选',
    fields: ['packageType', 'version', 'createdAt'],
    keyword: {
      queryKey: 'keyword',
      placeholder: '搜索版本号、更新说明',
      matchDescription: '匹配版本号和更新说明',
    },
    applyMode: 'submit',
    resetTo: 'initialValues',
  },
  table: {
    density: 'compact',
    resizableColumns: true,
    columnSettings: true,
    rowIndex: true,
    empty: { kind: 'filtered-or-empty' },
  },
  pagination: { enabled: true, defaultPageSize: 20, pageSizeOptions: [10, 20, 50, 100] },
  views: {
    enabled: true,
    snapshot: ['scope', 'filters', 'sort', 'columns', 'density'],
    maxVisible: 5,
    overflow: 'menu',
  },
  toolbar: {
    primary: { key: 'upload', actionKey: 'upload', label: '上传固件' },
    secondary: [
      { key: 'refresh', actionKey: 'refresh', label: '刷新' },
      { key: 'export', actionKey: 'export', label: '导出' },
    ],
  },
  rowActions: {
    maxInline: 2,
    getActions: (row) => actionsForRelease(row),
  },
};

<CrudListWorkbench
  schema={releaseListSchema}
  dataSource={rows}
  loading={loading}
  total={total}
  queryState={queryState}
  onQueryApply={applyQuery}
  onPageChange={changePage}
  onSortChange={changeSort}
  onRowAction={handleReleaseAction}
  onToolbarAction={handleToolbarAction}
/>
```

为避免 schema 定义与运行时状态重复，正式 API 应选定一种注入方式：可以像示例这样以受控 props 传状态，也可以提供 `controller` 对象；不能同时允许 `pagination.current`、`queryState.page`、`tableProps.pagination` 三处成为可变权威。

## 11. 交互原型（文本）

### 列表首屏 / 桌面

```text
┌────────────────────────────────────────────────────────────────────┐
│ 范围 Tab / 状态筛选 / [全部] [待发布] [我的默认] [更多视图 ▾] [保存] │
├────────────────────────────────────────────────────────────────────┤
│ [搜索版本号、更新说明……] [包类型 ▾] [更多筛选 2] [查询] [重置] [上传]│
│ 已生效条件：包类型=全量   ×   版本=2.1.0   ×   清空                  │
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
│ [重置]              [取消] [查询]│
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

| 现有能力 | Schema 目标 | 迁移策略 |
|---|---|---|
| `CrudListWorkbench.tableProps.columns` | `schema.fields + schema.table` | 新页面用 schema；旧列先通过 adapter 转换，发现无法无损转换的能力后再补字段 |
| `proTableSearch` | `schema.query` / `FilterFormSchema` | 按字段和查询映射迁移；旧入口保留到消费页清零 |
| `advancedFilters.children` | `schema.query.mode='advanced'` | 常用控件先迁 schema；复杂自定义筛选继续插槽并需登记原因 |
| `quickFilters` / `statusFilters` / `primaryTabs` / `facetSidebar` | `schema.scopes` / `schema.filters` | 先规范数据和边界，再收拢到配置，不允许多套状态并行 |
| `ResizableProTable` / `ResizableTable` | `schema.table` 能力 + AntD Table renderer | 列宽、持久化、排序、行号、汇总等逐项迁移；禁止一次切换全部消费页面 |
| `RowActions` | `RowActionsSchema` 混合呈现契约 | 新增 inline / overflow / auto 能力；旧调用默认全部菜单，保证既有 API 不发生静默外观变化 |
| `SavedViewBar` | `schema.views` + 受控 view controller | 保留组件操作契约，新增明确 schema 快照字段白名单 |
| `renderTable` / `results` | `schema.renderer` 扩展插槽 | 保留异常/业务卡片接入；宿主仍不得另造标题、筛选或工具栏 |

### 13.1 对 MES 基线的迁移要求

- 先把 MES 常见表格 props、`ResizableProTable` 的扩展项和现有查询字段做机器可读盘点，建立“字段 / 当前来源 / schema 映射 / 例外”清单。
- 对每个现有参数标记：一对一映射、需业务确认、由 Sunxu 默认吸收、保留适配器、明确淘汰。不能因新 schema 覆盖常见列表就假定财务、明细、树表等例外也覆盖。
- 首批试点选含服务端分页、筛选、列宽、行操作和保存视图的真实复杂列表；至少覆盖一个普通 CRUD 列表和一个具有行状态动作的发布列表。
- 保留 `tableProps` / `renderTable` 的旧入口和发布版本兼容；只有迁移覆盖率、视觉验收和消费端升级完成后才移除旧入口或 Pro Components 依赖。

## 14. 实施阶段与验收门槛

### 阶段 0：冻结契约和核对用量

- 明确新 schema 的权威、目录位置、命名、公开 API 和与旧 ProTable API 的兼容策略。
- 把本文配置矩阵逐项补充基线 MES 用量及真实页面例子，形成 P0/P1/P2 决策表。
- 同步架构规范，解决“Pro Components 持有工作台模板”与“新 renderer 使用 AntD 基础组件”的冲突。

**门槛：** 所有 P0 项均有字段、状态拥有者、桌面/窄屏呈现和兼容策略；不存在无主状态或重复权威。

### 阶段 1：字段 + FilterForm + AntD Table 最小闭环

- 完成 `ListFieldSchema`、`FilterFormSchema`、受控查询/排序/分页和 AntD Table 适配。
- 完成列排序/筛选事件映射、loading/error/empty 状态、查询草稿/提交/重置语义。
- 在目录 examples 建立真实可运行目录页；文档展示使用方式和状态。

**门槛：** 普通 CRUD 列表、快速筛选、组合高级筛选、服务端排序/分页、窄屏行为均可运行。

### 阶段 2：列表操作与列状态

- 完成行操作混排、批量选择/批量动作、工具栏动作、列宽/显隐/顺序、密度和分页摘要。
- 复用当前 `SavedViewBar` 思路，定义视图快照字段白名单和宿主持久化边界。

**门槛：** 通过审计里的固件/App 发布操作案例；每个动作均可到达，危险动作无误入；权限隐藏与服务端拒绝场景明确。

### 阶段 3：复杂表格与迁移

- 逐项接入树数据、展开详情、汇总、虚拟列表、导出布局、视口 fill 和领域适配器。
- 按 MES 页面清单逐类替换，记录无法 schema 化的业务例外。

**门槛：** 无未解释的字段/交互缺失；旧入口消费完成；版本、peer 依赖、迁移文档与消费端同步。

### UI 交付硬门禁

对真实路由至少检查 1440×900 桌面和 390×844 窄屏；覆盖初次加载、查询无结果、错误或重试、已选择、操作菜单打开、筛选抽屉打开等相关状态。留存截图、DOM 几何和溢出数据；检查焦点、键盘、筛选标签、操作列宽及结果区邻接关系。尚未实现/未实际渲染的项目标为 **UNVERIFIED**，不能把方案文档写成已验收功能。

## 15. 文档与公开 API 同步清单

开始实现时至少更新：

1. `design-system/sunxu-web/MASTER.md`：AntD primitives 与 Pro Components 的职责边界、新列表首屏和响应式规则。
2. `docs/component-contracts.md`：schema、字段、状态、布局、表单、行操作、无障碍、组合和兼容策略。
3. `docs/component-usage-policy.md`：新列表和现有例外的必用映射。
4. `docs/component-inventory.md`：来源能力映射到 AntD 基础组件和 Sunxu 复合层。
5. `docs/migration-record.md`：从 ProTable/ProForm 的借鉴点与实现差异证据。
6. `docs/dependencies.md`、根 `package.json` 和 `src/upstream.ts`：只有在代码和公开出口确已不需要 Pro Components 后才能调整 peer 依赖。
7. `examples/catalog/**`：普通列表、复杂筛选、混合行操作、列设置、状态示例和移动窄屏示例。

## 16. 证据与待核实项

### 本方案依据

- 当前列表实现与组件约定：[CrudListWorkbench](../src/components/CrudListWorkbench.tsx)、[RowActions](../src/components/RowActions.tsx)、[ResizableProTable](../src/business/domains/shared/ResizableTable.tsx)、[SavedViewBar](../src/components/SavedViewBar.tsx)、[组件契约](component-contracts.md)、[组件使用规范](component-usage-policy.md)、[CRUD Workbench 审计](ux-audit-protable-crud-workbench-2026-11-10.md)。
- 表格消费基线：[MES 组件用量快照](migrations/mes-admin-component-usage-2026-11-19.json)。快照记录基线仓与扫描范围；实际迁移时需要重新核对新增页面和当前分支差异。
- 行操作业务审计：[固件版本列表操作列与上下游业务审查](../../dongjian/ux-audit-operation-column-2026-11-28.md)。该审计文件位于工作区相邻的 `dongjian` 工程；方案保留了审计列出的上传、编辑、发布、停用/重新启用、按版本查看记录和按设备查看记录等入口。
- 上游交互能力：[Pro Components SchemaForm](https://procomponents.ant.design/en-US/components/schema-form/)、[ProTable 指南](https://github.com/ant-design/pro-components/blob/master/guidelines/components/pro-table.md)、[Ant Design Table API](https://ant.design/components/table/?locale=en-US)、[MUI X 行操作](https://mui.com/x/react-data-grid/column-definition/)、[Carbon 数据表指南](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines)。

### 实施前需确认的技术细节

- AntD 6 `Table` 对树形数据、固定列、虚拟滚动、展开行和受控筛选的组合限制；每种组合应有例子，不只列出属性。
- schema 的远程候选项如何接受宿主数据、搜索文本和 loading/error 状态；不得把 `request` 当作组件内可任意触发的接口。
- 保存视图是否要包含列宽、密度、表头筛选和页大小；默认排除临时关键词、当前页码与勾选行。
- 跨页选择和服务端全选的后端语义；不能只靠浏览器已有的 row keys 代表全量查询结果。
- Pro Components 是否仍作为其他表单/卡片/旧列表能力依赖；依赖删除必须由实际 import 和发布包证据驱动。
- 操作列自动收纳的最大宽度、自动项优先规则及紧窄视口阈值；由真实渲染和操作频率审查后定值，不在方案阶段伪称完成。

**UI verification：UNVERIFIED** —— 本文是设计方案，没有新增运行时组件或路由；筛选、表格、保存视图和行操作的最终外观仍需在真实目录路由、桌面/窄屏与状态下完成渲染和验收。
