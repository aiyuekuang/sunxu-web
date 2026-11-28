# ProTableSun 列与汇总 API 验收

验收目录根路由 Catalog `/` 中的“CRUD 列表工作台”。工作目标是让宿主通过 `ListSchema` 描述列、分组、显示、偏好、密度、sticky 和摘要；服务与持久化仍由宿主注入。本次只验证 Sunxu Web 组件库的公开契约和目录运行时，不表示 MES 已接入。

## 设计 → 公开类型 → 运行时 → 证据

| 能力 | 设计决策 | 公开 API | 运行时结果 | 证据 |
|---|---|---|---|---|
| 字段格式与 renderer | 缺失值展示空文本；金额/数值保留数值语义；特殊单元格只填内容，不接管表格布局。 | `CellDisplayKind`、`CellDisplayFormat<Row>`、`ListFieldTableSchema.rendererKey`、`ListRendererRegistry.cells` | `null` 和空白价格显示 `—`；金额 `0` 显示 `¥0.00`。renderer 收到 `{ value, row, index }`，返回产品名称、行 key `p-001`、索引 `0`。 | [复杂列表](./desktop-complex-1440x900.png)、[零值](./desktop-zero-is-valid.png)、[`browser-observations.json`](./browser-observations.json) |
| 列分组与排序 | 分组只声明成员；组位置由当前有效顺序中首个可见成员决定，组内按有效顺序排列。列展示排序与远程 `sortPriority` 是独立状态。 | `TableSchema.columnGroups`、`ListFieldTableSchema.sortable/sortPriority/sortKey` | 拖动列设置顺序后，组头为“产品识别 → 参考售价 → 产品属性”，组内字段按新顺序排列。已有重复 priority 和排序优先级修复未重写。 | [列设置](./desktop-column-settings-edited.png)、[`browser-observations.json`](./browser-observations.json) |
| 单列排序与视图规范化 | 默认维持多列；只接收单个 `orderBy/orderDir` 的宿主可声明 `sortMode: 'single'`。加载已有多列视图时保留最高优先级，点击新列时清除旧列。 | `TableSchema.sortMode/defaultSort`、字段 `sortPriority` | Catalog 将含编码升序与价格降序的测试视图规范为仅价格降序；点击状态列后只提交状态升序，表头箭头方向一致；保存时宿主收到一个排序项。 | [`single-sort-observations.json`](./single-sort-observations.json)、[单列排序桌面状态](./single-sort-1440x900.png) |
| 显隐、顺序、宽度、固定与锁定 | 视图快照优先于宿主偏好，偏好优先于 schema 默认；locked 由 schema 决定。未锁定的 `fixed: false` 显式取消 schema 固定。 | `ListPreferenceState.columns`、`SavedViewSnapshot.columns`、`TableSchema.columnState`、`ListFieldTableSchema.width/minWidth/maxWidth` | 产品编码取消固定后移除 AntD fixed class；产品名称的显隐/移动/固定控件禁用。widthless 列可先由 Drawer 设宽，再由表头拖动；宿主 `fixed:false` 与 `width:220` 生效，改为 `230` 后跨布局 remount 保留。 | [编辑状态](./desktop-column-settings-edited.png)、[宿主偏好](./desktop-host-preferences-1440x900.png) |
| 视图重置 | 快照管理列和密度时可恢复当前视图初始状态；无 `preferences.onReset` 时也能清除视图局部覆盖。个人偏好存储仍由宿主负责清理。 | `SavedViewSnapshot.columns/density`、`ListPreferenceController.onReset?` | Catalog 不提供 `onReset`；编辑列固定与宽度后，恢复当前视图会还原 schema/视图快照默认值。 | [恢复视图](./desktop-column-settings-reset.png) |
| 密度 | 每个结果区只保留一个密度入口；列设置只负责列状态。 | `TableSchema.density`、`ListPreferenceState.density`、`ToolbarSchema.controls` | 工具栏有 1 个密度控件，设置 Drawer 没有密度单选项；桌面与窄屏相同。 | [桌面列设置](./desktop-column-settings-edited.png)、[手机列设置](./mobile-column-settings-390x844.png) |
| sticky 与填充布局 | `height='fill'` 的结果表体内部滚动；表头留在滚动区域顶部。 | `ListSchema.height`、`TableSchema.stickyHeader/scroll` | 表体 `scrollHeight=238`、`clientHeight=213`；滚到底后表头 top 变化 `0px`。 | [sticky 表格截图](./desktop-fill-sticky.png)、[`browser-observations.json`](./browser-observations.json) |
| 当前页和服务端摘要 | 当前页 `count` 统计 `valueKey` 非空值；`sum/min/max` 只处理有限数字，空值/空白/非有限值被忽略，零有效。筛选结果汇总只用服务端 `summary`，不以当前页推算。 | `SummarySchema.currentPage/result`、`SummaryField.valueKey/aggregate/format`、`ListRequestResult.summary` | 初始当前页售价合计 `¥14,340.00`、有售价 3、最低 `¥2,860.00`；筛选结果合计 `¥15,120.00`、有售价 5。将缺失价格改为 `0` 后当前页计数变 4、最低 `¥0.00`，服务端计数变 6。 | [复杂列表](./desktop-complex-1440x900.png)、[零值](./desktop-zero-is-valid.png) |
| 树形行默认展开 | 树节点结构由宿主提供；`defaultExpandAllRows` 是树行的初始状态，`expandable.rendererKey` 仍只用于详情行内容。异步首批树数据到达后初始化展开；之后刷新保留用户的展开/收起状态。 | `TableSchema.childrenColumnName/defaultExpandAllRows`、`TableSchema.expandable` | 250ms 异步首批请求后显示全部 3 个根节点和 9 个子行；手动收起“原材料产品”根节点，刷新后仍收起并隐藏其 2 个子行。 | [树形展开观察](./tree-expanded-observations.json)、[树形列表](./tree-expanded-1440x900.png) |
| 小屏列设置 | 设置面板留在结果区语境内，列表外层不产生横向溢出。 | `ColumnSettingsDrawer`；列项提供带列名的显隐、固定、宽度、上移/下移控件 | 390×844 Drawer 宽 390px；文档 `scrollWidth=clientWidth=390px`；锁定列不可改。 | [手机列表](./mobile-complex-390x844.png)、[手机列设置](./mobile-column-settings-390x844.png) |

## 浏览器矩阵

原有 8 个列与汇总状态已在隔离 v4 副本的 Catalog 根路由 `/` 验证；本轮树形异步状态和单列排序在主工作树同一路由完成。路由返回 HTTP 200，未发现运行时错误或 schema 诊断提示。

| 视口 / 状态 | 结果 |
|---|---|
| 1440×900：复杂列表、字段 renderer、当前页/服务端汇总 | PASS |
| 1440×900：列显隐/宽度/固定/顺序、锁定状态及实际拖动调宽 | PASS |
| 1440×900：无宿主 `onReset` 时恢复当前视图快照 | PASS |
| 1440×900：数值零显示及摘要计数 | PASS |
| 1440×900：fill 表体滚动、sticky 表头 | PASS |
| 390×844：复杂列表、表格内部横向滚动 | PASS |
| 390×844：列设置 Drawer | PASS |
| 1440×900：宿主固定/宽度偏好跨 remount 与 Drawer 保存 | PASS |
| 1440×900：树行初始全部展开，交互后可收起单个分支 | PASS |
| 1440×900：默认多列保持不变；单列视图归一、表头替换、保存快照 | PASS |

DOM 几何、截图 hash、表头分组顺序、列宽和 summary 文本记录于 [`browser-observations.json`](./browser-observations.json)、[`tree-expanded-observations.json`](./tree-expanded-observations.json) 与 [`ui-audit.json`](./ui-audit.json)。spacing audit 对桌面/手机页面边距、标题内容间距、列表工具栏/结果区间距测得四处间隔并通过验证。截图已按对应状态人工复核。

## 验证

- 库根导出 smoke — PASS：`require('sunxu-web')` 与浏览器 ESM bundler 均能读取 `ProTable` 和 `ProTableSun`；`ProTable` 与 `@ant-design/pro-components` 的 `ProTable` 是同一导出，且与 `ProTableSun` 身份不同。
- 直接 Node ESM 导入 — FAIL：`@ant-design/pro-components` 的依赖树引用 `antd/locale/zh_CN` 时缺少 Node 原生 ESM 所需扩展名；浏览器 bundler 的库根导入通过。这是本次已观察到的上游 Node 加载限制，未改动 ProTable 导出或依赖。
- `npm run typecheck` — PASS，主工作树源码。
- `npm run build` — PASS；library 与 Catalog 构建完成。Catalog 中 Three.js 有既有的大 chunk 警告。
- Playwright Catalog `/` — 10 个目标状态，包含树行异步首批数据展开、单列排序与保存快照、指针实际拖动列宽。
- `validate_spacing_audit.py ui-audit.json` — PASS，核对 4 处间距。
- 未运行完整仓库测试套件。

## 未验证范围

Catalog 使用确定性本地数据与内存偏好控制器，不覆盖生产宿主服务或真实持久化。键盘单独操作/屏幕阅读器、深色主题、其他浏览器及未列出的列分组/固定列交叉组合标记为 `UNVERIFIED`。实际拖动已在桌面验证；手机 Drawer 的拖动手势、浏览器缩放大字状态未验证。树行与详情行、固定列、虚拟化的交叉组合仍为 `UNVERIFIED`；导出不属于本域。
