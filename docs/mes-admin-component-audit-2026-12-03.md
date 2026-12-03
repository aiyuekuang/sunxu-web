# 基线 MES Admin 组件盘点

盘点日期为 2026-12-03。基线是 `mes-main/mes-admin` 的 `main@e89dc51be01dba12675067f80c8034737e7a4629`，其 `package.json` 和锁文件固定 Sunxu Web `0.5.9@478c28c8ffe5e8403d349ee149c4f88cf23255e0`。两仓对应运行时源码已核对。静态调用位置见[基线清单 JSON](./migrations/mes-admin-component-inventory-2026-12-03.json)。

列表内筛选和独立筛选的归属、缺口及实施顺序见[筛选专项盘点](./mes-admin-filter-audit-2026-12-04.md)。

## 盘点范围与结论

| 范围 | 当前结果 |
| --- | --- |
| 已跟踪运行时源文件 | 869 个 JS/TS 源文件，其中 `src/pages` 下 310 个 TSX/JSX，`src/components` 下 41 个源文件 |
| 配置中的组件路由 | standalone 235 个、SaaS 237 个路由组件文件，合并后 237 个文件、240 个不同的路由与文件组合 |
| 组件调用 | 9,492 个静态调用位置，归并为 703 个来源与名称条目。其中 Sunxu 根出口 228、领域出口 250、跨域出口 1、MES 共享模块 30、页面模块 31、就地或上下文组件 151、外部包 12 |
| 组件定义 | 检出 411 个包含 JSX 或 React 元素调用的命名声明或默认函数，其中 366 个在页面目录、37 个在共享组件目录、8 个在其他宿主目录 |
| 配置扩展 | 855 个静态 `rendererKey` / `optionSourceKey` 名称条目。按来源和行号保留，尚未证明每条均参与运行 |

310 个页面目录 TSX/JSX 文件中有 279 个直接导入 Sunxu Web 运行时值。`ProTableSun` 在 153 个页面文件出现，包括使用同名 `FieldLabelWorkbench` 宿主适配的调用。`ModalForm` 出现在 91 个页面文件中。未检出 `SchemaForm` 的静态 JSX 或具名 `createElement` 调用。页面目录包含路由及其子组件，文件数与路由数分别统计。

**建议先做现有组件登记、宿主重复收口和关键契约修补。** 基线已经有列表、ProForm、详情、明细编辑和导入导出的共享实现。组件目录按稳定职责登记同一实现，后续只对真实调用缺口补具名适配或公开 props。业务按域推进，每一批用实际入口验证其依赖的共享能力。

## 首批实施清单

| 优先级 / 归属 | 已核实的调用与缺口 | 实施边界与验收条件 |
| --- | --- | --- |
| 首批 / 库与宿主导出接缝 | [MES 导出布局](../../mes-main/mes-admin/src/utils/table-export-layout.ts#L42)和[库导出布局](../src/business/table/exportLayout.ts#L42)文件的 SHA-256 相同，但各自维护模块内布局状态。[请求拦截器](../../mes-main/mes-admin/src/requestErrorConfig.ts#L155)读取 MES 副本，[宿主导出按钮](../../mes-main/mes-admin/src/components/enhanced/ExportButton.tsx#L38)显式桥接。另有库存和销售出库把 `all-exportable` 二次裁成可见列。见[库存声明](../../mes-main/mes-admin/src/pages/warehouse/stock/index.tsx#L577)、[库存回调](../../mes-main/mes-admin/src/pages/warehouse/stock/index.tsx#L755)、[销售出库声明](../../mes-main/mes-admin/src/pages/sales/deliveries/sale-delivery-list-schema.tsx#L1030)和[销售出库回调](../../mes-main/mes-admin/src/pages/sales/deliveries/index.tsx#L2739)。 | 按场景确认导出范围。标准列表以 `ProTableSun` 已按 scope 计算的快照为准，宿主只转成 API 列参数。旧专用表格复用[库已发布的布局能力](../src/business/domains/shared/table.ts#L25)，通过明确入口回填，保证显式列参数不会被另一份布局覆盖。验证隐藏列、受权限限制的列、当前查询与列顺序。已有静态差异，下载结果未验证。 |
| 首批 / 直接复用库，MES 保留请求 | [MES 仓位候选](../../mes-main/mes-admin/src/pages/warehouse/components/StockLocationSelectField.tsx#L38)和[库 helper](../src/business/domains/inventory/StockLocationSelectField.tsx#L74)分别实现仓位分布分支、关键词、可用量标签与启用仓位映射。生产入库的[列表](../../mes-main/mes-admin/src/pages/warehouse/production-receipts/index.tsx#L1677)和[表单](../../mes-main/mes-admin/src/pages/warehouse/production-receipts/index.tsx#L2106)已分别调用两套，库存台账和流水也复用宿主分支。 | 由库 helper 统一候选映射。MES 提供生成的服务、权限和请求上下文。核对按仓库、物料、批次、货主和可用量的过滤条件及仓库切换后的清空、回显、当前请求隔离。库存台账、流水与生产入库用同一映射。 |
| 首批 / 库公开动作契约 | [`DetailDocumentActions`](../src/business/domains/documents/DetailDocumentActions.tsx#L73)直显和菜单动作均丢弃回调 Promise，公开 props 缺少待处理状态入口。[凭证明细](../../mes-main/mes-admin/src/pages/accounting/vouchers/index.tsx#L831)实接[提交、审核、过账](../../mes-main/mes-admin/src/pages/accounting/vouchers/index.tsx#L242)，宿主当前没有待处理门控。 | 在库补统一的执行中禁用或受控待处理状态，首批在凭证明细接入。保留服务端动作清单、RBAC、业务确认、失败恢复与刷新。只开弹窗或导航的动作按既有交互处理。静态代码可见缺少重复触发保护，未验证真实写入结果。 |
| 首批 / 宿主归并 | [退料页](../../mes-main/mes-admin/src/pages/purchase/returns/index.tsx#L1021)和[已有能力 hook](../../mes-main/mes-admin/src/pages/purchase/returns/usePurchaseReturnModalCapabilities.tsx#L34)分别构造编辑和出库能力。该 hook 已被[采购入库明细台账](../../mes-main/mes-admin/src/pages/warehouse/receipts/usePurchaseReceiptDetailLedgerCapabilities.tsx#L345)消费。 | 退料页复用现成 hook。保留价格权限、只在适用编辑场景请求自定义行字段、原 DTO 映射和保存后刷新。库已有领域组件。 |
| 首批 / 共享库存预览边界 | [行内库存](../../mes-main/mes-admin/src/pages/warehouse/components/StockBalanceInlineCell.tsx#L29)被[采购入库](../../mes-main/mes-admin/src/pages/warehouse/receipts/index.tsx#L732)和[销售出库](../../mes-main/mes-admin/src/pages/sales/deliveries/index.tsx#L3427)共用，并使用库的库存快照类型。行内缓存未接上宿主 `requestContextKey`，请求送入需求量，缓存键和重新请求条件却省略它，存下的快照又包含用于判断缺口的结果。 | 先明确缓存的是可复用的库存数量，还是与某一行需求量绑定的预检结果。分别验证上下文变化、数量变化、迟到响应及账面和提示口径。对齐[库库存预览](../src/business/domains/inventory/StockBalancePreview.tsx#L55)的上下文契约后，再决定是否把行内呈现迁入库存领域。未验证租户切换时的运行表现。 |

## 可直接复用与后续批次

| 组件或场景 | 归类和处理 |
| --- | --- |
| 标准表单与字典字段 | [会计币别](../../mes-main/mes-admin/src/pages/accounting/currencies/index.tsx#L107)与[凭证字](../../mes-main/mes-admin/src/pages/accounting/voucher-words/index.tsx#L115)已共用维护模式。 [批次](../../mes-main/mes-admin/src/pages/warehouse/batches/index.tsx#L1525)与[FQC 规则](../../mes-main/mes-admin/src/pages/quality/fqc-rules/index.tsx#L517)复用同一物料字段。[ProForm 字典适配](../../mes-main/mes-admin/src/components/forms/DictionaryProFormSelect.tsx#L19)和[原生 Form 字典适配](../../mes-main/mes-admin/src/components/forms/DictionaryFormItem.tsx#L19)已调用 Sunxu 标准实现，保留 MES 字典、权限和配置入口。可直接作为项目目录首批。 |
| 仓库字段 | [生产入库](../../mes-main/mes-admin/src/pages/warehouse/production-receipts/index.tsx#L2079)、[委外入库](../../mes-main/mes-admin/src/pages/production/outsourcing-receipts/index.tsx#L1020)与[客供入库](../../mes-main/mes-admin/src/pages/warehouse/customer-inbound/index.tsx#L1852)都选择非线边仓。先比较[现有受控仓库选择器](../src/business/domains/inventory/WarehouseRemoteSelect.tsx#L12)的回显和表单绑定能力。出现稳定共用的配置入口、历史回填或异常反馈需求时，再补库存领域字段。各业务保留必填、清空、仓位依赖和预检。 |
| 缩略图与类型化注册 | [库存与批次现有适配](../../mes-main/mes-admin/src/utils/list-cell-columns.tsx#L37)已复用库组件，[线边库存](../../mes-main/mes-admin/src/pages/warehouse/line-side-stock/index.tsx#L1133)另行映射相同缩略图。可先收敛适配。类型化注册以此在 Catalog 做试点，再接 MES。保留 `thumbnail` 和 `thumbnailUrl` 原列 key、原图预览、缺图回退及行点击隔离。 |
| 报表日期 | 五个报表复用[同一控件](../../mes-main/mes-admin/src/pages/reports/listSchemaHelpers.tsx#L30)，各自重复注册 `reportDateRange`。MES 集中适配并保留手选更新草稿、快捷选择立即提交及工时等页面的日期同步。库侧[快捷按钮](../src/business/domains/shared/ReportQuickRangeButtons.tsx#L8)需支持禁用，列表适配保留 `id` 与错误关联。在开始移植前确认五个调用均遵循自身提交口径。 |
| 普通日期和金额显示 | 普通日期优先回到[原生日期格式](../src/components/listSchema/utils.tsx#L122)，对齐[现有分钟精度和缺值约定](../../mes-main/mes-admin/src/utils/format.ts#L59)，单独核对非法值回退与排序口径。金额已有 [`AmountText`](../src/business/domains/accounting/AmountText.tsx#L16)和 MES 的[脱敏列适配](../../mes-main/mes-admin/src/utils/list-cell-columns.tsx#L56)，后续再收敛重复回调。验收币种、精度、0、空值、掩码、列显隐与导出行为。 |
| 详情、行编辑、导入 | [详情壳](../../mes-main/mes-admin/src/components/shells/DetailPageShell.tsx#L233)已包装库内详情和审批能力，另用 `DetailPageState` 的页面按重试、返回和刷新边界复核接入。采购和销售共用 [`OrderItemEditor`](../../mes-main/mes-admin/src/pages/purchase/orders/index.tsx#L2992)，数量与字段交互按同一契约，采购阶梯价、采购单位和销售客户料号继续由业务配置。物料档案和质检模板共用[预览式导入](../../mes-main/mes-admin/src/pages/material/list/index.tsx#L2895)，以[工艺路线单步导入](../../mes-main/mes-admin/src/pages/material/process-routes/index.tsx#L648)为另一有效场景，按服务能力选用。 |
| MES 业务组合 | [设备上机弹窗](../../mes-main/mes-admin/src/pages/equipment/sessions/components/StartEquipmentSessionDialog.tsx#L69)被设备会话和工单执行工作台共用，已统一到一个实现。上机预览、班次、工序和提交依赖 MES 接口，现阶段保留为 MES 领域组合，通用控件继续走库出口。 |

## 首批业务开工条件

1. 每个首批共享组件能从项目目录找到用途、公开入口、典型状态和可运行示例。已有库能力使用当前根出口或领域出口，MES 只在统一入口注入服务、权限结果、路由和副作用。完成首批缺口后，更新锁定版本和已验证的真实调用位置。
2. 用会计币别/凭证字核对标准列表、相同的新增编辑模式、保存后刷新和无权入口。用批次/FQC 核对物料搜索、回填、清空、禁用和独立业务规则。用采购/销售订单核对共享明细、数量、金额权限和导出。首批同时补带动作与错误反馈的凭证明细场景。
3. 实施后运行 Sunxu Web 类型检查和构建，以及 MES 的既有组件契约门禁和相关静态检查。涉及实际交互、接口或权限状态的结论单列运行证据。当前盘点未执行这些实现验收，也未改动 MES 源码。

## 统计口径

以 Git 跟踪的 `src` JavaScript/TypeScript 为准。排除声明文件、测试/spec/story、生成 API、`__tests__` 与 `__mocks__`。从 `config/routes.ts` 分别按 standalone 和 SaaS 解析组件路径。用 TypeScript AST 识别 JSX、具名 `createElement`、运行时导入、静态 UI 定义与 schema key。访问路径包括相对导入、`@/`、包导出与命名空间，静态解析不展开动态组件、跨模块运行注入和计算式 key。相同名称跨域可能有不同语义。旧版[全量覆盖账本](./migrations/mes-admin-component-coverage-2026-11-20.json)和[列表字段专项](./migrations/mes-list-schema-field-inventory-2026-11-28.json)保留各自旧基线，当前语义复核以本文的调用证据为准。
