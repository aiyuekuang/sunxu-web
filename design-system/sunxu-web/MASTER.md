# Sunxu Web Design System

> 本文件是 Sunxu Web 设计规范的唯一权威正文，也是 UI 设计工具读取的 Master。[`docs/design-system.md`](../../docs/design-system.md) 只提供导航，不重复维护规则。组件 API、迁移映射和依赖版本分别以 [`docs/component-contracts.md`](../../docs/component-contracts.md)、[`docs/component-inventory.md`](../../docs/component-inventory.md) 和 [`docs/dependencies.md`](../../docs/dependencies.md) 为准。

**产品：** 榫序 Web / Sunxu Web  
**用途：** React Web / PC 管理端共享组件库与可运行文档目录  
**维护日期：** 2026-11-10

## 目标和首屏任务

前端开发者和组件库维护者在目录中定位规范组件，理解其 API/状态/边界，并判断应直接用 Ant Design、Pro Components 还是 Sunxu Web 薄封装。目录预览必须真实运行；组件映射必须明确上游权威和宿主职责。

目录首屏组成：

```text
顶部品牌/搜索/主题/窄屏导航入口（56px）
└─ 工作区
   ├─ 桌面分类导航（224px；窄屏收进抽屉）
   └─ 内容面板（四侧保留可见 workspace frame）
      ├─ 当前规范/分类标题
      ├─ 组件搜索结果或最相关预览
      └─ API、状态和宿主组合边界
```

搜索和分类切换优先，目录内容不以营销型 Hero、虚构指标或纯装饰卡片占首屏空间。桌面外框间距 24px；窄屏 16px。

## 上游与组件层级

- Ant Design 6.7.0 拥有基础控件、样式与交互状态。
- `@ant-design/pro-components` 3.1.15-9 beta 提供 ProTable / ProForm / ProCard 等较高层组合。
- Sunxu Web 只拥有自己的设计 token、页面容器邻接关系、固定操作区、身份摘要和必要语义 wrapper。
- 宿主拥有数据请求、业务状态、路由、授权结果、领域文案和副作用。
- 上游组件具备相同职责时，遵循其公开 API、交互状态和无障碍约定直接使用；不得复制 Button、Input、Select、Modal、Drawer 或 Table 的实现。
- 组件按原子、通用复合、业务复合分层，并按稳定职责和业务领域组织，不按宿主产品划分互斥的组件层。单个组件不足以满足场景时，优先组合下层组件；可复用的业务任务由组件库提供业务复合组件，供所有接入项目复用同一实现和契约。
- 复合组件通过边界明确的 props、插槽、回调和语义变体承接真实场景差异，沿用子组件契约；不得为每个场景复制近似组件，也不得暴露无关内部实现来换取表面灵活。
- `src/business/**` 按业务领域维护业务复合组件，`sunxu-web/business` 是其权威公开入口。旧 `src/mes/index.ts` 与 `sunxu-web/mes` 仅保留为迁移兼容转发层；消费端迁移完成后删除旧入口。

## 语义颜色

保留 Sunxu 当前绿色品牌语义；本地检索到的靛蓝/橙配色没有匹配既有品牌事实，因此不采纳。

| Role | Light | Dark | Token |
|---|---|---|---|
| Primary | `#007D35` | `#1F7A45` | `colorPrimary` |
| Primary surface | `#E6F7EC` | `#10271A` | `--sxw-primary-surface` |
| Workspace | `#F5F6F8` | `#0F0F0F` | `colorBgLayout` |
| Surface | `#FFFFFF` | `#1C1C1E` | `colorBgContainer` |
| Text | `#1A1A1A` | `#F5F5F5` | `colorText` |
| Text secondary | `#666666` | `#ABABAB` | `colorTextSecondary` |
| Border | `#EBEBEB` | `#2C2C2E` | `colorBorderSecondary` |
| Success | `#00B578` | `#00D68F` | `colorSuccess` |
| Warning | `#FF8F1F` | `#FFAA00` | `colorWarning` |
| Error | `#FF3141` | `#FF4D4F` | `colorError` |
| Info | `#1677FF` | `#4096FF` | `colorInfo` |

日夜配色通过 AntD ConfigProvider 的官方算法应用。状态不能只用颜色表达；浅灰字只用于 disabled 或非关键信息。

## 排版、间距和几何

- 系统 UI 字体栈，中文使用平台现有字体；不强制远程字体下载。
- 正文 14px；说明 12–13px；页面标题 24px / 32px line height。
- 间距基准 `4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48px`。
- 标准控件 36px 高；紧凑 32px；舒适 40px。
- `SunxuWebProvider.componentSize` 是应用级默认尺寸的唯一入口，缺省 `middle` 以兼容既有宿主；高频、数据密集的管理端可以在应用根 Provider 显式设为 `small`。页面只对有明确可读性或任务需要的控件使用具名尺寸覆盖，不重复设置整页尺寸。
- 最低 Web pointer target 24×24 CSS px；图标大小与按钮命中尺寸分离。
- 能由常用图标清楚表达的低风险工具栏动作只显示图标，动作名称放在 Tooltip 与 `aria-label`；含义不清或风险较高的动作只显示文字。
- 图标动作不显示按钮边框、底色或阴影；hover/pressed 只改变图标颜色，键盘 `focus-visible` 保留清晰焦点环。父布局负责动作间距。
- 触屏图标按钮命中区域至少 44×44 CSS px；桌面至少 24×24 CSS px。
- 圆角 `4 / 6 / 10 / 14px`；边线 1px；交互动效 `150 / 220 / 300ms`。
- 父布局拥有组件间 gap，组件只拥有内部 padding。
- 一个页面只能有一个工作区外框所有者：`SunxuWebProvider.workspaceFrame="container"` 时由 Sunxu 页面容器应用 `--sxw-workspace-gutter`（桌面 24 px / 窄屏 16 px）；`"host"` 时由宿主 shell 提供外框，页面容器不得重复添加工作区外框。独立绘制内容面的页面级复合组件仍按自身契约保留内部 padding；外框与内容面内边距是两层不同职责。
- `ListScreenContainer` 默认使用 `colorBgContainer` 绘制列表内容面（浅色主题为白色）并提供左右内距。外框由宿主提供时，首行工具栏及其前方的纯操作页头使用标准顶部内距（`--ant-padding-sm`，默认 12px）。父级已拥有内容内距或页面明确需要全宽时，可用 `inlineInset={false}` 关闭。语义标题默认隐藏视觉呈现，页面需要独立标题时用 `titleVisuallyHidden={false}`。工作区背景由宿主或外框提供，调用方可通过 `style` 覆盖内容面颜色。
- 页面级 `ProTableSun` 绘制内容面并使用 `--sxw-page-surface-inset` 作为内容内边距（未设置时回退到 `--sxw-workspace-gutter`）；`layout="embedded"` 继承父级内容面，不绘制自己的内容面或内边距。
- 页面内嵌列表使用 `layout="embedded"` / `frame="none"`，不重复页面外框和页头。
- 单列表视口页使用 `ListSchema.height="fill"`：表头和分页保持可见，表格体内部滚动；长页面不得开启 `fill`。
- 工作区背景和内容面板分离时，边框或背景框在四侧都要保持可见；不要让面板隐去本应表达层级的背景。

## 页面结构

- 复合视图栏中的标签与管理操作共用同一条底部分隔线；同一行时标签导航和操作控件对齐到底边，不由子控件各自截断基线。
- 列表级新建、刷新、导入、筛选、工作模式切换和批量操作放在所属结果区的工具栏。
- 跨多个结果区的页级工具放在 `PageHeader` 的操作位置，共用筛选紧随其后。只有页级工具时，保留已有语义标题，操作行紧凑并沿行内末端对齐。
- 标准列表依次显示主分类范围（如有）、已保存视图栏、结果工具栏和结果。结果工具栏左侧按关键词、状态 Tab、快捷条件排列，列表操作靠右。桌面空间足够时同排，窄容器内允许成组换行；超出快捷容量的字段进入筛选抽屉，状态 Tab 保持可直接切换。
- **列表工作模式切换**：在同一个列表工作区切换少量互斥的业务模式时，统一使用分段控件，放在结果工具栏右侧，位于新增、导出、刷新等列表操作之前。适用于记录粒度改变（如「单据／明细」），或业务类型变化会改变筛选中的业务对象、字段或可用操作（如「收款／付款」）。桌面宽度足够时与搜索、状态筛选同行，窄容器内按工具栏顺序成组换行。每个模式维度只提供一个入口。仅用于缩小结果的分类、状态和普通字段沿用各自的列表筛选规则。
- 标准 CRUD 列表使用 `ProTableSun` 的 schema 固化查询、列、分页、选择和操作布局，由 Ant Design `Form` / `Table` 等基础控件渲染；业务数据、服务与权限结果由宿主提供。其他专用表格可以按场景直接使用 ProTable。
- 页面标题只识别当前任务；导航、Tab 或相邻筛选已说明的上下文不再用标题重复。
- 筛选、分页和选择状态遵守宿主 API 契约；加载、空、错误、成功或过期状态在影响用户决策时明确呈现。
- 卡片只承载可辨认的信息组或独立任务，不给所有控件额外套一层卡片。
- 表单正文单独滚动；保存/取消固定在底部操作区，不放入标题区或滚动内容。
- 字段按填写逻辑分组，校验规则与接口契约一致；错误显示在用户能理解和修复的位置。
- 短小且独立的新增/编辑使用 Modal；需保留列表上下文或承载较长滚动内容时使用 Drawer；多步或需要完整工作区时才使用独立页面。
- 详情容器按任务信息分组，底部操作独立于详情滚动区域。
- 标题/副标题/提示逐条提供任务价值；不重复当前导航已经明确的上下文。

## Responsive

| Effective width | Rule |
|---:|---|
| ≥ 1280px | 224px 分类导航 + 单内容主列 |
| 768–1279px | 208px 导航；内容减小 padding，必要时预览和 API 纵向排列 |
| < 768px | 导航进入 Drawer；外框 16px；工具栏换行；表格在结果面板局部滚动 |

Responsive 由有效可用宽度决定；不可隐藏核心信息，也不允许页面整体横向溢出。

## 状态与可访问性

- 交互模式遵循 AntD 的焦点、键盘、disabled、loading 和 overlay 契约。
- 图标按钮提供 `aria-label`；装饰图标从无障碍树隐藏。
- 纯图标按钮的 Tooltip 和 `aria-label` 使用当前动作名称；状态切换后名称、图标和动作保持同步。
- 重要规则和风险不只放在 Tooltip 中；必要提示贴近对象，并支持键盘和辅助技术访问。
- 状态同时用文字、图标、结构或位置传达。
- 深色模式独立验收文本、边界、输入态、弹层和状态色对比度。
- 尊重 `prefers-reduced-motion`；关键任务不依赖 hover。
- 保留 AntD 原生焦点、禁用、加载和弹层行为；不用通用 CSS 选择器覆盖其内部状态。
- 新组件有职责、API、状态、token、响应式、a11y、组合边界和运行证据记录。

## 版本基线

| Package | Version | Channel |
|---|---:|---|
| React / React DOM | 19.3.1 | latest |
| Ant Design | 6.7.0 | latest stable |
| Pro Components | 3.1.15-9 | beta, AntD 6 compatible |
| Ant Design Icons | 6.3.4 | latest |
| TypeScript | 7.0.2 | latest |
| Vite | 8.3.7 | latest |

升级前查询 registry 最新版本及 peerDependencies；Pro Components 3 当前为 beta，版本变化需在 `docs/dependencies.md` 记录兼容证据。详见 [`docs/dependencies.md`](../../docs/dependencies.md)。
