# 基线 MES Admin 筛选专项盘点

范围为 `ProTableSun` 自己的列表筛选，以及独立于列表的页面、工作区和报表筛选。基线为 `mes-admin@e89dc51b`，组件库运行时为锁定的 `sunxu-web@478c28c`。本地 Sunxu Web 当前运行时源码与该锁定版本一致。

## ProTableSun 列表筛选

扫描 869 个已跟踪非生成、非测试的 JS/TS 源文件，检出 153 个文件中的 187 个 `ProTableSun` JSX 使用点。按 `rowKey`、`fields`、`query` 的对象形状识别出 157 处静态查询声明，按 `key`、`title`、`filter` 的对象形状检出 28 处 `custom` 字段声明。计数不展开工厂、动态字段和运行时分支，不能用于推断活动路由数。

单个列表的关键词、字段、状态范围、草稿与已应用查询继续集中在 `ListSchema.query`、字段 `filter` 和 `scopes`。标准候选使用 `optionSourceKey`，由列表原生接缝处理上下文、候选分页、迟到响应和重试。领域选择器和确有独立交互的筛选才考虑 `rendererKey`。[列表字段类型](../src/components/listSchema.types.ts#L159) [候选加载实现](../src/components/listSchema/FilterControl.tsx#L534)

| 处理顺序 | 静态发现 | 改造边界 |
| --- | --- | --- |
| 先修仓库与仓位联动 | 库存与流水的仓位来源读取仓库，但两个 `locationId` 字段都没有 `dependencies`。工作台只按显式依赖清理下游筛选值，库存提交还使用 `values.locationId`，因此当前路径允许换仓后沿用原仓位条件。[库存字段](../../mes-main/mes-admin/src/pages/warehouse/stock/index.tsx#L333) [库存候选](../../mes-main/mes-admin/src/pages/warehouse/stock/index.tsx#L647) [流水字段](../../mes-main/mes-admin/src/pages/warehouse/transactions/index.tsx#L344) [依赖清理实现](../src/components/listSchema/ProTableSun.tsx#L1953) | 在两个列表声明真实依赖，切换仓库时清仓位并刷新候选。兼顾流水[来源下钻固定仓优先](../../mes-main/mes-admin/src/pages/warehouse/transactions/index.tsx#L264)、清空后的权限和候选范围。该项使用现有库 API。 |
| 集中列表候选接线 | 库存、流水和批次重复把同一物料、客户服务转换为 `ListOption`。[库存](../../mes-main/mes-admin/src/pages/warehouse/stock/index.tsx#L624) [流水](../../mes-main/mes-admin/src/pages/warehouse/transactions/index.tsx#L218) [批次](../../mes-main/mes-admin/src/pages/warehouse/batches/index.tsx#L775) | 在 MES 以稳定语义共享候选适配，区分普通仓与全部仓，保留各页面字段 key、查询条件和 `signal` 链路。库已有通用 `select` 和远程候选能力。 |
| 集中复杂日期扩展 | 设备、计件排名、生产排名、质量、工时五个报表重复注册 `reportDateRange`。供应商绩效的 `evaluation-period` 也使用同一控件，但提交到不同字段。[共享控件](../../mes-main/mes-admin/src/pages/reports/listSchemaHelpers.tsx#L30) [工时接线](../../mes-main/mes-admin/src/pages/reports/worker-hours/index.tsx#L99) [供应商绩效](../../mes-main/mes-admin/src/pages/reports/supplier/index.tsx#L252) | 统一 MES 领域适配，参数化字段绑定和草稿同步，保留快捷范围立即查询、手工日期只改草稿。Sunxu 的 `ReportQuickRangeButtons` 缺少 `disabled` 输入，补齐后由适配传递禁用状态，与日期控件一起接收列表字段的标识/错误关联。[现有快捷按钮](../src/business/domains/shared/ReportQuickRangeButtons.tsx#L8) |
| 优先原生日期项 | 报废和临时工的自定义 renderer 主要负责日期选择器与字符串范围的转换，未在 renderer 里执行额外查询。[报废](../../mes-main/mes-admin/src/pages/production/scraps/index.tsx#L710) [临时工](../../mes-main/mes-admin/src/pages/production/temporary-workers/index.tsx#L339) | 对比内置 `dateRange`、现有业务日期预设、空值与格式，一致的场景切回原生字段。真实需要快捷即查、日期时间精度或领域选择的场景仍按各自契约。 |

## 独立筛选组件

当前基线检出一个 `PageFilterBar`，即人员报工与工时。另有三个 `QueryFilter`，分别是[盈利测算](../../mes-main/mes-admin/src/pages/finance/profitability-trial/index.tsx#L423)、[财务对账单](../../mes-main/mes-admin/src/pages/finance/statement/index.tsx#L389)和[SPC 分析](../../mes-main/mes-admin/src/pages/quality/spc/index.tsx#L845)。未检出 `FilterBar` 或 `DocumentFilterDrawer` 的直接 JSX 使用。手写独立筛选需依照数据消费者判断归属。

| 接入 | 适用边界 |
| --- | --- |
| `PageFilterBar` + `PageFilterSchema` | 多个视图共用、字段可由现有 `text`、单选、远程单选、日期范围表达。宿主控制值与提交时机，按需映射到列表 `fixedContext` 或宿主自行加载的结果，不把页面条件复制到各列表。 |
| `FilterBar` | 自行组合控件的独立筛选，只统一布局和同级操作区。草稿、校验、提交和重置语义由宿主负责。 |
| `QueryFilter` 或领域组合 | 现有独立筛选需要领域字段、按钮动作、依赖、多字段校验或专属查询时，复用已有查询表单或组合。MES 文档仍提及的 `DocumentFilterDrawer` 在锁定库版本已无公开实现，不能作为迁移入口。[MES 规则](../../mes-main/mes-admin/.claude/rules/common-components.md#L114) |

| 场景 | 静态核对与建议 |
| --- | --- |
| 人员报工与工时 | [现有入口](../../mes-main/mes-admin/src/pages/production/worker-tasks/index.tsx#L607)继续复用。员工用于两个视图，日期只在期间报工显示与传参，切换视图保留页面值。[两个 `fixedContext`](../../mes-main/mes-admin/src/pages/production/worker-tasks/index.tsx#L180) 核对员工候选的[请求顺序与加载态](../../mes-main/mes-admin/src/pages/production/worker-tasks/index.tsx#L161)，现有 `RemoteSelect` 防抖不会提供候选请求结果隔离。 |
| 生产工资 | 最小迁移试点。[现有日期与查询入口](../../mes-main/mes-admin/src/pages/finance/piecework/index.tsx#L547)同时驱动工资汇总和[工资结算单](../../mes-main/mes-admin/src/pages/finance/piecework/index.tsx#L700)。用 `PageFilterBar` 的日期范围和提交模式，保留查询按钮授权、默认期间、导出取已应用期间，结算单状态继续由自己的列表管理。切换前明确重置行为及金额显隐入口的位置。 |
| 生产分析和工单汇总 | [生产分析独立筛选](../../mes-main/mes-admin/src/pages/reports/production/index.tsx#L539)给指标及多个受控结果供数，适合优先复用 `FilterBar` 布局。保留外置快捷段、逾期选择和候选行为。[生产分析快捷周期](../../mes-main/mes-admin/src/pages/reports/production/index.tsx#L561)只更新草稿，[工单汇总快捷周期](../../mes-main/mes-admin/src/pages/reports/work-order-summary/index.tsx#L166)立即查询。 |
| 总账账簿与期间 | [账簿与期间](../../mes-main/mes-admin/src/pages/accounting/general-ledger/index.tsx#L851)已经跨视图保留，是独立筛选候选。实施前核对四个结果的字段归属、账簿变更时清期间、深链与查询行为。[库摘要表内建账簿与期间](../src/business/domains/accounting/AccountingLedgerComponents.tsx#L137)需要支持宿主接管该共用部分，避免页面和列表各控制一份。币别、凭证字和关键词按各视图原有口径。 |
| SPC 与财务独立报表 | [SPC 图表 QueryFilter](../../mes-main/mes-admin/src/pages/quality/spc/index.tsx#L845)使用物料、特征联动和必填，已应用的物料与特征还会进入[记录表请求](../../mes-main/mes-admin/src/pages/quality/spc/index.tsx#L1162)。只有确认图表和记录应共享同一分析上下文时，才提到独立共用入口。规格上下限继续属于图表。财务对账单保留[生成报表的独立表单、预填锁定和必填](../../mes-main/mes-admin/src/pages/finance/statement/index.tsx#L389)。[盈利测算](../../mes-main/mes-admin/src/pages/finance/profitability-trial/index.tsx#L423)的词和期间可作为单主表条件收口候选，迁移前对齐快捷提交、重置到当月、缺成本明细下钻和导出使用的查询快照。 |

## 组件侧首批改动

1. `ProTableSun` 保留原生列表筛选运行时。先用现有依赖和候选 API 修正 MES 接线，用报表日期验证复杂 renderer 的统一注册。只有首批真实调用需要时，才补类型化的 key 与 props 契约。关键词当前固定在结果工具栏，由 [`query.keyword`](../src/components/listSchema.types.ts#L365) 配置内容和宽度，组件类型已没有 `keyword.placement`。
2. `PageFilterBar` 和 `FilterBar` 分别保留受控 schema 与自由组合两个入口。两边复用基础控件与领域选择器，各自管理自己的查询边界。独立远程候选的取消、顺序、加载和错误由宿主管理。存在不可清字段或仅显示部分字段时，宿主用 `onReset` 定义保留和恢复规则。推广前校对默认日期清空的控件显示与回写判定，避免[省略 `allowClear` 时的语义差异](../src/components/PageFilterBar.tsx#L276)。
3. MES `@sunxu-use filters` [当前映射](../../mes-main/mes-admin/scripts/eslint-plugin-sunxu-web/index.mjs#L21)只识别 `FilterBar` 和 `QueryFilter`。推广独立 schema 筛选时补上 `PageFilterBar`，已有领域筛选仍按各自入口核对。

本轮只核对源码与契约。换仓清仓位、远程候选竞态、快捷提交、切换视图、重置和保存视图隔离需实施后单独验收。
