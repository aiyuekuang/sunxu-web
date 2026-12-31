# Web 组件契约

## 共用边界

所有原子控件和 Pro 模板的状态以 Ant Design / Pro Components 当前公开 API 为准。Sunxu Web wrapper 不复制按钮、输入框、弹窗、表格或表单字段的交互状态；宿主保留数据请求、状态值、路由、权限决定和动作结果。

新增或变更 wrapper 时，同步记录职责、上游来源、API、状态、间距所有者、响应式规则、无障碍和已验证视口。本文列出的 wrapper 是当前公开自有层。

## 组件分层

- **原子组件**负责通用语义、令牌、无障碍和基础状态；不读取业务实体、权限、服务或流程。
- **通用复合组件**组合原子组件，提供可复用的搜索、筛选、表格、表单和页面模式。
- **业务复合组件**按稳定业务任务组合原子与通用复合组件，覆盖采购、库存、生产、质量、财务等业务需求；宿主通过类型明确的数据、能力接口和回调提供服务、授权、路由及副作用。
- 多个项目接入时，同一业务任务使用同一权威实现、公开契约和视觉状态。组件目录按层级和业务领域组织，不按宿主产品划分专用组件集。
- `sunxu-web/business/<domain>` 是新增消费代码的权威业务入口（`accounting`、`application`、`documents`、`inventory`、`manufacturing`、`printing`、`procurement`、`quality`、`sales`、`shared`）；`sunxu-web/business` 仅供跨领域组合使用。库内不提供产品专属子路径、产品前缀 API 别名或兼容转发；消费端直接使用根出口或稳定业务领域入口。
- 公开 API、DOM 样式钩子、CSS 变量和存储键统一使用中性命名。业务品牌、应用文案和业务差异由宿主通过 props、插槽或能力注入；旧持久化偏好只通过一次性数据迁移保留。

## 组件目录

| 组件 | Layer / 稳定任务 | Source of truth |
|---|---|---|
| `SunxuWebProvider` | 主题基础；应用主题和 Ant Design 上下文 | AntD `ConfigProvider` / `App` + Sunxu semantic tokens |
| Root upstream exports | `ConfigProvider`, `notification`, `Pagination`, Pro `SettingDrawer`, and the published feedback/input/table types | Direct Ant Design / Pro Components exports; state and behavior remain upstream |
| `ScreenContainer` | 页面根结构；提供一致的工作区内边距，并管理页面级直接子模块间距 | `main` + `--sxw-page-gap` |
| `PageHeader` | 识别当前页面并放置页级动作 | AntD `Breadcrumb` / `Typography`；`headingLevel` 默认 1 |
| `ListScreenContainer` | 组织特殊列表的标题、紧邻工具栏和单一结果区 | `ScreenContainer` + `PageHeader`；标准 CRUD 列表优先用 `ProTableSun` |
| `ProTableSun` | 以 `ListSchema` 声明字段、查询、范围/状态、Facet、视图、AntD Table 列、分页、选择和操作；表格默认显示行列分隔线，空结果占位行下方保留通栏底线，`table.bordered: false` 可关闭；布局与交互由工作台固定，服务与业务副作用由宿主注入 | AntD `Form` / `Table` / `Input` / `Select` / `Drawer` + Sunxu `StatusTabs` / `RowActions` |
| `SchemaFormFields` | 在已有表单容器中渲染 Schema 字段区 | AntD Form / ProForm；依赖清空由容器调用辅助函数 |
| `SchemaForm` | 以 `FormSchema` 声明标准单记录表单的字段、分组、规则、条件与响应式栅格 | AntD `Form` / `Form.Item` 与基础输入控件；表单容器与提交流程由宿主提供 |
| `ListKeywordSearch` | 统一单一关键词列表查询的输入、清空、提交和可选折叠呈现；查询字段、草稿与请求由宿主提供 | AntD 6.7 `Input.Search` + `Button` |
| `PaginationSummary` | 在分页栏左侧显示宿主提供的筛选结果摘要 | AntD `Pagination.showTotal`；统计口径由宿主提供 |
| `SavedViewBar` | 选择和管理受控的系统/个人列表视图；保留全部视图，单行横向滚动 | AntD Tabs / Button / Dropdown / Modal；滚动容器和视图数据/持久化分别由组件与宿主提供 |
| `DocumentKeywordSearch` | 提供单据搜索文案和临时草稿语义；复用通用列表关键词呈现 | `ListKeywordSearch`；单据字段和查询由宿主提供 |
| `FormScreenContainer` | 分离可滚动表单内容和固定 footer | `ScreenContainer` + `StickyActionBar`；ProForm 归宿主 |
| `DetailScreenContainer` | 组织详情内容和固定操作区 | `ScreenContainer` + `PageHeader` |
| `DetailPageContainer` / `DetailPageContent` / `DetailPageState` | 组合业务详情页面框架、纯内容插槽及加载/错误/空状态；错误和空状态可显示宿主注入的重试/返回操作 | `DetailScreenContainer` + `DetailHeader` / AntD `Spin`、`Empty`、`Button`；状态与重试决策由宿主提供 |
| `HeaderActionButton` | 统一纯图标顶栏/工具栏操作的尺寸、颜色和交互态；必填 `aria-label` | AntD `Button` + AntD semantic tokens；Tooltip、Popover、Badge 和动作由宿主组合 |
| `AnnouncementBanner` | 轮播呈现公告摘要、优先级、数量和当前项隐藏操作 | AntD `Button` / `NotificationOutlined` + 语义公告样式；数据、权限、轮询与导航由宿主提供 |
| `MenuSearchInput` | 呈现受控菜单搜索输入与候选上下文 | AntD `AutoComplete` / `Input`；过滤、键盘导航、菜单授权和路由由宿主提供 |
| `BusinessSideNavView` | 呈现一级业务导航、分组子导航和折叠弹出菜单 | 语义 `nav` / `a` / `button` + AntD Popover/Tooltip；可见项、选中状态与导航由宿主提供 |
| `NotificationPanel` | 呈现通知 Popover、未读/加载/空列表和已读/全部/查看全部入口 | AntD `Popover` / `Listy` / `Empty` / `Spin`；通知数据和所有动作由宿主提供 |
| `ThemeOptionsPanel` | 呈现主题选项、色样、当前选择和键盘焦点 | 语义 `<button aria-pressed>` + AntD semantic tokens；主题应用/持久化由宿主提供 |
| `AppDownloadPanel` | 呈现应用下载状态、二维码、版本、应用商店指引和服务器地址；应用名称由调用方提供 | AntD `Typography` / `Spin` / `Empty`；发布信息、应用名称、地址与二维码由宿主提供 |
| `SupportQRCode` | 呈现支持账号、复制入口和宿主生成的二维码 | AntD `Typography.Text` copyable + AntD theme tokens；联系信息和二维码由宿主提供 |
| `StickyActionBar` | 承载固定流程动作 | 语义 `<footer>` + AntD Button |
| `SectionCard` | 分组可选标题的内容，不制造空 header | Pro Components `ProCard` |
| `StatusTabs` | 在互斥状态中选择当前结果集合 | AntD `Segmented` |
| `StatusTag` | 以 Ant Design 实底颜色呈现单条只读状态 | AntD `Tag`，固定 `variant="solid"` |
| `StatusDisplay` | 将宿主状态字典映射为统一标签、徽标或文本呈现 | `StatusTag` / AntD `Badge`；字典、值和文案由宿主提供 |
| `ReportQuickRangeButtons` | 受控选择报表快捷范围；只报告被选中的选项 key | AntD `Segmented`；日期范围匹配和日期语义由宿主提供 |
| `ConfigEntryLink` / `ConfigEntryFieldLabel` | 在授权且有目标地址时，把配置入口附在字段标签旁 | AntD `Typography.Link` / `Space`；路由与权限结果由宿主传入 |
| `ConfigurableProFormSelect` | 将宿主 ProForm 远程选择器与空候选配置入口及回访刷新组合 | Pro Components `ProFormSelect`；请求、依赖规则、权限和路由由宿主传入 |
| `DictionaryProFormSelect` / `DictionaryFormItem` | 将宿主字典加载/错误/重试状态接入 ProForm 或原生 Form Select | Pro Components `ProFormSelect` / AntD `Form.Item` + `Select`；字典服务由宿主传入 |
| `ExportButton` / `ExportDropdownButton` | 保留单项/多项导出 loading、布局准备回调和下载结果回调 | AntD `Button` / `Dropdown`；权限、导出请求、布局与下载由宿主传入 |
| `QuickDateRangePicker` / `QuickProFormDateRangePicker` / `QuickProFormDateTimeRangePicker` | 给 AntD 和 ProForm 日期范围字段保留调用方快捷范围，并补齐通用快捷日期 | AntD `RangePicker` / Pro Components 日期范围字段；窄屏日历面板由公开语义样式限宽并支持横向滚动 |
| `FilterBar` | 通用、低阶的筛选布局壳；收纳查询条件和其右侧同级操作，不解释字段 schema 或持有筛选状态 | HTML `role=search` + 宿主控件 |
| `PageFilterBar` | 以页面专属 `PageFilterSchema` 渲染受控页面筛选；值、远程候选和业务查询由宿主提供 | `FilterBar` + AntD `Input` / `Select` / `DatePicker.RangePicker` |
| 列表筛选区（`ProTableSun` 内部） | 以统一紧凑工具栏呈现可见快捷条件、筛选抽屉入口和重置；关键词位于结果工具栏 | ProTableSun query schema + `ListFilterControl` / `ListKeywordSearch` |
| `MetricCard` | 显示一个可读的关键数值 | AntD `Statistic` + Pro `ProCard` |
| `DetailCard` | 将属性按标签和值组成信息组 | AntD `Descriptions` + Pro `ProCard` |
| `SettingsRow` | 显示设置、链接或单一行操作 | 语义 `<a>` / `<button>` / `<div>` + AntD icon |
| `ProfileIdentity` | 组合头像、姓名和宿主摘要字段 | AntD `Avatar` / `Button` / `Typography` |
| `ChartPanel` | 给宿主图表提供统一标题和数据状态 | Pro `ProCard` + AntD `Spin` / `Empty` / `Alert` |
| `ErrorBoundary` | 隔离渲染错误并提供宿主兜底/重试 | React error boundary + AntD `Result` |
| `ContextualHelp` | 组合可选字段标签、图标触发器和可访问说明浮层 | AntD `Button` / `Tooltip`；标题、内容和触发方式由宿主提供 |
| `PermissionGuard` | 消费宿主已计算的授权结果 | 受控 `permitted` prop；不做权限决策 |
| `EditableDetailTable` | 编辑重复明细行，选择多行并按字段批量设置 | AntD ProTable + 受控 `rows`；请求和业务字段由宿主提供 |
| `BatchFieldSettingsButton` | 让用户勾选要覆盖的字段并应用到已选行 | AntD Modal / 表单控件；patch builder 由宿主提供 |
| `RemoteSelect` | 用 AntD Select 展示远程候选并防抖搜索 | AntD Select；`onSearch` 由宿主提供 |
| `MaterialFilteredSelect` / `MaterialSelectField` / `MaterialMultiSelectField` | 保留业务物料筛选、单/多选字段和扫码候选校验 | AntD Select + Pro Components `ProForm.Item`；数据和宿主集成由 `BusinessUiProvider` 注入 |
| `MasterDataQuickCreateSelect` | 在客户/供应商关联候选下拉中新增主数据并回填当前 ProForm 字段 | Pro Components `ProFormSelect` + host `DocumentModalForm` 工作区全屏；客户/供应商字段按基本资料、联系方式、合作条件和备注分组；宿主 `fieldProps.popupRender` 先渲染，再由组件追加快捷新建入口；新建表单、权限和配置路由由 `BusinessUiProvider` 注入 |
| `AccountingBookField` / `FiscalPeriodField` / `VoucherWordField` / `AccountField` | 会计账簿、期间、凭证字和科目字段；按账簿联动候选、默认值与空数据配置入口 | Pro Components `ProFormSelect`；业务列表服务和配置路由由 `BusinessUiProvider.accountingSelectorCapabilities` 注入 |
| `PurchaseReceiptCapacitySummary` | 显示采购订单量、已收量和待收量，并按业务数量/单位口径格式化 | AntD `Space` / `Typography.Text`；单位标签映射由宿主传入 |
| `GeneratePurchaseReceiptBatchNoButton` | 按采购收货批号规则请求系统批号，并回填当前明细 | AntD `Button` / `Tooltip` / `App`；批号请求由 `BusinessUiProvider.purchaseReceiptCapabilities` 注入 |
| `PurchaseReceiptSourcePicker` | 分页选择待收采购来源行，保留来源排序、剩余数量、跨页已选和数量限制 | host `ResizableProTable`；列表请求、选择判定、格式化与超限提示由宿主注入 |
| `IncomingInspectionCell` | 显示来料检验结果和原因；有权限时提供检验单导航 | AntD Tag / Tooltip / Button；状态标签、权限结果和导航回调由宿主提供 |
| `IncomingInspectionPolicyCard` | 提醒物料档案不再控制 IQC 触发，检验方案配置入口由业务维护 | AntD `Card` / `Typography.Text`；由业务套件保留的静态政策说明 |
| `PurchaseReturnOutboundModal` | 录入采购退货出库、退款账户、日期、批次/仓位并显示库存预览 | AntD `Modal` / ProForm + 业务库存选择器；账户/出库服务、权限、日期规范化和成功提示由宿主注入 |
| `PurchaseReturnEditDrawer` | 编辑采购退货来源行/独立退货明细、扣款及自定义字段 | Pro `DocumentModalForm` / AntD Form，退货信息、明细与扣款分组 / 业务库存选择器；订单与仓位候选、服务、价格权限、金额计算、字典和提示由宿主注入 |
| `PurchaseReceiptActionModal` / `PurchaseOrderViewSwitch` / `SendPurchaseOrderModal` | 承载采购入库动作、采购订单视图切换和发送采购订单 | `PurchaseReceiptActionModal` 使用 Pro `DocumentModalForm`，按收货信息、收货明细与备注分组；视图切换、发送等短动作保留原窗口；采购动作 API、授权结果、邮件发送/附件、通知与刷新由宿主注入 |
| `RequisitionFormModal` / `CreateInquiryDrawer` / `ConvertToOrderDrawer` | 编辑请购单、从请购创建询价和转换采购订单；新建请购/询价可选填单号，留空自动生成 | ProForm / AntD Drawer；字典、候选查询、权限、路由及提交服务由宿主注入 |
| `BomExpansionCreateModal` | 从选定物料预览 BOM 展开结果与来源/警告，并生成请购单；可选填申请号，留空自动生成 | host `OrderItemEditor` / `BatchMaterialAddButton` / `ResizableTable` / `DocumentModalForm`；预览/创建、物料候选、权限、字典与反馈由宿主注入 |
| `BomImportWorkbenchDrawer` | 选择 BOM 导入映射方案，预览源/映射行，确认或忽略待建物料候选并执行导入 | AntD Drawer / `ModalForm` / host `ResizableTable`；映射/预览/执行/候选服务、字典、字段帮助和消息由宿主注入 |
| `PurchaseInquiryActionModals` | 登记报价、比价定标、绑定物料并从询价转换订单 | ProForm / AntD Modal + host `MaterialFilteredSelect`；详情/比价/报价/绑定/转换服务、权限、配置入口和提示由宿主注入 |
| `SendActionModal` / `SendAttachmentRow` | 发送业务单据并管理附件预览与下载 | AntD Modal / Upload；收件人、邮件服务、附件授权和下载能力由宿主注入 |
| `SaleReturnReceiveModal` / `SaleReturnReverseModal` / `SaleReturnStockConversionDrawer` / `SaleReturnEditDrawer` | 处理销售退货收货、冲正、库存转换和退货编辑 | `DocumentModalForm` 用于退货编辑，按退货信息、明细和扣款分组；收货、冲正等短动作保留原窗口；服务、选项/字典、价格权限、自定义字段和反馈由宿主注入 |
| `SaleOrderShipActionModal` / `ConvertToProductionDrawer` | 提供销售订单出库入口和转生产抽屉 | AntD / host `DocumentModalForm`；编辑器、单据/审批/转换 API、权限、字典、打印和导航由宿主注入 |
| `SaleDeliveryItemsPanel` / `SaleDeliveryEditorModal` / `ProductSerialPicker` / `PackageUnitPickerModal` / `SaleOrderLineEditableTable` | 编辑销售出库明细和订单行，选择可用成品序列号及包装单元；出库明细展示每行实际出库仓 | ProForm / AntD / 业务表格；出库/订单记录（含明细仓库）、库存/价格、权限、字典、自定义字段与物料/BOM/图纸选择器由宿主注入。`SaleOrderLineEditableTable` 可通过 `resolveFieldLabel(fieldKey, fallback)` 更新内置标准列、相应输入提示和批量编辑标题 |
| `SaleOrderFulfillmentScenarioField` / `SaleOrderSettlementModeField` | 编辑履约与结算字段 | 通过可选 `label` 更新 ProForm 字段标签，默认保留内置名称；候选值、联动策略与禁用状态遵循现有能力配置。 |
| `CustomerOrderPortalQrModal` | 展示客户订单门户二维码，维护门户字段/可见订单数量/已发货订单天数，并切换客户库存可见性 | AntD Modal / Form；二维码生成/重生成、配置、权限、URL 与 QR renderer 由宿主注入 |
| `SendQuotationModal` / `QuotationFormDrawer` / `QuotationBindMaterialsModal` | 编辑/发送报价、选择绑定的客户物料并生成分享/发送内容；新建报价可选填报价单号，留空自动生成 | Sunxu 业务单据表单与明细编辑器；客户/人员/价格/字典/权限/上传/发送与绑定 API 由宿主注入 |
| 业务单据视图切换预设 | 为采购申请/订单/退料/入库、销售订单/出库/退货、报价和生产领料保留各自的无障碍名称 | `createDocumentViewSwitch` 工厂；受控视图状态由宿主管理 |
| `BusinessInvoiceCoverageCard` | 展示采购/销售来源单据的开票覆盖、关联发票、待定价与待红冲信息，并续填草稿或生成发票 | AntD `Card` / `Alert` / `Modal` / `App` + host `ResizableProTable`；权限、覆盖/生成请求及保留返回地址的发票导航由 `BusinessUiProvider.businessInvoiceCoverageCapabilities` 注入 |
| `BusinessInvoiceLineTable` | 显示业务发票行、金额/数量及自定义字段；保留采购/销售列变体 | host `ResizableTable`；金额/单位格式、明细列和价格可见性由宿主提供 |
| `BusinessInvoiceRelationsLedger` | 分页呈现往来关系与会计/发票状态，提供授权详情入口 | host `ResizableProTable`；数据、字典、权限和导航由宿主提供 |
| `BusinessInvoiceCreateDrawer` / `BusinessInvoiceEditDrawer` / `BusinessInvoiceLineFormList` | 创建/编辑业务发票及动态明细 | Pro `DocumentModalForm` / AntD `Form.List`，发票信息、来源信息、发票明细与备注分组；来源字段、自定义字段 schema、字典、金额/数量格式、API 与成功回调由宿主注入 |
| `BusinessInvoiceMatchDrawer` / `InvoiceSourceCandidateTable` / `InvoiceSourceBatchModal` | 单笔来源匹配、候选筛选与多来源批量发票分组 | host `ResizableTable` / ProForm / AntD Drawer；来源查询、预检、价格权限、分组提交和通知由宿主注入 |
| `BusinessInvoiceDetailLedgerProTable` / `BusinessInvoiceOpeningImportDrawer` | 用单一 ProTableSun schema 呈现采购/销售发票明细、汇总、导出和期初 CSV 导入 | `createBusinessInvoiceDetailLedgerProTable` + `ProTableSun` / AntD Drawer / Upload；请求、权限、状态/格式、路由、视图 resource/controller 和副作用由宿主注入 |
| `ProductCostResultsTable` | 服务端分页、排序呈现产品成本结果和汇总状态 | host `ResizableProTable`；查询、金额格式、状态词条和分页配置由宿主提供 |
| `InventoryOpeningBalancePanel` / `InventoryResultTable` / `InventoryStockSummaryTable` | 维护存货期初、查看核算结果和库存余额汇总 | host `ResizableProTable` / AntD；查询/导入服务、权限、分页、数量/金额格式和提示由宿主注入 |
| `OpeningWipModal` / `ClosingWipModal` | 按在产品类型维护期初与期末金额、数量及明细 | Pro `ModalForm` / `Form.List`；字典、金额汇总、服务、权限与刷新由宿主注入 |
| `ExpenseCollectionModal` / `ProductCostCollectionsPanel` | 维护费用归集记录并触发成本归集，展示当期已归集状态 | Pro `DocumentModalForm` / host `ResizableProTable`，归集与分配字段按业务分组；服务、权限、状态/科目格式、分页和提示由宿主注入 |
| `ScanAwareInput` | 输入框聚焦时识别键盘楔子扫码流，写回扫描码并通知宿主；失焦或禁用后停止监听 | AntD `Input`；按键间隔、最短码长、空闲重置与结束键采用 host `useScanGun` 源码契约 |
| `WarehouseRemoteSelect` | 远程搜索仓库并按候选范围/类型族收窄；当前值缺少首屏选项时仍显示历史名称，变更时回传仓库 ID 与名称 | 通用 `RemoteSelect`；仓库请求与类型族合并由 `BusinessUiProvider.warehouseRemoteSelectCapabilities` 注入 |
| `BatchSuggestInput` | 按物料、仓库、可选仓位及货主条件远程搜索批次；出库过滤不可用/过期批次，入库排除已耗用批次，盘点保留隔离和过期批次；扫码精确匹配时回传批次记录，默认限制 64 字符，出库须先选仓库，查询失败可重试且保留手动输入，加载状态切换保持输入焦点 | AntD `AutoComplete` / `Spin` + host `useScanGun`；批次列表和状态文案由 `BusinessUiProvider.batchSuggestCapabilities` 注入。指定 locationId 时由服务端按仓位筛选，未指定时按仓库范围查询，余额以服务端校验为准 |
| `ReasonActionModal` | 对需要审计原因的高风险动作收集非空原因；提交时去除首尾空格，异步执行时显示确认 loading，重新打开时清空草稿 | AntD `Modal` / `Input.TextArea` / `App`；操作执行与关闭由宿主控制 |
| `DetailDocumentActions` | 根据服务端可用动作、宿主权限及页面可见条件筛选详情动作；直显按钮与“更多操作”菜单均使用动作图标和可见名称；直显动作自带 `Space size="small"` 换行工具条容器，按钮间距不依赖宿主插槽框架 | AntD `Button` / `Dropdown` / `Space`；权限和操作回调由 `BusinessUiProvider` / 宿主提供 |
| `DetailLedgerDocumentActions` | 在台账中按需加载权威单据动作；直连配置动作、交给宿主处理的业务动作或返回单据详情 | 复用带语义动作图标的 `DocumentActionsDropdown`；详情加载、动作处理和路由由宿主提供 |
| `WorkOrderScanSelect` | 远程搜索工单并按精确/前缀候选排序；搜索快照未跟上时阻止旧候选选择；扫码解析后执行宿主校验并按 ID/工单号回填 | AntD `Select` + host `useScanGun`；工单列表和扫码解析由 `BusinessUiProvider.workOrderScanSelectCapabilities` 注入 |
| `DocumentViewLegacyRedirect` | 将历史明细台账路径重定向到目标单据页，先写入“明细”视图偏好并保留当前 query | AntD `Empty`；当前路径、查询串和路由替换由 `BusinessUiProvider.actionIntentRoute` 提供 |
| `PriceControlPrecheckButton` | 确认/发送前展示服务端价格提醒、阻断和审批结果；支持页面前置校验、无原始预检权限回退、例外申请、二次确认与失败对话框 | host `PermissionButton` + AntD `Modal` / `Alert`；原始权限、预检/例外 API 和错误消息由 `BusinessUiProvider.priceControlCapabilities` 注入 |
| `MaterialPriceSection` | 编辑物料参考进价/售价并展示有权限的价格上下界、币别、移动加权平均成本及币别提示；跳转到物料价格规则或销售价目 | Ant Design `Form` / `InputNumber`；价格更新服务、权限结果和路由导航由宿主 props 注入 |
| `SaleDeliveryDocumentActionDrawer` | 查看销售出库单及其明细并处理授权动作；使用 `sourceOrderNos` 展示合并出库的来源订单，缺少时显示单个销售订单。明细面板在有数据时展示来源订单行和成品序列号，序列号支持复制和省略提示 | Ant Design Drawer；详情请求和 `renderActions` 由宿主注入 |
| `PackageSpecManager` / `PackageUnitCreateDrawer` | 管理物料包装规格，并按批次/生产入库/库存来源创建包装单元；保留查询、删除确认、字段校验、建议箱规和来源筛选 | AntD / Pro `DocumentModalForm` / host `ResizableProTable`，规格维护按物料包装、数量范围和状态分组；服务、权限、字段选项、配置入口及反馈由宿主 capabilities 注入 |
| `ExpenseBillLinesEditableTable` / `FundsTransactionDrawer` | 编辑费用单明细并展示资金流水详情；保留必填/数值校验、来源快照、自定义字段、公式预览、合计与空值回退 | host `DocumentLineEditableTable` / AntD Drawer；入库单搜索、公式预览、流水查询与格式化由宿主 capabilities 注入 |
| `ProductionBomSelect` | 提供宿主 BOM ProForm 字段；保留物料/销售订单联动、唯一候选自动选中、关键词参数、请求竞态保护、字段说明及返回配置页后的重新请求 | Pro Components `ProFormSelect`；BOM 请求、`bomHeaderId` 字段帮助和有权限时的 BOM 配置标签由 `BusinessUiProvider.productionBomSelectCapabilities` 注入 |
| `MaterialSupplierPriceTierSummary` | 供应商阶梯价只读摘要；等级、默认状态和优先级排序后显示前三项与剩余项数量 | Ant Design `Space` / `Tag`；等级字典、默认币种和金额脱敏由 `BusinessUiProvider.supplierPriceTierCapabilities` / `maskAmount` 提供 |
| `MaterialSupplierPriceTiersModal` | 查询并维护物料-供应商阶梯价；保留新建/编辑字段、权限门控、价格脱敏、删除确认和保存后刷新 | AntD `Modal` / Pro `DocumentModalForm` / `ResizableProTable`，阶梯价按单价、币税、有效期、数量区间和供应商物料信息分组；请求、权限结果、字典、单位换算与备注帮助由 `BusinessUiProvider.supplierPriceTierCapabilities` 注入 |
| `CustomFieldFormSection` | 按业务字段 schema 生成 ProForm 字段；保留 create/update 必填规则、数值范围、选项禁用、详情值回填、加载重试和 runtime 回调 | ProForm 字段；schema、值详情和错误文案由 `BusinessUiProvider.customFieldFormCapabilities` 提供 |
| `DocumentLineCustomFieldFormItems` | 按单据行自定义字段 schema 生成 `Form.Item` / `Col`；过滤停用、隐藏和非输入字段，保留排序、字段类型、必填和日期字符串契约 | Ant Design `Row` / `Col` / `Form.Item`；schema 与 NamePath 由宿主传入，行布局由调用方提供 |
| `documentLineCustomFieldColumns` helpers | 按同一单据行 schema 生成编辑列、只读 Pro/AntD 列、payload、运行时预览行和聚合汇总 | AntD / ProTable 列契约与 `CustomFieldCell`；schema、行数据、预览响应、权限及保存由宿主提供 |
| `PrintLayout` | A4 打印根容器，含公司 Logo、单据标题/编号、元信息、打印日期、内容和业务页脚 | 内联 `PRINT_STYLES`；打印执行与模板数据由宿主提供 |
| `DotMatrixLayout` | 针式连续纸根容器，含公司抬头、单据标题/编号/日期和内容 | `DOT_MATRIX_STYLES` 由宿主注入打印 iframe，组件不在主文档插入打印样式 |
| `LabelLayout` | 小尺寸标签打印根容器，按宿主保存的纸张方向添加 `horizontal` / `vertical` 类 | `BusinessUiProvider.labelLayoutCapabilities` 提供当前方向；`LABEL_STYLES` 由宿主注入打印 iframe |
| `AccountImportModal` / `OpeningBalanceImportModal` | 导入会计科目和期初余额文件，展示模板/校验及导入结果；`AccountImportModal` 支持 `open` / `onOpenChange` 和 `trigger={null}` | Pro `ModalForm` / AntD Upload；模板下载、权限、导入服务、反馈和受控打开状态由宿主注入 |
| `LedgerQueryContext` / `NarrativeSummaryTable` / `TrialBalanceButton` | 共享总账筛选与导航上下文、关键词摘要台账和试算动作 | `NarrativeSummaryTable` 使用 `ProTableSun` 与混合筛选 schema；候选源、请求、分页策略、查询变更和导航由宿主注入 |
| `PurchaseAccrualDetailDrawer` / `PurchaseAccrualPreviewDrawer` | 查看暂估单详情和冲销预览并承载冲销操作 | AntD Drawer / host `ResizableProTable`；权限、服务、状态/来源字典、暂估来源导航和通知由宿主注入 |
| `ReverseLandedCostModal` | 说明采购附加费用冲销的承运商贷项和库存重估影响，录入必填原因/业务日期并回调成功 | Pro `ModalForm` / ProForm；冲销服务、日期规范化与完成后刷新由宿主注入 |
| `LandedCostFormDrawer` / `LandedCostDetailDrawer` / `LandedCostReceiptContextCard` | 创建或编辑采购附加费用、查看分摊及会计来源、从采购入库查看相关费用 | Pro `DocumentModalForm` / host `ResizableProTable`，费用税额、入库来源与分摊分组；费用/入库服务、权限、字典、金额/日期格式和通知由宿主注入 |
| `AccountingReconciliationModals` / `BookModal` / `AccountModal` / `ProductCostWipPanels` | 对账创建/明细/匹配、账簿/科目编辑及期初/期末在产品处理；`BookModal` / `AccountModal` 支持 `open` / `onOpenChange` 和 `trigger={null}` | Pro `DocumentModalForm` 用于账簿/科目编辑，其他对账、WIP 和短动作按各自任务形态；账务服务、权限、字典、远程选择器、刷新、受控打开状态和 WIP 宿主表单由调用方注入 |
| `FundsTransactionModals` / `FinanceInvoiceCurrencyRepairModal` / `FinanceInvoiceCancelModal` / `CreditNoteRefundModal` | 创建/导入资金流水、修复发票币别、取消发票与贷项退款；新增/导入 Modal 支持 `open` 与 `onOpenChange` 成对受控打开，省略时保留内置触发器 | Pro `DocumentModalForm` 用于手工新增资金流水和贷项退款，并按账户金额、日期往来及支付信息分组；文件导入和其他短动作保留紧凑窗口；资金/发票服务、权限、字典、模板下载、来源导航和消息由宿主注入 |
| `PaymentRequestActionModals` / `ExportTemplateModal` / `SendStatementModal` | 调整并执行付款申请、配置对账单导出模板、发送往来对账单 | Pro `DocumentModalForm` 用于付款申请编辑；实际付款执行保持独立紧凑操作；权限、账户/方式选项、模板查询/上传/下载、发送请求和通知由宿主注入 |
| `CustomFieldValuePanel` | 查询并展示业务自定义详情/公式字段，必要时打开动态字段编辑抽屉 | Pro `ProDescriptions` / `DrawerForm` + AntD 状态/空态；schema/value 查询、保存与错误格式由 `BusinessUiProvider.customFieldFormCapabilities` 注入 |
| `FormulaDesigner` | 编辑自定义字段公式，浏览字段/函数/运算符目录并预览结果、类型和依赖 | AntD Modal / Tabs / Input + ProFormTextArea；schema、公式预览、权限结果与错误格式由宿主注入 |
| `ApprovalPanel` | 展示审批状态与步骤时间线，并根据权限和当前节点提供提交、撤回、通过、驳回及重新审批 | AntD `Card` / `Timeline` / `Alert` / `Modal`；实体审批状态、动作 API、实体权限策略和全局审批处理权限由 `BusinessUiProvider.approvalCapabilities` 注入 |
| `BomCostSnapshotEditor` | 按本单 BOM 快照查看成本/库存；支持可授权的数量调整、删除/恢复、批准替代料和供应商价选择 | Sunxu `MaterialFilteredSelect` / `ResizableTable`；BOM 成本预览和单位标签由 `BusinessUiProvider.bomCostSnapshotCapabilities` 提供 |
| `BomEffectiveBomSelector` | 解析系列基础/型号差异 BOM 的有效型号版本；保留多候选处理、展开确认与解析提示 | Sunxu `MaterialFilteredSelect` + AntD `Alert` / `Select`；物料查询、BOM resolver 与选中版本回写由宿主 capabilities/回调提供 |
| `BomWorkspaceDetail` | 展示 BOM 详情、有效版本解析、多级展开树/图、警告重试与导出/详情入口 | AntD / 宿主 BOM 组件；BOM 请求、导出许可、状态/单位标签、图表 renderer 与路由由宿主提供 |
| `BomExplosionTree` | 把递归 BOM 展开节点、数量口径和警告转换为业务树图配置与摘要 | AntD 状态/提示组件；宿主 `renderChart` 接收 chart option、尺寸、loading 和无障碍名称并提供 ECharts renderer |
| `BomItemSourcingModal` | 维护 BOM 位允许的供应商价目、主选、优先级和移除操作 | AntD `Modal` / `Select` + Sunxu `ResizableTable`；候选/来源读写和成功/警告消息由宿主注入 |
| `BomVersionHistoryDrawer` | 展示 BOM 版本号、状态、变更说明和更新时间；行或版本号点击均回调当前版本，并支持权限过滤的动作列 | AntD Drawer / `ResizableProTable` / `RowActions`；版本数据、状态文案、动作、权限判断和日期格式由宿主提供 |
| `BomIssueOperationSelect` / `useBomIssueOperationOptions` | 查询并选择“路线主数据 + 稳定工序编码”映射；每条路线仅保留一个投料工序并显示无法识别的历史绑定 | AntD `Select`；路线候选/详情请求和路线选择日期由宿主 `BomIssueOperationCapabilities` 提供 |
| `IntegrationGuideLink` | 以接入说明按钮打开标题与正文可注入的滚动弹窗 | AntD `Button` / `Modal`；指南内容与主题路由由宿主提供 |
| `ServerInfoCard` | 展示 CPU/内存/磁盘、操作系统/Node 运行信息和文件存储统计，并标注 WebSocket 实时数据 | AntD `Card` / `Progress` / `Statistic`；REST/WebSocket、文件统计与数字/平台/错误格式由宿主注入 |
| `DashboardShortcutConfigModal` | 管理固定/自定义首页快捷入口的显示、排序、增删改和模块权限状态 | AntD Modal / Pro `ResizableProTable` / ProForm；入口目录、权限结果、偏好读写与通知由宿主注入 |
| `VoiceBroadcastSettingsPanel` | 维护语音播报最小间隔、按异常/生产分组的事件开关、待播队列提示，并确认清理播报记录 | 语义 HTML / 宿主大屏 tokens；设置持久化、清理动作和确认由宿主回调提供 |
| `CompleteMaintenanceFields` | 渲染设备保养步骤结果、备注、必拍照片和整体完成备注字段 | Pro `ProFormTextArea` + AntD `Form.List` / `Upload`；设备字段 help copy 由宿主提供 |
| `EquipmentFaultVerifyModal` | 对维修完成的故障单记录通过/退回结论及必填验收说明 | Pro `ModalForm` / ProForm；故障验收服务、设备字段帮助、成功消息和父级刷新由宿主注入 |
| `QualityInspectionSubmitModal` / `QualityInspectionDefectModal` | 录入检验数量、结论、检验项与缺陷；保留模板字段、覆盖校验和表单联动 | `QualityInspectionSubmitModal` 使用 Pro `DocumentModalForm`，按检验人员、结果、检验项目和结论分组；缺陷登记保留原窗口；质检计算、缺陷服务、字典字段、字段帮助、消息与提交由宿主注入 |
| `QualityInspectionItemResultFields` | 在宿主表单中按检验模板渲染数值/多次测量、选择、文本、人工判定、备注、自定义字段与必拍照片 | ProForm / AntD Form；检验标准格式、自动判定策略和动态字段 renderer 由宿主注入 |
| `AiAnalysisCard` | 只读展示拍照质检的 AI 建议、依据照片、模型与提示词版本、错误和被拒结果 | Pro `DetailTable` / AntD `Image.PreviewGroup`；分析查询和日期格式化由宿主注入 |
| `OqcSourceDeliveryCard` | 对自动 OQC 质检展示并验证来源销售出库单与精确关联明细 | Pro `Descriptions` / AntD `Card` / `Alert`；出库详情、状态字典、单位字典和数量格式由宿主注入 |
| `QualityInspectionActionModals` | 打开提交或登记缺陷前加载质检单；支持失败提示、重试和关闭 | AntD `Alert` / `Spin` + host `QualityInspectionSubmitModal` / `QualityInspectionDefectModal`；详情查询、字段 schema、检验与缺陷能力由宿主注入 |
| `FqcRulesPanel` | 管理成品检验规则，支持健康告警、物料/系列筛选、服务端列表、配置入口与规则维护 | `ProTableSun` / Pro `DocumentModalForm`，按适用范围、检验设置和启用状态分组；规则服务、权限结果、字典与配置导航由宿主注入 |
| `QualityTemplateItemsEditor` | 编辑质量模板检验项，按结果类型切换数值范围或可选结果字段并清理不适用值；可由宿主注入每项的全宽扩展字段，并在订单补充场景锁定必检、隐藏 SPC | AntD `Form.List` / `InputNumber` / `Select`；规格类型字典和扩展字段由宿主注入，扩展表单项使用相对名称 `[itemIndex, field]`；`requiredItemMode` 默认 `editable`，`showSpcControl` 默认 `true`，既有模板行为保持不变 |
| `OrderQualityRequirementsSection` / `OrderQualityRequirementsReadOnly` | 分行编辑订单额外必检项目、预览该行匹配模板、上传参考照片，或展示已保存的要求 | `QualityTemplateItemsEditor` + AntD `Collapse` / `Upload` / `Image.PreviewGroup`；订单明细、模板请求、规格字典、照片上传和反馈由宿主注入 |
| `ScrapDeductionPolicySection` / `MaterialScrapDeductionPolicySection` | 配置公司级报废扣款/结算策略与物料级规则覆盖、继承及金额模式 | ProForm / `ProFormDependency`；权限、策略详情/更新和消息由宿主注入 |
| `TemplateFieldSelector` | 加载并筛选打印字段，锁定模板必选项，支持默认选择、检索和拖拽排序 | `@dnd-kit` + AntD；字段定义、模板/业务枚举、默认优先序和加载请求由宿主注入 |
| `GridPrintDesigner` | 编辑业务网格打印模板，生成并归一化 schema，按样例预览草稿 | AntD 网格画布 + 宿主 grid schema/factory；授权字段、样例数据、纸张配置和预览回调由宿主注入 |
| `TemplateLayoutPresetSelect` | 以单选卡片和内联 SVG 展示可用打印版式 | Pro `ProForm.Item` + AntD Radio；版式值、标签、说明、图示映射和字段帮助由宿主提供 |
| `StockCountLineFormList` | 维护盘点单物料明细、货主、仓位、批次、保质期日期、行备注和自定义字段，支持明细搜索分页及导入行批号维护 | ProForm 字段 + AntD `Form.List` / Sunxu `MaterialTablePicker` / `BatchMaterialAddButton`；表单数据、主数据请求和配置入口由宿主注入 |
| `CreateStockCountModal` / `StockCountDetailDrawer` | 创建盘点单并展示盘点详情、明/盲盘行维护与审核动作 | ProForm / AntD Modal、Drawer 与 host `StockCountLineFormList`；DTO、仓位/仓库字段、日期、权限、状态/货主文案、服务、打印和通知由宿主注入 |
| `PurchaseRequisitionItemsTable` | 展示采购申请展开行物料，固定物料优先列序并提示未填写的期望到货日期 | host `ResizableProTable` / AntD `Tag`；行数据和单位、数量、日期格式由宿主提供；组件不请求数据或判断权限 |
| `PurchaseReceiptDetailLedger` | 查询采购入库流水 | 基于 `ProTableSun + ListSchema`；请求、授权、列、视图及业务操作由领域配置和宿主提供 |
| `StockTransferModal` / `StockTransferActionModals` | 编辑调拨单并承载确认、取消草稿和撤销弹窗 | 业务物料/仓位/库存组件 + Pro `DocumentModalForm`，按调拨仓库、日期库位与物料数量分组；请求、权限、日期规范化、提示和刷新由宿主注入 |
| `CustomerMaterialDispositionForm` / `CustomerMaterialDispositionReverseModal` | 维护客户料处置和冲正 | Pro `DocumentModalForm`，按来源、处置明细、物流与说明分组；来源余额、批次、权限、查询和保存由宿主提供 |
| `SelectedWorkOrdersTable` / `ProductionBatchNoField` / `WorkOrderAllocatedSerialsButton` | 核对选中工单、录入/扫码报工批号、查看分配序列号 | 业务表格 / ProForm / AntD Modal；物料显示、批号候选和序列号服务由宿主注入 |
| `WorkOrderReportModal` / `WorkOrderReportDirectModal` / `WorkOrderFormDrawer` / `WorkOrderFormFields` / `WorkOrderListProgress` / `WorkOrderRiskTags` | 工序/整单报工、工单新增编辑、执行摘要和风险标签；新建时工单号可留空由系统生成，填写后用于自定义编号（最多64字符），公司内重号由服务端拒绝；编辑时不开放改号 | Pro `DocumentModalForm` 用于整单与工序报工，按来源排产、人员工时、产量质量、报废追溯分组；工单服务、工单号唯一性校验、规则、字典、权限、上传、扫码候选、导航和字段帮助由宿主注入 |
| `ReportLogDetailDrawer` | 展示报工日志工单/操作、数量、工时、状态、计件工资、报废率和关联单据 | AntD Drawer / `Descriptions`；详情数据、查看权限、状态/日期/数值格式与来源导航由宿主注入 |
| `ReportDynamicFields` | 根据正式报工预检结果渲染工序/成品数量、生产批号、排产、工时、报废及异常工时说明字段 | Ant Design `Form.Item` / `InputNumber` / `Select`；预检结果和数值格式由宿主传入 |
| `WorkOrderBatchReportModal` / `WorkOrderMaterialShortageSection` | 批量登记工单多工序报工，并处理 BOM 缺料检查、补料/退回单及执行状态 | Pro `DocumentModalForm` / 业务表格与物料能力，按报工人员来源、工序资源、产量质量和报废信息分组；工单/库存/上传/打印服务、权限、字典、帮助和消息由宿主注入 |
| `WorkOrderTemporaryReportQrPrint` | 按工序及工单状态判定临时报工码打印资格，转义动态文案并生成 A4 标签页 | 纯 HTML 构造工具；门户 origin、二维码 SVG renderer 和 window.open 由宿主提供 |
| `OutsourcingProgressDrawer` | 维护外协进度步骤和临时报告二维码 | Ant Design Drawer；保存、权限和二维码能力由宿主注入 |
| `ProductionReceiptSummaryCard` / `WorkOrderSplitModal` | 展示工单生产入库汇总，并录入工单拆分数量与备注 | AntD Card / Statistic + Pro `ModalForm`；权限、摘要查询、列表导航、单位标签、拆分请求、字段帮助和成功提示由宿主注入 |
| `TraceTimeline`、`TraceTimelineDrawer` | 按批号或成品序列号查询追溯，展示批号谱系、单件流转、上下文、照片、关系、汇总与警告 | AntD `Flex` / `Timeline` / `Image.PreviewGroup`，抽屉使用 AntD `Drawer`；追溯请求、状态/事件字典、日期和单位格式由宿主注入 |
| `ScheduleGanttWidgets` / `ShiftBreakListField` | 展示当前时刻线/产能热力格并维护班次休息时段 | AntD / 语义 HTML；位置、颜色、时间格式与默认休息时段由宿主提供 |
| `ProductionShiftCalendar` / `ShiftFormModal` / `ShiftTable` / `ExceptionFormModal` / `ExceptionTable` | 维护按公司/工作中心/供应商归属的班次和日期例外，保留校验、服务端分页筛选、权限动作及历史入口 | ProForm / AntD Table / `ShiftBreakListField` / `ChangeHistoryModal`；CRUD、选项、权限、字段帮助、通知与删除确认由宿主注入 |
| `ProcessOperationInspectionRulesForm` | 配置工艺/标准工序的默认 IPQC 模板与物料专属模板，保留历史条件规则 | AntD Form / `MaterialFilteredSelect` / `RemoteSelect`；活动物料/IPQC 模板查询、配置入口与错误反馈由宿主注入 |
| `RescheduleDrawer` / `ChangeHistoryModal` | 配置生产重排策略、预览影响并筛选风险明细，查看排程历史 | AntD Drawer / Modal + ProForm / 业务表格；权限、状态/原因字典、来源查询、预览/提交/历史服务和导航由宿主注入 |
| `CapacityBar` / `GanttBar` / `GanttContextMenu` / `GanttInspector` / `GanttToolbar` / `GanttTooltip` / `UnscheduledPanel` | 绘制产能与排程条，支持条目拖拽/缩放/选择、上下文动作、详情检查、时间窗口与筛选，以及待排产区拖放；待排产区和产能条位置、右键是否选择条目由宿主配置 | 语义 HTML / AntD；几何、时间、状态/颜色/标签、权限过滤后的动作、数据查询、拖放提交和路由由宿主注入 |
| 排程工作流组件（自动/计划排产、瓶颈、方案比较、手工排程、台账、甘特） | 保留排程参数与策略选择、计划工单/委外摘要、瓶颈计划/实际比较、What-if 方案采纳、工序/资源/班次选择、台账筛选/排序/状态动作与甘特拖放/缩放/下钻 | AntD / Pro Components 与业务甘特子组件；排产/计划 API、权限、字典、导航、错误/消息、刷新和拖拽提交由宿主 capabilities 注入 |
| `BatchReleaseModal` | 编辑生产计划批量下达草稿的数量与交期，保留受保护行筛选和提交后刷新 | Pro `ModalForm` / `ProFormList`；草稿查询/保存、日期序列化和成功提示由宿主注入 |
| `ImportDrawer` | 下载模板、上传 Excel、提交 Base64 文件、显示导入计数/错误并允许继续导入 | AntD `Drawer` / `Upload.Dragger` / `Result`；模板/导入服务及成功刷新由调用方提供 |
| `BackupDirectoryPicker` | 浏览业务服务机器的子目录、跳转上级/输入绝对路径、重试失败路径、展示回退上级路径并选择当前目录 | AntD Modal / `List` / `Spin`；服务端目录访问请求由宿主提供 |
| `MaterialTablePicker` | 弹窗内按物料分类、名称/编码搜索和服务端分页选择；支持单选/多选、跨页快照、选中数量、库存摘要和缩略图预览 | AntD `Modal` / `Tree` / `Tabs` / `InputNumber` + host `ResizableProTable`；目录、分类、客户库存、单位字典与全局分页配置由 `BusinessUiProvider.materialTablePickerCapabilities` 注入 |
| `BatchMaterialAddButton` | 用 `MaterialTablePicker` 批量追加新物料行；剔除已有 ID 和重复项、成功添加时移除空占位行、数量随选料传入，并报告行数上限溢出 | host `MaterialTablePicker` + AntD `App.message`；行生成、ID/空行识别和明细联动由调用方提供 |
| `DrawingFilesInline` / `FileUrlsInline` / `DrawingFilesGallery` / `PdfPreviewDrawer` | 保留业务附件、图纸行关联、分组预览/打印和 PDF 预览操作 | AntD Upload / Image / Drawer + React-PDF；授权文件能力由 `BusinessUiProvider` 注入 |
| `MaterialDrawingsPanel` | 管理物料图纸/附件列表，选中预览图片/PDF/GLB，并执行有权限门控的上传/删除 | AntD Image / Upload / Modal + host `PdfPreviewDrawer`；策略、文件服务、权限结果、名称/URL解析由宿主注入，GLB 可使用套件 `GlbModelViewer` |
| `GlbModelViewer` | 加载 GLB/GLTF 模型并提供旋转缩放、网格/线框切换、恢复视角和错误状态 | AntD 状态 UI + three `WebGLRenderer` / `OrbitControls` / `GLTFLoader`；宿主提供浏览器可读文件 URL 和名称 |
| `LongText` | 在表格单元格显示多行预览并按需查看全文 | AntD Popover + Typography / Modal |
| `RowActions` | 把表格行操作收纳进省略号菜单 | AntD Dropdown + Button；操作语义由宿主提供 |
| `TableSummary` | 按列对齐并固定展示宿主提供的表格字段合计 | AntD `Table.Summary.Row/Cell`；聚合口径由宿主提供 |

## 关键契约

### `SunxuWebProvider`

- **API**：`children` 必填；`appearance` 为 `light | dark`，缺省 `light`；`locale` 默认 `zhCN`；`componentSize` 使用 AntD `ConfigProviderProps['componentSize']`，缺省 `middle`，应用可在根 Provider 统一选择 `small` / `middle` / `large`；单个控件仍可用其公开 `size` 属性覆盖；`theme` 按 AntD `ThemeConfig` 做 token 合并；`workspaceFrame` 为 `container | host`，缺省 `container`。
- **尺寸 token**：默认主题将 `small` / `middle` / `large` 控件高度分别映射到 Sunxu 紧凑 32px / 标准 36px / 舒适 40px；宿主传入的 `theme.token` 可按公开 AntD token API 覆盖。
- **树节点间距**：默认设置 AntD `Tree` 的 `indentSize=12`、`switcherSize=24`、`titleHeight=24` 和 `paddingXS=4`，每层缩进 12px，保留 24px 展开区域并收紧节点间距。普通树与 `Tree.DirectoryTree` 的选中态使用主题主色背景和文字；目录树选中背景覆盖整行。宿主可通过 `theme.components.Tree` 覆盖，也可在局部 `ConfigProvider` 中调整。目录树导航可使用 `showIcon={false}` 和 `expandAction={false}`，由宿主处理分组点击。真实渲染效果 `UNVERIFIED`。
- **外框所有权**：`workspaceFrame="container"` 表示 Sunxu 页面容器拥有工作区外框并应用 `--sxw-workspace-gutter`；`workspaceFrame="host"` 表示宿主 shell 已经提供外框，页面容器不重复添加工作区外框。宿主只能有一个外框所有者；独立绘制内容面的复合组件可按自身契约提供内部 padding。
- **状态与恢复**：受控，不自行读写 localStorage 或系统偏好；宿主改变 `appearance` 即切主题。
- **可访问性/组合**：只增加 AntD ConfigProvider / App 上下文，不增加可见文案或额外导航层。

### 页面容器

- **API**：`ScreenContainer` 接收 `children`、`className`、`style`、语义根元素 `as`（`main | section`，默认 `main`）、`frame`（`inherit | page | none`，默认 `inherit`）和 `fill`（布尔，默认 `false`）。List/Form/Detail 容器同样接受 `frame` / `fill`，以及插槽 `toolbar` / `children` / `footer`；`ListScreenContainer` 额外支持 `inlineInset`（布尔，默认 `true`）和位于列表工具栏之前的 `pageToolbar`，默认使用标准横向内距；父级已拥有内距或明确需要全宽时设为 `false`；页级 `title` 默认保留语义标题但隐藏独立视觉页头，需显示独立标题时显式设 `titleVisuallyHidden={false}`；有业务价值的描述、面包屑和操作仍正常渲染。`PageHeader` 直接使用时标题默认可见。`headingLevel` 可用于嵌套预览，默认 `1`。
- **内容面**：`ListScreenContainer` 默认以 Ant Design `colorBgContainer` 绘制内容面，浅色主题为白色；它不改变外围工作区底色，调用方可通过 `style.backgroundColor` 覆盖。`ScreenContainer`、Form 和 Detail 容器不默认绘制内容面。
- **页面层级与间距**：`ScreenContainer` 是多模块页面的根容器，直接子模块按 DOM 顺序纵向排列，页面级间距由根容器的 `--sxw-page-gap` 统一拥有；默认回退为 `16px`，工作区宽度不超过 `767px` 时为 `12px`。`ListScreenContainer` 的根间距只分隔页头、紧邻工具栏和结果区；`children` 表示一个完整的结果内容，内部结果包装层不额外布局或添加间距。指标、对比、趋势、明细等多个并列页面模块应作为 `ScreenContainer` 的直接子项组合；不要把它们塞进 `ListScreenContainer` 后再给页面补局部 margin。若单一结果本身由多个子块组成，由该结果组件定义内部布局。
- **外框与内距**：`frame="inherit"` 跟随 `SunxuWebProvider.workspaceFrame`；`frame="page"` 自己拥有外框；`frame="none"` 假定父级/宿主拥有外框。嵌套容器使用 `frame="none"` 或 `layout="embedded"`。`ListScreenContainer` 默认在列表内容面内提供横向内距。当宿主提供外框且工具栏位于首行，或工具栏前只有页级工具行时，容器按 `--ant-padding-sm` 提供顶内距，默认 12px。父级已提供内容面内距或明确需要全宽时设 `inlineInset={false}`。嵌入式 `ProTableSun` 关闭内部内距，独立 `ProTableSun` 按自己的内容面契约布局。横向内距由 `--sxw-page-surface-inset` 控制，未设置时回退到 `--sxw-workspace-gutter`（桌面 24px、窄屏 16px）。
- **页级工具**。覆盖多个结果区的显示或操作入口通过 `ListScreenContainer.actions` 传给 `PageHeader`。隐藏标题时，若页头只含工具，保留语义标题并将工具紧凑排列在行内末端，空间不足时换行。没有可见页头内容时，容器只保留语义标题。原页面容器工具栏放在 `pageToolbar`；列表专属筛选放在其后的 `toolbar`，各表操作继续由所属 `ListSchema.toolbar` 配置。
- **填充高度**：`fill` 让容器成为确定高度的纵向 flex 容器（`height: 100%; min-height: 0; overflow: hidden`），`ListScreenContainer` 的 results 区同时成为可收缩的 flex 子项。仅在单列表视口页使用；长页面保持默认，由页面整体滚动。
- **状态**：容器不管理请求、加载、空结果或表单提交；对应内容由宿主传入。Form/Detail 的 footer 单独固定，内容滚动区不得覆盖它。
- **响应式**：外框由 `--sxw-workspace-gutter` 控制（桌面 24 px，窄屏 16 px）；内容面横向内距可独立由 `--sxw-page-surface-inset` 覆盖；列表工具栏在 768 px 以下换行并保持在结果区之前。
- **可访问性**：页面根使用 `main`，每页保留一个合适层级的语义标题；列表页的 `titleVisuallyHidden` 默认只隐藏视觉呈现，不从辅助技术树移除标题。页级操作由 AntD Button/Menu 提供语义和键盘行为。
- **组合语义**：应用外壳已经提供唯一 `<main>` 时，内层容器使用 `as="section"`；同一页面不得嵌套多个 main landmark。
- **邻接规则**：`ListScreenContainer` 的 `pageToolbar` 位于页头和列表工具栏之间，`toolbar` 紧贴结果区；不接受独立远置的 list action header。
- **渲染证据**：列表标题默认隐藏、显式显示的目录桌面与窄屏截图及 DOM 几何见 [`list-title-visibility-2026-12-01`](./verification/list-title-visibility-2026-12-01/README.md)；页面容器横向内距证据见 [`list-screen-inline-inset-2026-11-30`](./verification/list-screen-inline-inset-2026-11-30/README.md)。真实 MES Admin 业务路由的认证页面仍标记为 `UNVERIFIED`。

### `ProTableSun`

- `selectionController.summary` 可选接收宿主提供的汇总内容，仅在选中操作区显示于已选数量旁。宿主负责选中范围、数据完整性、加载与错误状态，组件不计算业务数量。内容随工具栏换行，未传入时保持原布局。

- **层级筛选树**：侧栏与抽屉的 Facet 树共用紧凑布局，每级缩进 12px，展开按钮区域宽 16px，侧栏内距和节点内容内距为 4px。叶节点保留对齐空间，沿用 Ant Design 的键盘操作、选中与展开状态。长标签可换行。节点可用 `searchText` 补充搜索文本，用 `description` 提供悬停提示和读屏信息。分组节点可设 `selectable: false`，仍可展开。目录“CRUD 列表工作台”的复杂列表提供层级示例。浏览器几何与交互尚未验证（`UNVERIFIED`）。

- **显式记录全选（可选）**：宿主提供 `selectionController.onSelectAllMatching` 时，全选本页后可选择全部筛选结果。宿主负责按当前查询解析全部可选记录，通过 `selectedRowKeys`、`selectedRows` 和 `selectedRowsCoverage: 'all-selected'` 回传，使用 `selectAllMatchingLoading` 与 `allMatchingSelected` 表达加载和完成状态。查询、权限范围变化时宿主须取消解析并清空选择。适合要求显式记录的接口，查询级动作优先使用下述契约。

- **查询级选择（可选）**：宿主在 `selectionController` 传入 `bulkSelection` 和 `onBulkSelectionChange`，并提供当前已应用查询的 `matchingSelection`。使用 `{ queryKey, selectableCount }` 表示已知可选数，使用 `{ queryKey, matchingCount }` 表示待服务端校验的匹配总数。后者在执行前由宿主展示预检结果或逐项校验说明。不提供时保留原有显式行 ID 行为。提供后由 `bulkSelection` 唯一控制选择，旧 `onChange` 不再接收选择事件。其类型为 `{ mode: 'explicit', keys }` 或 `{ mode: 'all-matching', queryKey, excludedKeys }`。查询标识由宿主生成并与实际筛选、固定上下文和授权范围绑定，分页和纯排序不改变标识。
- **批量请求**：`toListBulkRequestSelection(selection, filters)` 将选择转换为 `{ mode: 'explicit', ids }` 或 `{ mode: 'all-matching', filters, excludedIds }`。宿主校验 queryKey 后传入去除分页的已应用领域查询。转换不会请求列表；服务端负责按权限和租户范围解析查询并执行。宿主负责动作授权、预检、幂等及作业进度。切勿逐页拉取记录用于全选。
- **验收**：查询匹配数展示已通过类型与构建检查，浏览器渲染尚未验证，标记为 `UNVERIFIED`。
- **交互**：表头复选框只控制本页可选记录。全选本页后，具备支持能力的动作且其他页仍有可选记录时，显示“选择全部 N 项”。全选后翻页保持范围，取消单条或本页会增加排除项；可再次选择全部或清除选择。提交新的关键词、筛选、范围或固定上下文时清空选择。过期数据或请求中禁止调整选择和执行批量操作。
- **动作边界**：仅对确实支持查询级执行的 `batchActions` 或 `toolbar.export`（`scope: 'selected-rows'`）设置 `supportsAllMatching: true`。动作、预检和导出从 `selection.bulkSelection` 读取范围；全选时 `selectedRowKeys` 为空且不包含完整记录。`batchActions.maxSelectedCount` 可配置单次上限；超过时禁用动作并显示上限，执行入口也会再次校验。服务端必须重新验证查询范围、排除项、权限和状态。全选完成后清空；部分结果按返回的失败/跳过项保留显式 ID。请求失败保留选择供恢复。业务确认与幂等由宿主负责。
- **证据**：目录提供“选择全部筛选结果”场景，覆盖翻页、排除、预检及执行。静态类型检查与构建可验证契约，实际浏览器交互为 `UNVERIFIED`。

- **首行工具栏间距**：页面级内容面已经提供顶部内距时，若结果工具栏是工作台中的首行，省去结果工具栏额外的 8px 顶内距；保留内容面内距、工具栏底部留白和结果区间距。上方已有主范围行或视图栏时保留原有行间距；嵌入式列表不受影响。
- **滚动传递**：`layout: 'embedded'` 的列表随页面内容自然增长，表格只约束横向滚动，纵向滚轮继续滚动宿主页面。`height: 'fill'` 的视口列表由表体拥有纵向滚动，并在工作区边界停止滚动传递。
- **横向滚动条**：列表保留浏览器原生滚动与键盘操作。支持 WebKit 滚动条样式的浏览器使用 18px 横向轨道和至少 36px 的滑块宽度，便于抓取与连续拖动；其他浏览器使用系统滚动条。实际拖动表现需在目标浏览器验证。
- **运行态证据**：目录包含页面级首行工具栏场景；本次未启动浏览器测量页面几何，实际浏览器渲染标记为 `UNVERIFIED`。
- **加载反馈**：首次请求和查询切换使用 Ant Design Table 自带的 `loading` 状态；切换查询时保留最近一次成功结果，不再额外渲染过期结果提示。请求失败仍使用 `requestError` 展示错误与重试入口，且可用 `staleResult.label` 说明当前保留的数据来自上一次成功请求。

- **统一筛选栏**：`ProTableSun` 只使用一套紧凑筛选工具栏；关键词通过 `query.keyword` 配置并固定在结果工具栏。快捷条件的内置字段直接在工具栏呈现对应的 Ant Design 基础控件；注册的自定义 renderer 按其公开契约呈现，不再用按钮打开筛选弹层；无显式占位文案时使用字段标签，字段标签仍提供可访问名称。关键词、状态 Tab 和快捷筛选控件共用表格密度映射：`compact` → `small`、`middle` → `middle`、`comfortable` → `large`；触屏端快捷控件和状态选项仍保留 44px 最小命中尺寸。条件区使用响应式栅格，优先排成一行，最多两行；超出容量的条件与 `surface: 'advanced'` 字段进入同一个筛选抽屉。`inline`、`hybrid`、`advanced` 只控制快捷候选字段范围。快捷筛选值变化后经 300ms 防抖自动提交；高级筛选抽屉保留待应用草稿，“应用”提交，“取消”放弃；关键词由用户按 Enter 提交。列表工具栏不显示通用“查询”按钮。状态 Tab 紧跟关键词，直接切换并查询。筛选入口角标统计抽屉中的已应用条件；筛选栏不额外增加已应用条件摘要行。`query.quickFilterDismissal` 保留作旧 schema 源码兼容，不再生效。重置图标按 `resetScope/resetTo` 清理查询状态，并提供 Tooltip 与 `aria-label`。`query.filterPresentation` 暂时保留以兼容旧 schema，但已废弃且不再切换呈现。
- **批量选择操作布局**：有选中记录时，选中数量、批量动作和清除选择在查询及列表工具栏下方、表格上方独占一行；无选中记录时收起。窄容器内操作自动换行。选中数量与动作以紧凑浅色分组区分。按钮使用 AntD `Button size="small"`，保留原有换行、禁用原因、执行/loading 状态、预检/确认、跨页选择、失败项重试和清除选择行为；样式不改变查询、选择或操作流程。
- **结果工具栏扩展**：`toolbarLeadingContent` 只承载列表操作和非查询的视图切换；日期、文本、选择等查询控件必须声明在 `ListSchema.fields[].filter` 和 `ListSchema.query.fields`。组件包提供 `check-list-custom-filters` AST 检查器，消费端必须把它接入 lint 和生产 build；它会拒绝工具栏中的常见查询控件，不能通过页面级忽略注释绕过。完整规则见[列表筛选硬约束](./list-filter-hard-contract.md)。

- **异步能力与工具栏**：当动作依赖列表响应时，`actionAvailability.visibleWhen` 可在能力未知时隐藏动作。工具栏或导出动作的 `actionAvailability.label` 与显隐读取同一份已应用的结果能力。配置了 `visibleWhen` 的列、汇总和动作仅在回调明确返回 `true` 时显示。
- **首次表头**：启用 `states.loading.deferHeaderUntilFirstResult` 后，请求模式的表头与列设置等待首次成功响应。适合按响应决定金额列等结构的台账。首次失败仍显示错误和重试，后续刷新保留已加载表头。

- **工具栏溢出菜单入口**：当 `toolbar.overflow` 存在可见动作时，以无边框三点图标按钮打开菜单；按钮的 Tooltip 与 `aria-label` 均为“更多操作”，菜单项继续显示宿主提供的动作名称，并沿用 `onToolbarAction`、可见性、禁用态和加载反馈。

- **职责**：标准业务列表的 schema 驱动复合组件。它固定工作区结构和交互，用 Ant Design `Form`、`Table`、`Input`、`Select`、`DatePicker`、`Drawer` 等基础控件渲染；不请求宿主服务、不判定权限、不承载业务增删改副作用。ProTable、ProForm 的 schema 和交互设计用于参考，不复制其源码或封装其运行时。
- **页面容器所有权**：`ProTableSun` 内部已组合 `ListScreenContainer`，标准单列表路由直接返回 `<ProTableSun />`，不得在外面再包 `ListScreenContainer` 或页面级 `<div>`。页标题、描述、面包屑和页级操作通过 `pageHeader` 传入；提供 `pageHeader` 表示此实例是路由级列表，内部容器拥有页面横向内距。原页面容器工具栏通过 `pageToolbar` 保留在页头和列表工具栏之间，提示、统计或其他页级内容通过 `pageContentBefore` 保留在结果工具栏之前；列表工具栏中的宿主操作与视图切换继续使用 `toolbarLeadingContent`。嵌入列表不传这些页面级 props，并用 `schema.layout="embedded"` 继承父级内容面。
- **填充高度宿主契约**：`schema.height="fill"` 会让内部 `ListScreenContainer` 输出 `.sxw-screen--fill`，并让工作台测量结果区、固定表头和分页高度。宿主路由容器必须在该标记存在时保留确定高度：从路由内容区到列表根的每层 flex 子项均需 `min-height: 0`，内容区需可收缩；普通长页面没有填充标记时继续自然增长。组件会把高度传递到 Ant Design Spin、Table 和实际表体滚动区，因此短数据和空数据也占满表头与分页之间的可用空间；只有表体独立滚动。消费端应将这段适配放在通用路由/页面容器，而不是逐页补高度或额外包裹列表。
- **状态列**。内置 `display: "status"` 使用与详情状态一致的 `StatusDisplay`，从 `valueMap` 适配业务文案和颜色。`tag` 继续沿用相同呈现以兼容既有配置。
- **字段组件复用**。简单列和筛选使用 `ListSchema` 的内置展示与控件。复杂列通过 `table.rendererKey` 引用 `renderers.cells[key]`，单元格、展开行、汇总、空态和自定义图标可以用 `ListSchemaForRenderers<ListSchema<...>, typeof renderers>` 从各区注册表推导 key。独立工具栏控件等组合沿用对应的公开入口。
- **自定义筛选**。宿主用 `satisfies ListFilterRendererRegistry` 声明领域控件映射，并在真实列表的 `field.filter` 使用 `createListCustomFilter(registry, { rendererKey, rendererProps, ...filterOptions })`。注册函数接收 `ListFilterRendererContext` 与自己声明的 props。调用时检查 key、必需 props、属性和值类型；仅声明 context 的 renderer 不接受额外 props。工作台渲染绑定的函数，保留现有值、change、禁用、id 和错误关联。控件配置随 schema 从宿主传入，不进入查询或保存视图。旧版字符串映射继续为已有调用提供运行时缺失诊断。参见[组件目录与归一化接入](./component-usage-policy.md#组件目录与归一化接入)。
- **公开 props 与配置入口**：props 类型为 `ProTableSunProps<Row, FilterValues, Summary, Key, ValuePaths, Capabilities, ActionKey>`；`schema: ListSchema<Row, FilterValues, Summary, Key, ValuePaths, Capabilities, ActionKey>` 是唯一的列表 UI 描述入口。`pageHeader` 只用于路由级列表，承载标题、描述、面包屑和页级操作，并让 `ProTableSun` 自己拥有页面列表容器；`pageToolbar` 和 `pageContentBefore` 用于保留原容器内的页级控件与提示/统计内容；嵌入式列表省略这些 props。其余顶层包括 `id/schemaVersion/layout/height/rowKey/fields/dynamicFieldSets/query/scopes/table/pagination/selection/rowActions/toolbar/views/states`。`id` 与 `schemaVersion` 标识当前列表定义；任一变化都会结束旧实例、取消未完成请求并重置内部查询、选择、临时列与视图状态，单纯刷新数据调用 `ref.refresh()`。模式化列表由宿主传入当前 schema 和对应视图 controller。`query.keyword` 声明输入内容和宽度配置，工作台在结果工具栏管理草稿、已应用值和提交。`layout="embedded"` 可省略页面级边界以继承宿主画布。字段目录用稳定 `key/title`，字段可独立声明 `table`、`filter`、`display/displayFormat`、`dataIndex` 或 `getValue`；`ValuePaths` 为字段 key 标注 `FilterValues` 的嵌套路径类型，字段的 `filter.valuePath` 声明运行时路径，两者配合让 `valueCodec` 按路径值类型检查并让运行时读写同一路径。`Capabilities` 显式描述宿主/领域已合成的响应能力；未声明时使用 `object`，要读取具体能力必须传入结构化类型。`ActionKey` 为行点击、行操作、工具栏、批量、重试和导出的动作键提供统一类型。默认不接受 `tableProps`、其他 JSX 结果插槽或 Pro schema 转换入口；唯一 JSX 组合缝为可选 `toolbarLeadingContent`：宿主通过它提供结果呈现控件，组件把它置于结果工具栏主操作之前、次要动作之前，控件值、权限和回调由宿主管理，列表结构和命令仍使用 schema。
- **筛选 API**：`query.mode` 为 `inline | advanced | hybrid`，只控制快捷候选字段范围；`query.fields` 选择启用的字段；`query.groups`、`keyword`、`searchable`、`columns`、`resetTo/resetScope` 和 `initialValues` 配置抽屉检索、分组、排版及重置行为。快捷字段自动提交；高级字段在抽屉中编辑并通过“应用”提交。快捷区和抽屉读取同一重置范围。`resetTo: 'activeView'` 以当前视图快照叠加 schema 初值。字段的 `filter` 支持 text、number、select、multiSelect、treeSelect、date、dateRange、dateTime、boolean 和有注册 renderer 的 custom；选项为 `options` 或 `optionSourceKey` 二选一。`valuePath` 支持非空嵌套路径；初始化按字段路径合并 `query.initialValues`、启用视图的筛选快照和 `initialQuery.values`，后者优先。`filter.clearable: false` 用于必填查询上下文：逐项标签不可移除，清空全部会保留当前值（缺失时回退到 schema 初值）。依赖变更会递归清除下游查询值，`clearOnDependencyChange: false` 可保留指定值；空值会在提交时归一化移除。远程候选按字段、依赖、筛选上下文和固定上下文隔离；声明的依赖或固定上下文变更时关闭旧候选菜单、清除旧候选缓存并取消旧请求。同一候选范围内重复值更新标签等元数据，搜索保留当前已选标签。`scopes.primaryTabs/statusFilters.ariaLabel` 为各自范围提供可访问名称；主分类范围默认使用独立范围行，状态范围通过结果工具栏中的 Tab 直接切换。字段数默认达到 21 项时启用筛选字段查找和分组跳转，可通过 `searchable` 调整。
- **已选选项名称**：`ProTableSun` 使用 `optionSources` 解析已应用筛选值的名称，初始化、目录带入及保存视图恢复均适用，即使对应字段不可见也会解析。查询与保存仍使用原值。分页来源默认逐页查找已选值，数据量较大时通过 `optionLabelResolvers[optionSourceKey]` 提供按 `selectedValues` 批量查询名称的能力。解析随筛选值和固定上下文变化取消旧请求。加载失败提供重试，未找到时显示名称不可用；静态选项缺失时同样不展示内部值。示例见 `examples/catalog/ProTableSunPage.tsx`。
- **场景组件边界**：列表内筛选由 `ListSchema.query`、字段 `filter` 和 `scopes` 描述；由 `ProTableSun` 内部渲染。主分类范围默认位于工具栏之前，状态范围纳入工具栏；快捷字段按剩余容量显示，其余进入同一筛选抽屉。页面级条件由宿主持有其值与候选，并把已提交值映射到各列表的 `fixedContext`。独立筛选的组件选择见[按场景接入字段](./component-usage-policy.md#按场景接入字段)。
- **自适应筛选呈现**：`mode="inline"` 将全部字段作为快捷候选，`mode="hybrid"` 按 `surface` 选择候选，`mode="advanced"` 将字段全部放入筛选抽屉；`frequency` 控制候选优先级，宽度不足或超过两行容量的快捷字段也进入同一抽屉。组件按实际工作区宽度确定栅格列数，桌面优先单行，最多两行；窄容器缩小列数并保留抽屉入口。保存视图负责查询快照。关键词和筛选入口位于结果工具栏。筛选入口为无边框图标按钮，提供 Tooltip、无障碍名称和已应用字段数量徽标；角标在按钮行内下移，避开 fill 列表工作面上沿的裁切边界。
- **筛选入口状态**：默认文字色；hover/pressed 只改变图标颜色，不出现底色、边框或阴影；键盘 `focus-visible` 显示清晰焦点环。组件目录真实渲染截图与 DOM 状态记录见 [`filter-trigger-states-2026-11-30`](./verification/filter-trigger-states-2026-11-30/README.md)。
- **已应用条件呈现**：已应用条件摘要只在筛选抽屉正文顶部显示，不额外占用列表工具栏纵向空间；`filter.clearable: false` 的条件保留显示但不可逐项移除。存在这类字段时，清空按钮显示“清空其他筛选”并保留其值；没有可清条件时不显示清空按钮。
- **筛选值文案**通过 `filter.formatValueLabel?: (value: CodecValue) => string | undefined` 配置。回调接收字段完整的已应用值（日期范围和多选均接收整个数组）。返回的文案用于抽屉中的已应用条件摘要、移除按钮的可访问名称及组件推导的空结果范围。返回 `undefined` 时使用内置文案。回调应将输入视为只读，查询、控件和视图快照使用字段原始值。目录「嵌套筛选契约」可通过「建档日期」验证日期范围的文案。
- 筛选抽屉和快捷筛选区中的文本、数字、选择和日期类内置控件填满所在字段宽度；抽屉内同列字段的左右边缘保持对齐。目录「嵌套筛选契约」可查看日期类控件与其他字段的排版。
- **筛选分组导航**。通过 `query.groups` 定义业务分组，用 `filter.groupKey` 指定字段归属，快捷字段移入抽屉后沿用该归属。抽屉中至少有两个有标题且含可见字段的分组时，在抽屉标题下方显示与抽屉等宽的分组导航，当前分组以主色下划线标识。字段区域独立滚动，导航始终可见；窄屏导航可横向滚动。点击或键盘激活后滚动到对应组，手动滚动时同步当前分组，其他组保持展开。搜索匹配字段名和分组名，不会清除草稿或触发列表查询。无匹配时显示空态。已应用条件、搜索、导航和分组间隔 16px，组标题与字段间隔 12px。目录「嵌套筛选契约」可检查单组、多组和搜索结果，浏览器布局证据为 UNVERIFIED。
- **筛选抽屉布局**：`query.drawerWidth` 默认为 720 CSS px，抽屉自动限制在视口宽度内。视口不足 768 CSS px 时默认一列，其他视口默认三列。`query.columns.breakpoints` 优先使用对应断点的列数，`query.columns.default` 可覆盖宽视口默认值。已应用条件摘要在字段检索和筛选分组之前。日期范围浮层靠近视口边缘时自动移入可视区，超出可用空间的日历内容可在浮层内滚动。预设、手输日期与提交语义使用原有日期范围契约。
- **范围、列表和列**：`scopes.primaryTabs/statusFilters/facet` 分别表达互斥结果范围、状态与层级目录；各自可声明默认值及是否属于视图快照。独立主范围行、目录入口和视图栏位于结果工具栏之前。结果工具栏将关键词、状态 Tab 和可见快捷条件按序放在左侧，列表操作靠右。状态 Tab 的实际宽度参与快捷字段布局，超出容量的结构化字段进入筛选抽屉。空间不足时工具栏内成组换行，超长状态组可横向滚动。存在高级筛选抽屉时，已应用条件摘要位于抽屉顶部，不在列表工具栏另占一行；没有主范围时不保留弹性占位。`table.ariaLabel` 必填，同时作为结果表格与可滚动区域的可访问名称；横向或纵向溢出发生在 Ant Design 实际滚动节点时，工作台会给该节点设置 `role="region"` 和 `tabIndex=0`，让键盘用户聚焦并滚动表格。`table` 描述密度、行号、固定表头、滚动、虚拟化、列分组、行点击/行视觉、树行的 `childrenColumnName/defaultExpandAllRows`、详情展开行和汇总；详情展开内容通过 `table.expandable` 配置。列级 `table` 配置列宽与最小/最大宽度、固定、对齐、换行/省略、复制、导出、局部/远程排序、`sortPriority` 多列优先级及服务端 `sortKey`。`table.kind: 'actions'` 显式标记业务自定义操作列；字段名和 renderer 名称不推断行为。`table.sortMode` 默认 `multiple`；设为 `single` 时，查询初值、视图快照和后续查询统一只保留最高 `sortPriority`（没有优先级时取第一项），用户点击另一列会替换当前排序，回调、request 与保存视图快照均只包含这一项。分组只声明字段成员，组位置由有效顺序中的首个可见成员决定，组内字段按有效顺序排列；列设置和视图快照都可保存显隐、顺序、宽度与固定位置，未锁定列用 `fixed: false` 显式清除 schema 固定，锁定列仍遵循 schema。列宽恢复和拖动均遵循声明的最小/最大边界；建议至少留一列自适应（运行时不强制）。可调整列宽的表格默认使用 `schema.id` 生成稳定的本地宽度 key；`table.columnWidthPersistenceKey` 可提供兼容 key 或设为 `false` 关闭。宽度保存在 `localStorage`；本地列宽是无视图布局时的回退，活动视图明确包含列布局时按视图快照恢复宽度。列设置重置会清除本地宽度缓存。密度入口只在结果工具栏出现。字段 renderer 通过 `table.rendererKey` 关联 `renderers.cells[key]`，接收 `{ value, row, index, capabilities }` 并只返回单元格内容；summary renderer 与扩展行 renderer 也接收只读 capability 快照。`visibleWhen` 可在列和 summary 字段上声明能力门控，保存视图列偏好不能覆盖列门控。`copyable` 对文本、数字、日期、标签和 valueMap 标签一致生效；日期 `timeZone` 使用 IANA 时区转换，`dateFormat` 使用 Day.js 格式。`dateTime` 筛选值序列化为 `YYYY-MM-DD HH:mm:ss` 本地墙上时间字符串，不转成 UTC 时间点。`pagination.mode` 为 `none | offset | cursor`，默认 `offset`；`none` 请求一次完整数据且不渲染分页控件，`showSizeChanger: false` 在 offset 和 cursor 模式均隐藏页大小控件。cursor 前后页、页大小、筛选与排序只在请求成功后提交游标、页码和历史；失败时保留原页，重试会重放失败的请求。`selection`、`rowActions`、`toolbar` 分别描述行选择/批量动作、操作列和列表级动作；`onInvalidated` 仅在组件观察到 scope 改变时回调。
- **列设置排序**：`table.columnState.orderable` 默认 `true`，列设置抽屉通过列名前的手柄拖拽调整顺序。手柄支持键盘排序，点击可打开上移/下移菜单。显式设为 `false` 时隐藏手柄；`lockedKeys` 列保持位置，其他列不可跨越锁定列。排序沿用现有列偏好和视图快照，取消拖拽不提交。拖至列列表外松手或按 Esc 会取消排序并保留抽屉。触屏手柄至少 44×44px。目录复杂列表已在 1440×900 桌面和 390×844 触屏模拟下验证拖拽、键盘、菜单及取消。
- **操作列布局**由组件统一管理。`rowActions` 和标记为 `table.kind: 'actions'` 的自定义列显示时均固定在最右侧，宽度统一为 48px。操作列不参与列设置、重排或拖动。schema、视图快照、宿主偏好和本地列宽缓存不能覆盖标准宽度。
- **空结果查询范围**：成功查询得到空结果时，列表显示已应用的关键词、筛选和非默认范围。宿主可随 `ListRequestResult.emptyScope` 提供实际生效的隐含条件或规范化值。条目使用 `key`、`label`、`value`；与筛选同 `key` 的宿主值覆盖组件推导值。范围随当前成功请求一起更新，错误、过期结果和未配置状态沿用各自提示。当筛选抽屉可用且空态未配置可见主操作时，「调整筛选」打开同一筛选抽屉。目录「空结果后查询失败」可验证该组合。
- **过期结果错误**以当前查询与最近一次成功查询是否一致为准，保留的 0 行结果也适用。失败面板优先使用 `states.staleResult.refreshActionKey`，仅在结果未过期时使用 `states.requestError.retryActionKey`。
- **数据 API**：二选一使用 `request(params, { signal, reason, currentCapabilities })` 或受控本地 `dataSource`。请求参数统一包含 `applied.values/keyword/fixedContext/scopes/sort` 与 `pagination`；`reason` 区分 `initial/keyword/filter/scope/view/sort/pagination/refresh`；`currentCapabilities` 是最近一次成功响应的只读能力快照，供领域适配映射下一次请求，不可作为授权判定。结果必须包含 `data` 数组，offset 分页还必须返回非负整数 `total`，cursor 可返回 `nextCursor/previousCursor`，并可返回 `summary` 和只读 `capabilities`。请求成功后数据、summary 与 capabilities 一起提交；失败、取消和无效响应不会替换能力快照。summary 字段的聚合口径由 schema 声明，服务端结果汇总只使用 request 返回值。空结果可用 `emptyKind: 'not-configured'` 明确表示上游尚未配置；标题、说明和动作由 `states.empty['not-configured']` 配置，普通空结果仍按已应用查询区分无数据与无匹配。缺少 offset `total` 会进入请求错误状态，不会把当前页长度冒充总数。`dataSource` 场景若声明查询、排序、范围或分页，必须提供 `queryController`；刷新入口需通过 `onRetry` 或 `onQueryChange` 接入宿主。宿主负责服务映射、业务权限、选项 API、路由、导出和操作副作用；组件会报告缺少 handler、schema 引用错误等诊断。
- **宿主控制器和回调**：`initialQuery`、`fixedContext`、`optionSources`、`renderers`、`viewController`、`selectionController`、`preferences`、`actionAvailability` 是显式接缝；宿主未提供 `preferences` 时，组件将列显隐/顺序/固定、密度和每页条数按 `schema.id` 保存在浏览器本地；传入该 controller 时由宿主负责持久化。筛选值、范围和排序不会写入这份本地偏好。`renderers.cells[rendererKey]` 接收 `{ value, row, index }` 并返回单元格内容；`fixedContext` 由宿主持有并随请求发送，变化会重查第一页并保留筛选值。受控本地列表只在已应用查询实际变化时同步表单，等价查询对象重建不会清除未提交草稿。动作经 `onAction/onRowAction/onToolbarAction/onBatchAction/onPrepareBatchAction/onExport` 注入，查询变化、请求错误和 schema 诊断经 `onQueryChange/onRequestError/onSchemaDiagnostic` 通知。`ref` 提供 `refresh/submitQuery/resetQuery/getAppliedQuery/clearSelection/focusFilter`，focus 只定位已配置的查询字段并先打开其可见区域。
- **动作和权限路径**：工具栏、导出、空态、配置 action key 的重试/过期刷新以及行点击都按 action key fail-closed；`actionAvailability[key].visible` 必须为 true，`visibleWhen` 与静态权限同时满足才显示，`disabledWhen` 可由当前 capabilities 禁用动作。`ActionKey` 泛型贯穿 schema、actionAvailability 和回调；`rowClickActionKey` 复用 `onRowAction`，支持 Enter/Space，并忽略行内链接和控件。禁用入口保留宿主原因供键盘和辅助技术读取；入口显隐不代替服务端授权。
- **工具栏图标动作**：`toolbar.primary.iconKey` 在主按钮文字旁显示装饰图标，`plus` 由组件内置，同名注册图标可覆盖。次要动作默认只显示文字。非危险次要动作设为 `icon-only` 且能解析图标时使用无边框 `HeaderActionButton`，以 Tooltip 和 `aria-label` 提供操作名。无法解析图标时显示文字按钮。图标按钮不叠加可见文字、边框、底色或阴影；状态色、键盘焦点环和桌面/触屏命中尺寸遵循设计规范。`label` 始终必填并由宿主提供，权限和副作用仍由宿主控制。
- **列表导出动作**：`toolbar.export.labelMode` 默认为 `icon-only`，采用 `HeaderActionButton` 与下载图标；解析后的 `label` 同时作为 Tooltip 和 `aria-label`，保留动态权限/金额文案。设为 `visible` 时继续显示图标与标签。两种呈现共用同一 `actionKey`、权限可见性、禁用原因、加载状态、选中行约束和 `onExport` 回调；样式变体不改变导出范围或列配置。
- **声明式行操作**由宿主通过 `rowActions.getActions(row)` 提供。`ProTableSun` 按当前表格结果计算菜单项，使用同一份 `actionAvailability` 解析结果决定列与菜单的显隐。结果中至少一条记录有可见动作时显示操作列，有动作的行使用单个三点菜单。禁用但可见的动作计入判断，保留宿主提供的禁用原因。没有可见动作时省略表头和整列。筛选、刷新或翻页期间如果表格仍展示上一份结果，沿用该结果的操作列，新结果生效时同步更新。显隐沿用已有动作声明，由组件自动处理。确认和执行仍由宿主负责。
- **自定义操作列**通过 `table.kind: 'actions'` 声明，renderer 可返回 `RowActions`、使用它的 `DocumentActionsDropdown` 或静态状态。动作已经能从列表结果确定时优先用 `rowActions`。按需取动作或自定义内容的列可通过已有的 `table.visibleWhen` 消费宿主提供的能力，renderer 负责单元格内容。
- **选择和导出**：`selectedRowsCoverage` 必须如实声明 `all-selected`、`current-page-only` 或 `keys-only`；组件只把所声明范围的 rows 放入动作上下文，不补取缺失行或用当前页伪装全量。当前查询导出只包含应用筛选/范围/排序，不包含 pagination；列快照按导出范围筛选并按当前顺序排列，能力隐藏的字段在 `visible` 与 `all-exportable` 两种模式下都不会进入导出上下文。选中行导出的跨页 keys/rows 由宿主提供或解析，导出权限在按钮渲染和回调执行时都会检查。
- **保存视图快照**：`views.snapshot` 是快照白名单；只保存和应用其中声明的 `scope/filters/keyword/sort/columns/density/pageSize` 类别。筛选值进一步限于 `query.fields`，范围值限于声明为 `persistence: 'view'` 的范围，列配置限于 schema 中的表格字段；未列出的类别和未知列不进入当前查询。快照的 schemaVersion、动态字段版本和形状须有效，否则保留现有视图与查询状态。列快照支持 `fixed: false` 清除未锁定列的 schema 固定；活动视图根据 `views.snapshot` 管理列和密度草稿。旧视图缺少相应值时读取个人偏好或 schema 默认，编辑后通过视图栏保存，恢复当前视图默认时丢弃该草稿。快照未声明的偏好仍由宿主 `preferences` controller 或组件本地存储管理，重置时组件还会清理单独保存的本地列宽。目录「成品核对」可试用旧视图补存列与密度的流程，当前渲染为 `UNVERIFIED`。
- **视图与结果能力**。保存快照和比较视图改动时，列配置和排序遵循字段的 `table.visibleWhen`；可用列的显隐、顺序、宽度和固定位置照常保留。请求模式在结果能力确定前使用可用的排序。首个结果允许保存的视图排序时，组件会重新按该排序请求，期间提交的新查询优先。
- **本机列宽**。配置 `viewController.columnWidths: 'device'` 时，列宽拖动和列设置里的宽度输入共用当前浏览器的列表列宽。切换视图、保存和刷新时读取同一份宽度；列显隐、顺序和固定位置继续随视图保存。列宽编辑立即生效，视图快照和未保存提示均忽略宽度。清空某列宽度恢复 schema 默认，恢复列设置清除当前列表的本机列宽。`table.columnWidthPersistenceKey: false` 时，宽度保留到当前列表卸载。目录「本机列宽与个人视图」提供试用场景，实际渲染为 `UNVERIFIED`。
- **保存视图状态与并发**：`viewController.activeId` 是宿主指定的已应用视图；变更为可用视图 ID 时，组件加载该视图快照并同步查询、结果、选中标签及快照列/密度。运行期间宿主将具体 ID 清空为 `undefined` 时，只清除选中标签并保留当前查询和结果；首次加载时若未指定 ID，则按可用默认视图初始化。用户在视图栏选择视图时，组件先请求候选结果再调用 `onApply(id, { signal })`；宿主成功后更新 `activeId`，组件才一起提交查询与结果。新查询或新视图会使旧 signal 中止并废弃旧应用序列；宿主异步 `onApply` 必须遵守 signal，不得在取消后继续改写 `activeId`。迟到的旧列表响应或宿主回调不得覆盖新查询、结果、页码、加载或错误状态。无效或不兼容的宿主 ID 会报告错误并保留当前应用状态。
- **保存视图失败恢复**：应用候选视图失败时，视图栏保留当前查询与结果并提供重试。重试再次申请这个候选视图；用户提交新查询或切换其他视图时，旧的失败与重试状态随之清除。视图目录加载失败时的重试由宿主 `viewController.onRetry` 负责。
- **保存视图变更与冲突**：覆盖保存、重命名、删除和设默认均携带 `expectedVersion`；只有成功响应更新本地记录，冲突、拒绝或异常保留现有记录和查询状态。另存成功须返回记录且宿主须同步更新 `items` 与 `activeId`。删除当前活动视图应由宿主拒绝，或在成功时同步指定回退 ID/清空 `activeId`。重排提交当前 ID 的完整排列；宿主成功返回前更新 `items`，冲突应 reject，组件发现弹窗打开期间列表已变更时会拒绝提交旧顺序。
- **无兼容边界**：不接受旧 `tableProps`、`renderTable`、`results`、`proTableSearch`、`advancedFilters`、`primaryTabs` 等插槽 props，不提供 ProTable/ProForm schema 自动转换，也不为旧签名保留废弃别名。历史页面迁移时按业务价值映射到新 schema，旧存储偏好由宿主一次性迁移；专属单据明细、可编辑表格等不符合只读标准列表职责时留在对应业务组件。
- **布局与交互**：`schema.layout="page"` 绘制页面级工作面并应用标准横向内距；`schema.layout="embedded"` 使用透明、无内部横向内距的根节点继承父级内容面和内距，由宿主负责可见工作面与唯一一层内容留白；`schema.height="fill"` 适用于父级明确提供高度的单列表视口页，分页与表头可见，短数据与空态下表体仍填满剩余高度并在表体内部滚动。密度只在结果工具栏提供入口，设置 Drawer 管理列显隐、顺序、宽度和固定位置。快捷筛选使用响应式栅格；筛选图标只在有抽屉字段时显示，保存视图启用时与视图管理操作同行。范围/状态、Facet、视图和列表操作按工作区宽度组织，结果区操作紧邻结果区；Facet 在侧栏和窄屏 Drawer 中复用同一内部树组件，节点整行响应，数量靠右对齐，长名称可换行，缩进和选中态使用局部主题配置。本次 Facet 紧凑布局尚无渲染证据，标记为 `UNVERIFIED`。配置在工具栏的主范围 Tab 位于右侧操作组开头，随后是宿主 `toolbarLeadingContent`、主操作和次要动作；大量筛选字段提供检索和分组定位。控件使用上游语义、键盘和无障碍行为，查询提交失败聚焦首个无效字段。
- **使用示例与证据**：完整可运行的 schema、服务端请求、保存视图、列偏好、选择和表单编辑示例见 `examples/catalog/ProTableSunPage.tsx`。当前代码公开 API 以 `src/components/listSchema.types.ts` 为准；能力显隐、汇总联动及桌面/手机溢出证据见 [`docs/verification/protable-sun-capabilities-2026-11-30/README.md`](./verification/protable-sun-capabilities-2026-11-30/README.md)；发票台账桌面/移动布局、键盘横向滚动与单元格导航证据见 [`docs/verification/business-invoice-detail-ledger-2026-11-30/README.md`](./verification/business-invoice-detail-ledger-2026-11-30/README.md)；目录根路由的桌面/手机、Drawer、Facet、复杂视图和 fill 几何证据见 [`docs/verification/list-schema-2026-11-28/README.md`](./verification/list-schema-2026-11-28/README.md)；ProTableSun 列、呈现、摘要与密度专项证据见 [`docs/verification/protable-sun-domain-2026-11-28/README.md`](./verification/protable-sun-domain-2026-11-28/README.md)；自适应筛选、保存视图模式及桌面/移动布局证据见 [`docs/verification/protable-sun-adaptive-filter-2026-11-29/README.md`](./verification/protable-sun-adaptive-filter-2026-11-29/README.md)；筛选角标与保存操作布局见 [`docs/verification/filter-badge-save-toolbar-2026-11-30/README.md`](./verification/filter-badge-save-toolbar-2026-11-30/README.md)，修正后的相邻间距跟进记录见 [`docs/verification/filter-badge-save-toolbar-2026-12-01/README.md`](./verification/filter-badge-save-toolbar-2026-12-01/README.md)；嵌入式列表单层横向内距与桌面/窄屏 DOM 几何见 [`docs/verification/protable-embedded-inset-2026-11-30/README.md`](./verification/protable-embedded-inset-2026-11-30/README.md)。真实 MES 业务路由、读屏器、深色主题和未覆盖的交叉组合标记为 `UNVERIFIED`。
- **本地偏好与视图优先级证据**：未传 `preferences` controller 的本地列宽、列显隐、刷新恢复、重置及活动视图显式列快照优先级见 [`docs/verification/protable-sun-local-preferences-2026-12-01/README.md`](./verification/protable-sun-local-preferences-2026-12-01/README.md)。MES Admin 业务路由仍按该目录记录标记为 `UNVERIFIED`。

- **清空与重置**。已应用条件摘要中的“清空全部”清除关键词、可清空筛选字段、非默认范围并回到第一页，保留 `filter.clearable: false` 的查询上下文。工具栏“重置”立即按 `resetScope` 与 `resetTo` 恢复查询。抽屉底部“重置”只重置草稿，点“取消”或关闭时还原已应用条件，点“应用”时一次性提交重置和后续编辑。清空与重置分别以筛选变更和重置来源通知宿主。
- **快捷筛选与抽屉**。先处理联动清值和宿主补丁，再校验整组筛选。待提交的快捷条件与紧接着的范围切换合并为一次查询。抽屉编辑期间保持字段归属，关闭后按当前宽度重排。搜索只隐藏未匹配字段，不跳过其校验。目录中的“仅快捷筛选”示例可查看没有关键词框的列表。浏览器交互为 `UNVERIFIED`。
- **列表工作模式**。宿主管理的结果呈现模式（如单据／明细）使用现有 `toolbarLeadingContent` 注入受控切换。工作台将该控件放在结果工具栏右侧的列表动作之前，宿主负责模式对应的 schema、请求、权限和动作。`scopes.primaryTabs.placement` 默认为 `'scope-row'`，在独立主范围行显示。需要在同一 schema 内按业务类型切换工作模式时可设为 `'toolbar'`，在右侧操作组的开头显示，早于 `toolbarLeadingContent`、新增和导出等动作。两种位置均使用同一 `StatusTabs` 控件，每次只呈现一处，沿用可访问名称、已应用范围、查询回调和 `clearFilterKeys`。布局与接入见[设计规范](../design-system/sunxu-web/MASTER.md#页面结构)和[工作模式接入](./component-usage-policy.md#列表工作模式切换的接入)。
- **主范围筛选清除**：`scopes.primaryTabs.clearFilterKeys` 只能引用已配置于 `query.fields` 的筛选字段。用户切换主范围时，范围变化、指定筛选清除和分页重置作为一次查询提交；重复点击当前主范围无操作。查询成功提交后才同步清空对应表单值；状态筛选、初始化和保存视图应用不触发此规则。request 模式中该范围变化只发起一次列表请求，`onQueryChange` 仅通知宿主查询快照，不应重复请求列表。
- **筛选联动**。用户编辑筛选条件时，先按 `dependencies` 递归清除下游值，两个字段仅依赖对方且均显式声明 `clearOnDependencyChange: true` 时，保留本次主动编辑的字段，清除另一项。其他循环依赖仍报错并阻止查询。可选的 `getFilterPatch(changed, draft)` 接收变动值和清理后的草稿，返回需要合并的字段或 `undefined`。补丁只写入一次，不会继续触发联动或单独发起请求。重置、视图恢复和程序化提交不经过此回调。目录中的指定日期和日期范围演示互斥筛选，交互证据为 UNVERIFIED。
- **单项筛选清除**。快捷清除按钮与筛选抽屉的已应用标签使用同一入口。从已应用查询中移除指定字段及其递归依赖值，一次提交并重置分页。无关的已应用字段和声明 `clearOnDependencyChange: false` 的下游字段保留。`filter.clearable: false` 的字段隐藏这两个单项清除入口。

- **列宽边界**：`width` 声明默认像素宽度；未设 `width` 的列允许参与剩余空间自适应。需要稳定显示边界的长文本列应同时声明 `width` 与 `ellipsis`，并按内容设置 `minWidth/maxWidth`。拖拽和 `columnWidthPersistenceKey` 恢复的宽度都受该范围约束；完整文本保留在单元格内容中。启用列宽拖动且没有可见的自适应列时，运行时会在末尾或最右固定列之前加入不可配置、不可拖动的内部空白列，让表格继续适应容器。

- **列宽同步与滚动**：拖拽、列设置和视图恢复使用同一份有效列宽。活动视图的列布局优先，本机宽度作为无视图时的回退，`columnWidths: 'device'` 使用本机宽度。列布局变更时清除拖拽缓存。可调整列宽的表格将 `max-content`、数字或默认横向滚动宽度转换为当前列宽总和，并计入选择和展开列。显式的 `tableLayout: 'auto'` 和其他字符串滚动值保持原样。目录「fill 模式：单列表视口页」提供普通列和自定义列的调整场景，实际渲染为 `UNVERIFIED`。

### `SavedViewBar`

标准列表通过 `ListSchema.views` 和 `viewController` 接入。列表负责视图栏位置、查询恢复和脏状态，宿主负责持久化。启用视图时必须提供 controller，提供 controller 时必须启用视图。保存的筛选快照为空时应恢复为空，避免默认筛选重新出现。独立的 `SavedViewBar` 仅用于未由标准列表管理的场景。

- **职责**：提供受控系统/个人视图切换、另存为、个人视图重命名/删除、设默认、相邻排序；未保存修改时提供保存并切换、放弃并切换、继续编辑。
- **API**：`views: { id, name, scope: system | personal, isDefault? }[]`、`onChange` 必填；`activeViewId`、`dirty`、`loading` 受控；`overflow?: 'menu' | 'select' | 'scroll'` 选择溢出呈现方式，`maxVisible` 控制 menu/select 模式的可见数量；滚动模式呈现全部视图。`onSave`、`onSaveAs`、`onRename`、`onDelete`、`onSetDefault`、`onReorder` 可选；`trailingActions` 可插入与排序、保存相邻的宿主操作。操作回调可以同步或返回 Promise；返回 `false` 或 reject 表示未成功。
- **状态/恢复**：加载中有 Spin 并禁止重复变更；回调失败保留当前视图，显示通用恢复提示并把原错误传给 `onActionError`。删除个人视图要求二次确认；系统视图不可重命名/删除；仅个人视图可保存覆盖。
- **持久化与快照**：不读写本地存储或调用 API。宿主提供系统/个人视图和访问权限，并只保存允许的筛选、排序、列可见性/顺序/固定状态；不保存授权决定、选择行、临时抽屉草稿或业务动作。
- **布局与可访问性**：视图按基线业务的紧凑间距排列，选中项仅以文字颜色变化标识，不显示下划线；每个可管理视图有独立菜单按钮。全部视图按钮位于单行原生横向滚动区，完整保留名称，选中项使用 `aria-pressed` 并在切换后滚入可见区域；Tab 顺序可到达选择和管理操作，方向键移动选择焦点，Home/End 定位首尾，Enter/Space 应用焦点视图。选择区与右侧操作共用底部分隔线，保存操作垂直居中并缩至 28 px，给分隔线留出间距；宽屏同一行，工作区窄于 900px 时操作区移到选择区下方。管理菜单、排序和命名弹窗提供可读名称及键盘可操作的按钮。
- **证据**：本次选中视图只变文字颜色的截图和 DOM 几何见 [`docs/verification/saved-view-text-color-2026-11-30/README.md`](./verification/saved-view-text-color-2026-11-30/README.md)；筛选角标不裁切及保存按钮尺寸的 Catalog 桌面/响应式截图和 DOM 几何见 [`docs/verification/filter-badge-save-toolbar-2026-11-30/README.md`](./verification/filter-badge-save-toolbar-2026-11-30/README.md)；既有复杂视图桌面与窄工作区记录见 `docs/verification/work-order-saved-view-layout-2026-11-29/README.md`，标签与操作同行的布局见 `docs/verification/saved-view-bar-inline-2026-11-28/README.md`，共享分隔线与底边对齐的修复前后截图及 DOM 审计账本见 `docs/verification/saved-view-bar-alignment-2026-11-28/README.md`，管理菜单、排序、未保存、另存和切换确认的既有记录见 `docs/verification/saved-view-bar-mes-alignment-2026-11-16/`。MES `/production/work-orders` 宿主路由因本地认证服务不可用标为 `UNVERIFIED`；未覆盖的键盘读屏流程、深色主题和其他视口仍标 `UNVERIFIED`。

### `SchemaForm`

- **职责**：用 `FormSchema<Values>` 配置可复用的单记录字段、分组顺序、AntD 表单规则、依赖条件和响应式栅格；组件使用 AntD `Form`、`Form.Item` 与基础输入控件。它只拥有表单字段区，不承载页面/Modal/Drawer 外壳或固定操作栏。
- **公开 API**：`schema` 必填，含稳定 `id`、`schemaVersion`、可选 `layout.columns: 1 | 2 | 3` 以及有序 `sections[]`；分组含 `key/title/visibleWhen/fields[]`。字段用 `name/label/control` 声明路径、可见名称与控件，公共配置有 `span/placeholder/rules/tooltip/extra/validateTrigger/dependencies/visibleWhen/disabledWhen/clearOnDependencyChange/preserve`。控件为 `text/textarea/number/select/multiSelect/radio/switch/date/dateRange/dateTime/custom`；候选使用静态数组或依赖当前表单值的纯同步函数，业务远程候选由具名 renderer 承接。`SchemaForm` 接收宿主 `form: FormInstance<Values>`、`initialValues`、`disabled`、`renderers`、必填 `onFinish`、可选 `onValuesChange/onFinishFailed` 和 `aria-labelledby`。
- **字段组件复用**。简单字段使用 `FormSchema` 的内置控件，复杂字段以 `control: 'custom'` 和 `rendererKey` 引用宿主 `renderers` 中复用标准组件的回调。`SchemaForm` 负责创建绑定该字段的 `Form.Item`。renderer 返回单个受控控件，由该控件接收 `Form.Item` 注入的 `value` 或 `checked`、`onChange` 和无障碍属性。普通 AntD Form 或 ProForm 可以通过 JSX 直接复用同一标准控件，或使用已经封装字段绑定的领域组件。宿主用 `createFormSchemaRenderer<Values, Value>` 注册接收对应值类型和事件的控件，再用 `satisfies FormSchemaRendererRegistry<Values>` 和 `FormSchemaForRenderers<Values, typeof renderers>` 检查映射及 schema。自定义字段只接受值类型兼容的 renderer key，控件 props 在 renderer 内通过 JSX 检查。原先使用严格映射类型的调用方需为回调增加类型工厂；普通 `FormSchema` 仍支持直接注册回调。运行时加载的配置继续使用缺失诊断。参见[组件目录与归一化接入](./component-usage-policy.md#组件目录与归一化接入)。
- **现有容器复用**：`SchemaFormFields` 在已有 AntD Form 或 ProForm 中渲染字段区，接收 `schema/form/disabled/renderers`。使用 `clearOnDependencyChange` 时，容器在 `onValuesChange` 中调用 `clearFormSchemaDependentValues(changedValues, schema, form)`，按依赖链清空字段。
- **值与动作边界**：AntD Form 管理字段状态和校验；日期字段的 Form 值为 AntD 日期对象，由宿主转换 DTO。宿主管理表单容器、记录加载/切换后的重置、远程候选、权限、请求、提交反馈及成功后的刷新/关闭；业务明细行、公式、上传导入和多步骤流程继续使用领域表单或 ProForm，不扩展成通用 schema DSL。
- **与 ProForm 的边界**：ProForm 是可从根出口直接使用的高层表单组件；当场景需要 ProForm 的提交/容器/高级字段能力，直接使用上游组件。`SchemaForm` 只在多个记录表单重复同一字段声明、分组与栅格配置且这些约束能被纯配置表达时使用；它不是 ProForm 的复制、包装或兼容层。一次性简单表单继续直接使用 AntD Form。
- **可访问性/布局**：Schema 数组顺序同时决定 DOM 和 Tab 顺序；有标题的分组用 `fieldset/legend`，标签由字段 schema 生成。宽屏列数由 `layout.columns` 限制，窄屏单列，textarea 默认跨整行。页面级滚动内容和固定 footer 由 `FormScreenContainer` 管理。
- **证据**：可运行示例位于 Catalog“Schema 表单”路由；覆盖状态、焦点顺序、校验错误、窄视口及 DOM 几何的真实浏览器证据尚未归档，以上响应式和交互验收当前为 `UNVERIFIED`。

### `SectionCard`

- **API**：`title`、`subtitle`、`extra` 可选；`children` 必填。
- **状态**：展示型容器；交互/加载/错误由内容项自身承担。没有标题和辅助信息时由 ProCard 不生成空标题区。
- **布局**：ProCard `variant="outlined"` 管理内部边框；`styles.body` 管理公开的 body 样式入口；父级管理卡片间距。禁止页面覆盖 ProCard 内部 DOM 样式。
- **上游选择**：直接使用 `ProCard` 可以表达单个普通卡片；当需要一致地遵守 Sunxu 标题可选、无空 header 契约时使用此 wrapper。

### 快捷日期范围选择器

- `QuickDateRangePicker`、`QuickProFormDateRangePicker` 和 `QuickProFormDateTimeRangePicker` 分别包装 AntD `DatePicker.RangePicker`、ProForm 日期范围与日期时间范围字段；除合并 `presets` 外，其余调用方 props 原样透传。
- `QuickDateRangePicker.includeDefaultPresets` 默认开启。列表和录入 schema 使用 `false` 保留各自的预设契约。列表纯日期以 `YYYY-MM-DD` 回写，表单和页面级筛选使用 Day.js 值。页面筛选的日期范围清空后回写 `undefined`，可通过 `allowClear: false` 禁用清空。
- `DateRangePickerPreset` 接受 `Dayjs` 起止值或返回该值的回调。调用方预设保持在前；追加今天、昨天、本周、上周、近 7 天、近 30 天、本月、上月和本年度共 9 个通用预设。相同字符串标签只保留首个，非字符串 ReactNode 标签不做语义猜测或去重。
- 周从周一开始；完整日范围包含起止日，近 N 天包括今天，本年度从 1 月 1 日至今天结束。日期值由调用方和浏览器本地日期生成；组件不发起查询或改写业务 DTO。
- 公开 DatePicker semantic `styles` 与宿主自定义样式合并。范围弹层最大宽度为 `calc(100vw - 64px)`，双月面板保持内容宽度并由弹层横向滚动；桌面双月布局保持不变，375px 手机视口弹层完整留在视口内。
- **目录和证据**：业务Catalog 同时渲染三种字段包装器，验证自定义 `近7天` 覆盖同名默认预设、其他通用预设补齐、ProForm 日期/日期时间字段提交值，以及手机双月日历横向滚动。桌面和手机视口、弹层边界与 16 个相邻间距接缝见 [`docs/verification/quick-date-range-picker-2026-11-20/README.md`](./verification/quick-date-range-picker-2026-11-20/README.md)；业务报表服务/权限接线和读屏器完整流程为 `UNVERIFIED`。

### 采购入库履约摘要

- **API**：必填 `orderedQty`、`receivedQty`、`outstandingQty`；`baseUnit` 与 `unitLabelMap` 可选。数量按 `zh-CN` 分组并最多保留 3 位小数，单位标签由宿主字典传入；字典未命中时显示单位原值。
- **显示**：沿用两行次序“订单数量”与“已收数量 · 待收数量”，AntD 次要文字、12px 字号和零间距垂直布局保持来源行为。
- **边界**：组件不推导履约量、不查询采购单或字典、不执行权限判断；三个数量和单位字典由宿主提供。host `qty-unit` 工具同时保留单位归一化、标签回退、双单位数量展示和基础量还原函数，供后续业务组件复用。
- **证据**：Catalog 的业务组件目录展示已收/待收数及宿主单位标签。桌面/手机渲染、文本、几何与间距证据见 [`docs/verification/purchase-receipt-capacity-summary-2026-11-20/README.md`](./verification/purchase-receipt-capacity-summary-2026-11-20/README.md)。

### 采购收货系统批号写入

- **API**：`materialId`、`batchNo` 可选，`onGenerated(batchNo)` 必填。宿主通过 `BusinessUiProvider.purchaseReceiptCapabilities.generateSystemBatchNo({ materialId })` 提供服务端请求。
- **状态与恢复**：缺少物料或已有非空批号时禁用；请求中显示 Button loading 并防止重复请求。返回批号 trim 后为空时按“系统未返回批号”失败；有当前批号时不覆盖。成功回调后提示“系统批号已写入当前明细”；服务错误显示原 Error 文案，非 Error 拒绝显示“自动生成系统批号失败”。宿主未注入服务时显示“系统批号服务未配置”。
- **边界**：Sunxu 不调用 host URL、不持有鉴权或批号生成规则；服务端负责批号追踪资格和编号规则，宿主负责把 onGenerated 接回当前明细。
- **证据**：Catalog 通过确定性注入适配器覆盖成功回填、Error/非 Error 拒绝、空批号响应、缺少物料、已有批号及缺少服务七种状态。桌面/手机视口、交互结果和间距证据见 [`docs/verification/purchase-receipt-batch-no-button-2026-11-20/README.md`](./verification/purchase-receipt-batch-no-button-2026-11-20/README.md)。

### 采购附加费用

- `LandedCostFormDrawer` 保留普通费用/供应商贷项表单、仅可资本化费用类型、启用供应商、已收货采购入库候选、含税/未税金额、税率/币别/汇率、分摊依据与手工金额校验，并区分新增和编辑 payload。候选、保存/更新、日期与金额格式、字段帮助和权限由宿主能力注入。
- `LandedCostDetailDrawer` 保留单据详情、状态/可用动作、入库分摊行和会计来源；会计来源详情与重放按独立查看/重放权限呈现。`LandedCostReceiptContextCard` 按采购入库展示相关费用和会计来源，并回调打开对应费用详情。服务、权限、状态词条、格式化和通知均由宿主提供。
- `LandedCostComponentsDemo` 使用确定性数据覆盖表单、详情和采购入库上下文。业务服务/权限接线及真实视口和交互验收为 `UNVERIFIED`。

### `WorkspaceTabBar`

- **用途**：在工作区之间切换已打开的页面，提供关闭及批量操作入口。列表状态筛选使用 `StatusTabs`。
- **API**：`tabs: { key, label, closable? }[]`、`activeKey`、`onChange(key)`、`onClose(key)`，可选 `onAction(action, activeKey)` 和 `className`。key 在同一页签栏内唯一。动作包括 `close-left`、`close-right`、`close-others`、`refresh`。
- **状态与职责**：单页签及 `closable: false` 的页签不可关闭。组件报告操作意图，宿主负责路由、页面缓存、权限、未保存内容确认和刷新。省略 `onAction` 时隐藏操作菜单。
- **布局与无障碍**：使用 Ant Design Tabs 的键盘导航和溢出菜单，关闭入口在悬停、聚焦或选中时显示。主题色来自 Ant Design 主题。页面内容由宿主独立渲染。
- **示例**：Catalog 的容器页包含受控页签示例。真实宿主路由与读屏器流程为 `UNVERIFIED`。

### `StatusTabs`

- **API**：受控 `items: { key, label, count?, disabled? }[]`、`value`、`onChange`、必填 `ariaLabel`，可选 `size`。
- **状态**：选中值由宿主保存；disabled 项不可选；不含请求或数据缓存。
- **语义**：它表达互斥筛选值，因此基于 AntD `Segmented`（radiogroup 语义）而不是伪装成页面路由。数字 count 仅在帮助理解集合数量时传入。
- **响应式**：可换行的父级优先；空间不足时由宿主明确选择滚动容器，不截断标签。

### `StatusTag`

- **API**：`children` 提供可见状态文案；`color` 接受 AntD 预设色或 CSS 颜色；可选 `icon`、`className`、`style`。缺少颜色时使用 AntD `grey` 预设。
- **视觉与可读性**：固定使用 AntD `Tag` 的 `variant="solid"`，颜色和文字颜色交给 AntD `Tag.color` 与主题 token 处理；缺省颜色使用 AntD `grey` 预设。支持 AntD 预设状态色、彩色标签色和自定义 CSS 颜色，不计算或改写背景及文字颜色。
- **状态与边界**：展示型、不可关闭、不可点击；状态文案和颜色映射由宿主提供，颜色不是唯一状态线索。筛选交互由 `StatusTabs` 或宿主控件承担。
- **布局与主题**：标签自身不拥有相邻间距；父级用 `Space`、行内流式布局或表格单元格管理间隔。保留 AntD 圆角、字号及主题焦点/禁用规范。
- **目录示例**：`examples/catalog` 的“信息与状态”页展示灰、紫、蓝、橙、青、绿、红色标签；桌面、窄屏和深色主题以目录真实渲染记录。

### `FilterBar`

- **API**：`children` 提供筛选控件，`actions` 提供同级操作，`ariaLabel` 必填。
- **可访问性**：使用 `role=search` 并有可读标签；字段继续使用 AntD 原生 label/aria 契约。
- **状态与布局**：筛选值、提交、重置和查询请求都由宿主管理；字段区域可换行，操作区域保持在工具栏内。本组件只负责通用布局，不是字段 schema 渲染器。
- **上游选择**：需要自行组合少量字段时用低阶 `FilterBar`；页面筛选 schema 使用 `PageFilterBar`；标准列表查询交给 `ProTableSun`，由工作台按 `ListSchema.query` 统一呈现。需要领域字段、依赖校验或专属提交的独立筛选可用 Pro Components `QueryFilter` 或领域组合。

### `PageFilterBar`

- **场景与职责**：`PageFilterBar` 面向同一页面多个业务视图或结果区的共用筛选。以「人员报工与工时」为例，两个视图都接收员工，报工业务日期只在期间报工视图显示和使用。筛选条置于结果区上方，由宿主经 `fixedContext` 向各列表提供相关的已应用条件。各表格独立管理的关键词、字段筛选与范围配置在 `ListSchema.query`、字段 `filter` 和 `scopes`，由列表内部筛选栏渲染。
- **职责与 API**：接收 `PageFilterSchema<Values>`、受控 `value`、完整值变更回调 `onChange(nextValue)` 和可选 `optionSources`。Schema 通过 `fields[]` 声明稳定 `key`、可见 `label`、`control`、宽度提示、占位提示和清空/禁用状态；内置 text、select、remoteSelect 与 dateRange，可选 `span: 2` 让字段横跨两列（容器至少 2 列时生效）。远程字段用 `optionSourceKey` 绑定宿主传入的候选项、加载态和搜索回调。`applyMode` 决定值应用时机：默认 `change` 保持控件变更即时回调 `onChange`；`submit` 模式下控件只编辑草稿，默认的“查询”和“重置”调用组件的提交和重置流程。
- **提交操作区**。`renderSubmitActions?: (actions: PageFilterSubmitActions) => ReactNode` 在 `submit` 模式替换默认的查询与重置按钮，展开/收起仍由组件提供。`PageFilterSubmitActions` 包含 `submit()` 和 `reset()`。`submit()` 先回调 `onChange(nextValue)`，再调用可选的 `onSubmit(nextValue)`。`reset()` 调用宿主 `onReset()`，未提供时清空 schema 字段并回调 `onChange`。宿主可按需组合动作、提供可访问名称和权限呈现。
- **状态与业务边界**：组件不请求数据、不保存筛选值，也不推断哪些字段影响哪些列表。宿主持有表单值、候选请求与日期业务规则，并将本场景相关值映射到一个或多个列表的 `fixedContext`。页面级共用条件与列表独有条件各归其位：前者进 `PageFilterSchema`，后者进各列表 `ProTableSun` 的 `ListSchema.query`，不互相复写或重复渲染。`submit` 模式的草稿在宿主 `value` 变化时同步，未点击“查询”的编辑不会进入列表查询。
- **布局与响应式**：单字段按内容宽度紧凑排列在行内起始侧，操作区对齐行内末端。日期范围默认宽度 320px，可通过字段 `width` 覆盖。容器宽度 ≤575px 时标签、控件和操作区依次纵向排列，宽度以容器为上限，操作仍沿行内末端对齐。多字段沿用无边框栅格，容器 ≥1280px 时为 4 列、≥992px 为 3 列、≥576px 为 2 列、更窄为 1 列。ResizeObserver 同步同一断点用于收起计算。收起态只显示首行可容纳的字段，展开态显示全部字段，操作区始终占所在行末列并沿行内末端对齐。单列窄容器显示全部字段且无展开/收起按钮。栅格中的字段先填满所在单元，再受字段 `width` 约束。说明文本占单独一行。
- **可访问性**：以 `ariaLabel` 命名 search landmark；schema 中的可见标签关联到各自控件，控件保留 AntD 键盘与焦点行为；操作栅格为命名 group，展开/收起按钮带 `aria-expanded`。schema 字段顺序同时决定 DOM 和 Tab 顺序。
- **目录与证据**：Catalog“页面级筛选”演示 change 模式、多字段默认提交，以及单日期字段的提交与独立的结果显隐工具。既有视口与栅格交互证据分别见 [筛选组件对照](./verification/filter-bar-schemas-2026-12-01/README.md)和[页面筛选栅格](./verification/page-filter-grid-2026-12-02/README.md)。读屏器流程和真实 MES 登录路由标记为 `UNVERIFIED`。

### `RowActions`

- **布局与无障碍**：菜单挂到 `document.body`，复用 Ant Design 自动避让和键盘导航。打开时根据触发按钮上下可用空间限制菜单高度，超出部分在菜单内滚动；窗口、可视视口或祖先滚动时重新计算。按钮离开可视视口时关闭菜单并取消加载。默认优先向下，空间不足由 Ant Design 调整方向。
- **输入**：传入结构化 `actions`，或者为按需加载传入 `loadKey` 和 `loadActions(signal)`。操作项声明标签、图标、回调、分组、危险样式、禁用原因、子菜单和可选确认内容。
- **交互**：单个三点按钮提供读屏名称和菜单键盘交互。空静态配置隐藏入口。按需菜单显示加载、无可用操作、记录缺失和失败重试。关闭或切换记录时取消请求，迟到结果不会更新菜单。
- **组合**：`ProTableSun.rowActions` 和操作列共用本组件。需要先读取业务单据时由 `DocumentActionsDropdown` 把权限和动作定义映射为菜单项。宿主负责请求、业务判断、确认文案及副作用。专用表格的操作列显式使用 `RowActions`。
- **证据**：目录展示结构化行操作。宿主角色及服务授权状态保留为 `UNVERIFIED`。

### `MetricCard` 与 `DetailCard`

- `MetricCard` 只组织标题和 `Statistic` 属性；数值、单位、精度及格式化由宿主决定。值加载或错误时宿主切换外层状态组件，不能显示伪造的默认指标。
- `DetailCard` 使用 `Descriptions` 的 `items`、`column` 和响应式能力；数据映射与权限脱敏由宿主负责。字段标签和值必须可辨认。
- 两者由 ProCard 拥有容器样式；父容器拥有彼此间距。无标题时不留空 header。

### `SettingsRow` 与 `ProfileIdentity`

- `SettingsRow` 根据 API 生成原生链接、按钮或静态行；禁用只用于按钮，不将不可操作信息伪装成可点击。标签是可访问名称，description 仅在补充必要信息时传入。
- `ProfileIdentity` 默认只读。仅提供 `onAvatarPress` 才把头像变成按钮，此时 `avatarActionLabel` 是必需的语义补充（缺省文案为“更换头像”）；上传、图片选择和资料权限仍由宿主负责。

### `ChartPanel`

- **API**：`state` 为 `ready | loading | empty | error`，缺省 `ready`；`children` 是图表/数据可视化插槽。`onRetry` 决定错误态是否出现可执行的重试按钮。
- **状态反馈**：加载使用 `Spin` 且宣布 busy；空态使用 `Empty`；错误态使用 `Alert`，错误恢复由 `onRetry` 托管。
- **边界**：不包含图表引擎、数据请求、坐标/格式规则；宿主负责提供有可访问摘要及必要数据表替代的图表内容。

### `ErrorBoundary` 与 `PermissionGuard`

- `ErrorBoundary` 捕获后代 React 渲染错误，使用默认 `Result` 和重试；宿主可以提供 fallback render、`resetKey` 和日志回调。它不捕获普通异步请求错误。
- `PermissionGuard` 只接受宿主的 `permitted` 布尔结果；无权限策略、角色含义和数据范围全部留在宿主/服务端。fallback 由宿主决定，不默认制造权限文案。

### `EditableDetailTable` 与 `BatchFieldSettingsButton`

- **输入**：受控 `rows` / `onRowsChange`、`rowKey`、列 `render(row, index, update)` 和 `createRow` 必填；`cloneRow` 决定复制时如何生成新行身份。`minRows` 缺省 `0`，只在删除后补足，不因初始空数据自动创建行。
- **批量状态**：仅传入 `batchOperations` 才开启选择。`fields` 支持 text / number / date / select；每个字段须由用户单独勾选后才会覆盖。勾选后留空代表清空该字段；`required` 字段不能留空。可选 `autoSelectNewRows` 在新增行后选择新行。行顺序以 `rows` 为准，不以勾选顺序重排。
- **宿主边界**：`mapRowPatch` 可按行转换同一批量 patch；`onBatchApplied` 用于通知上层已应用行和 patch。组件不做请求、权限、业务校验、字段联动或保存。
- **删除/复制**：单行和批量删除都遵守宿主 `canRemoveRows`；删除后若低于 `minRows`，补回空白行，`minRows` 不会禁用最后一行删除。批量删除在 ProTable 选择操作区确认，批量复制需提供 `cloneRow`。操作结果仍只更新受控草稿，不自动提交。
- **布局与响应式**：使用 ProTable 原生行选择提示和 `tableAlertOptionRender`，批量操作在表格选择提示区；新增明细在紧邻表格的工具栏。列宽超过可视区时由表格局部横向滚动，并显示“左右滚动查看其余列”提示；溢出检测通过 Ant Design Table 的公开 `classNames.content` 语义槽标记滚动容器，不查询内部类名；页面本身不横向溢出。
- **批量设置弹层**：Modal 垂直居中；标题和操作区固定可见，字段区最大高度为 `calc(100dvh - 200px)` 并在内部滚动，滚动边界不传递到背景页。短视口下仍可到达全部字段和底部操作。
- **可访问性**：列编辑控件按宿主提供的 AntD 控件名称呈现；行操作图标按钮带可读 `aria-label`。Modal 的焦点和键盘行为由 AntD 管理；其字段区使用原生滚动容器。组件须放在 `SunxuWebProvider` 或其他 AntD `App` 上下文内。
- **证据**：目录真实路由、桌面/窄屏几何、局部横向溢出提示、键盘行选择、批量设置应用和深色主题在 `docs/verification/mes-web-components-2026-11-10/` 记录；读屏器完整流程仍为 `UNVERIFIED`。

### `RemoteSelect` 与 `LongText`

- `RemoteSelect` 继承 AntD Select API，`onSearch` 存在时启用搜索、关闭本地候选过滤，并以 `searchDebounceTime`（默认 300 ms）防抖。候选加载、请求竞态、分页和错误反馈由宿主负责。
- `LongText` 接受文本或数字。`displayMode="wrap"` 将文本最多显示为 `maxLines` 行（默认 2 行），仅在内容被截断时显示 Popover；完整原文保留在 DOM，悬停或点击可查看全文，触发单元格的点击不会冒泡到可点击行。Popover 内容保留换行并可滚动。`displayMode="truncate"` 按 `maxLength`（默认 64 个 Unicode code point）截断；当字符数超过上限或当前宽度触发省略时，显示“更多”并打开完整内容对话框。宽度溢出由 ResizeObserver 依据文本元素的 `scrollWidth > clientWidth` 检查，文本或容器宽度变化后重新测量。空值显示 `-`。
- **目录示例**：`examples/catalog/TextControlsPage.tsx` 展示长于字数上限、短于上限但在 180px 列宽下溢出的备注，以及无需展开的短文本；桌面、窄屏、搜索结果与全文弹层证据见当前组件验收记录。

### `TableSummary`

- **职责**：将宿主提供的汇总值放入表格结果区末尾；默认固定在表格底部，也可设为跟随数据行滚动。
- **API**：`children` 是按最终可见列顺序排列的 `TableSummary.Cell`；`fixed` 默认 `true`，可显式关闭。
- **布局与可访问性**：`fixed={false}` 在数据行后按普通表格内容渲染，并随表格纵向、横向滚动。多单位/多货主长摘要使用 `fullWidth`，适配器按最终可见列动态计算合并范围，并为固定序号列、操作列留空；无需宿主手工维护 `colSpan`。通过 `ResizableProTable` 或 `ResizableTable` 显示自动序号时，适配器会正确处理序号列。自行封装表格适配器时，在掌握最终可见列后调用 `withResolvedTableSummary(summary, columns)`，再将返回回调传给 Ant Design Table。
- **适配器接口**：`withResolvedTableSummary` 与 `TableSummary` 一同从组件库导出；它只负责把 `fullWidth` 转为 Ant Design 原生汇总单元格，不请求数据、不计算业务合计。
- **数据边界**：不请求数据、不按当前页累加、不判断字段能否相加、不做单位或币种换算、不处理权限。筛选范围和各单元格的值由宿主提供；不同单位/币种不得直接相加，比例和单价须由宿主按业务公式计算。
- **目录示例**：`examples/catalog/TableSummaryPage.tsx` 展示固定列合计、跟随数据行的多单位摘要，以及简短的分页摘要。
- **证据**：目录“表格合计与结果摘要”路由的桌面、窄屏截图和单元格几何见 [`docs/verification/table-summary-2026-11-20/README.md`](./verification/table-summary-2026-11-20/README.md)。实际业务库存页仍需结合目标环境登录态和业务数据复核。

### `PaginationSummary`

- **职责**：在分页栏左侧呈现简短筛选结果摘要；空间不足时摘要自动换到分页控件上方。
- **API**：`label` 可选，默认“筛选结果合计：”；`children` 必填，承载宿主提供的指标、单位或分组值。通过 `ResizableProTable` / `ResizableTable` 的 `paginationSummary` 插槽使用。标准 `ProTableSun` 的摘要由 `schema.table.summary` 与请求结果 `summary` 配置。
- **数据边界**：不请求数据、不执行聚合、不按当前页求和、不推断单位或币种。分页器继续显示原有范围/总数文案；summary 内容的筛选范围必须与当前列表查询一致。多单位/多货主的长摘要改用 `TableSummary fixed={false}`，避免把多行内容挤入分页栏。
- **布局与可访问性**：宽容器时摘要位于分页栏左侧、分页控件右侧；有效宽度不超过 56rem 时摘要换到上方独立行，计数范围和页码位于后续行。组件不隐藏或替换页码、条数选择器或总数范围；静态摘要不使用实时播报。
- **目录示例**：`examples/catalog/TableSummaryPage.tsx` 展示简短的筛选结果摘要。
- **证据**：与 `TableSummary` 共用桌面、768px 和 390px 实际渲染记录；容器几何、溢出值和截图路径见组件验收记录。

### `ResizableProTable` 与 `ResizableTable`

- **表头主题**：`--sxw-table-header-bg` 和 `--sxw-table-header-text` 可配置普通及固定列表头的底色与文字。未设置时沿用共享表面令牌和 Ant Design 表头令牌。

- **职责与入口**：`ResizableProTable<T, U>` 保留 ProTable API，`ResizableTable<T>` 保留 Ant Design Table API；列 schema、数据源、查询请求、权限、业务动作及分页策略仍由宿主提供。从 `sunxu-web/business/shared/table` 导入。该窄入口仅装载表格相关模块，避免表格消费者加载附件/PDF 预览模块；同时需要同领域其他共享组件时，可分别从 `sunxu-web/business/shared` 导入。`resizable={false}` 关闭宽度拖拽适配，但仍保留适用的业务表格行为。
- **宽度和布局持久化**：`resizable` 可设为布尔值或 `ResizableTableConfig`。默认列宽 120px、最小 48px、最大不限、拖拽结束防抖 500ms；`defaultWidth`、`minConstraints`、`maxConstraints`、`debounceWaitTime` 可覆盖。`persistenceKey` 默认按列生成，也可提供稳定业务 key 或设为 `false`；`persistenceType` 默认 `localStorage`，可选 `sessionStorage`。ProTable 的列宽状态与可见/顺序状态分别保存，排序状态由独立的 `sortPersistenceKey` 保存；`sortMigration` 可只替换已知旧默认排序。用户显式重置列设置时，宽度缓存同步重置。
- **行号与列策略**：分页列表默认增加固定左侧“序号”列，跨页使用全局行号；可用 `showRowIndex={false}` 关闭。`ROW_INDEX_COLUMN_KEY` 从 `sunxu-web/business/shared/table` 导出，供宿主在个人视图快照中排除组件生成的行号。ProTable 默认按需为创建/更新时间列补充仅日期伴列；场景已有重复日期信息时传 `showAuditDateColumns={false}`。`materialColumnPriority` 缺省按物料名称、编码、规格、单位、主数量、辅助数量、业务上下文、扩展列、辅助信息和操作列整理默认列序；`'preserve'` 或 `{ mode: 'preserve' }` 保留声明次序，`false` 完全关闭整理，ProTable 用户保存的显式列序仍优先。不会把隐藏查询字段导出为业务列。
- **完整行菜单**：操作列由宿主显式返回 `RowActions` 或使用同一菜单的业务数据适配器。
- **排序与查询**：ProTable 的 `request` 由宿主实现。默认对可排序业务字段发出服务端排序参数；设置 `serverSortFields` 后，仅白名单字段可排序。使用本地 `dataSource` 时按日期、数值和中文自然顺序比较；AntD Table 列可用 `sortValue`、`sortable` 控制。排序状态使用单独 key 持久化。外部 `params` 的 `undefined`、`null`、空字符串和空数组会在请求前移除；日期范围列合并通用快捷日期选项，`createdAt` / `updatedAt` 字段可补充仅日期展示列。表单 transform 和接口字段映射由宿主继续控制。
- **筛选、空态和汇总**：保留 ProTable 查询表单与列设置 API；列变更会同步导出布局。只有 ProTable 内部工具栏可渲染时，少量可搜列才自动切为 `LightFilter`；宿主通过 `toolBarRender={false}` 关闭该工具栏时保留 `QueryFilter`，确保搜索控件可见且首屏请求可正常初始化。调用方显式设置 `filterType='light'` 且关闭内部工具栏时也会转为可见的 `QueryFilter`；其他显式 `filterType` 仍生效。`emptyGuidance` 可提供业务空态下一步建议，默认 `TableEmpty` 展示“暂无数据”和筛选/上游数据提示；宿主传入 `locale.emptyText` 时完全覆盖。`summary` 仍是 AntD/ProTable 的宿主回调；自动行号存在时组件为汇总行补齐首列。`paginationSummary` 将宿主摘要放在分页栏左侧并保留分页范围文案，窄容器下换到分页控件上方；关闭分页时不显示该插槽。
- **高度所有权**：标准 CRUD 工作台的单列表视口页使用 `ListSchema.height="fill"`，由工作台测量结果区并设置表体滚动高度；不得把 `ResizableProTable.fitContainerHeight` 当作 ListSchema 的配置或页面级高度入口。`fitContainerHeight` 是 `ResizableProTable` 自己的独立 API，具体取值与适用范围见其调用契约。
- **fit 短数据布局**：高度计算值作为 `scroll.y` 传入后，适配器也会通过 Ant Design Table/Spin 公开语义 `classNames` 和工作台自有 flex 规则撑开内层表格与滚动体；分页固定在结果边界底部，表头保持自然高度。宿主自定义 `loading` 时应合并 `tableProps.loading` 并只更新 `spinning`，保留共享 Spin 布局语义类。
- **导出布局**：有 `request` 的表默认产出当前可见列、列序和排序布局；仅用本地 `dataSource` 的表需显式设 `exportLayoutEnabled`。`useTableExportLayout()` 读取当前表布局，表格边界在导出按钮点击捕获阶段激活对应布局，避免同一路由多个表格串用。`applyActiveTableExportLayout()` 可由宿主导出请求适配器调用，`activateTableExportLayout()` / `clearActiveTableExportLayout()` 可用于宿主自有的导出入口；这些 API 从 `sunxu-web/business/shared/table` 导入。导出 API 和服务仍由宿主实现；布局只能表达用户选择，不能扩大后端允许导出的字段集合。
- **行操作和编辑宿主接缝**：列渲染直接使用宿主声明的内容。`resolveRowEditAction(columns, record)` 注入双击编辑回调，权限结果、路由与业务副作用由宿主负责。
- **金额显隐刷新**：`BusinessUiProvider.amountVisibilityRevision` 由宿主在全局金额显示状态变化时更新，即使宿主权限仍要求遮罩也必须同步更新。`ResizableProTable`、`ResizableTable` 会将版本附到自定义 render 列，让缓存列回调及时替换并保留已保存的列宽；金额格式和权限仍由宿主的 `maskAmount` 与各页面权限策略决定。目录页“业务表格组件”可切换“显示金额”查看这一行为。
- **密度和局部溢出**：ProTable 工具栏提供“宽松 / 中等 / 紧凑 / 0 间距”密度菜单；共享 `TableDensityOption`、`useTableDensityKey`、`getTableDensityTokens` 和 `setTableDensityKey` 从 `sunxu-web/business/shared/table` 导出，供宿主 Ant Design 根主题跟随同一状态。宿主需要保留旧产品密度偏好时，在应用启动时只迁移一次旧键到 `sunxu-web:table-density`；组件库不读取产品旧键。`TABLE_WIDTH_KEY_PREFIX`、`TABLE_SORT_KEY_PREFIX` 和 `TABLE_COLUMN_KEY_PREFIX` 是宿主清理/迁移偏好时使用的权威新键前缀；业务 `persistenceKey` 只传中性、稳定的领域 key，不再把旧产品前缀传入组件。密度、列宽、排序、列显隐和打印偏好使用 `sunxu-web:*` 中性存储键。主题 token 同步控制单元格纵向间距。列宽总和超过可视区时，仅表格容器横向滚动，页面保持视口宽度；宿主若需要纯键盘浏览，应提供命名且可聚焦的表格滚动区域。
- **本次行为边界**：排序恢复与宽度持久化使用稳定的列 schema 输入，排序指示在最终渲染列上合并，避免服务端排序状态更新把已保存列宽重置为默认值。此项是适配层修正，保留业务排序与列宽行为。
- **fill 分页视觉验收**：真实 Catalog 路由“业务表格组件”的 `fitContainerHeight` 表格与“CRUD 列表工作台”的 `fill` 适配器均验证短数据；截图和几何数据见 [`docs/verification/resizable-fill-pagination-2026-11-23/README.md`](./verification/resizable-fill-pagination-2026-11-23/README.md)。Admin 真实业务路由需由测试环境加载更新后的共享包后复验。
- **目录示例和证据**：真实 Catalog 路由“业务表格组件”覆盖 ProTable 与原生 Table、服务端/本地排序、列宽拖拽和刷新、列显隐与导出列数、密度、双击编辑回调、空态、汇总、视口内纵向高度及 375px 键盘横向滚动。截图、几何、接缝审计、build/typecheck 与未验收项见 [`docs/verification/mes-resizable-table-2026-11-20/README.md`](./verification/mes-resizable-table-2026-11-20/README.md)。宿主业务权限解析接线、读屏器、深色主题、844×390 横屏和自定义溢出容器仍为 `UNVERIFIED`。

### `todayBusinessDate`

- **职责 / API**：从 `sunxu-web/business` 导入 `todayBusinessDate(): string`，返回 `Asia/Shanghai` 下的当前业务日期 `YYYY-MM-DD`。
- **使用边界**：用于日期默认值和纯日期业务比较。不要用 `new Date().toISOString().slice(0, 10)`，因为该结果按 UTC 切日。

### `sunxu-web/business` 业务组件

#### `NarrativeSummaryTable`

- 以 `ProTableSun` 和混合 `ListSchema` 展示摘要汇总；账簿和会计期间为必选快速筛选，币别为高级筛选，关键词覆盖摘要、科目编码和科目名称。
- 宿主传入 `filters`、`onQueryChange`、`onViewEntries` 和 `capabilities.requestRows(params, { signal })`。请求能力返回行与总数；`AbortSignal` 由列表传入，宿主应传递到实际 API 请求。
- `defaultPageSize`、`pageSizeOptions` 和 `onPageSizeChange` 由宿主管理，组件负责偏移分页、表格密度、列设置、金额单元格和“查看明细”行操作。筛选与重置通过 `onQueryChange` 回传已应用查询，分页大小变化只调用 `onPageSizeChange`。
- 账簿、期间和币别候选由宿主的 `BusinessUiProvider.accountingSelectorCapabilities` 提供；组件不拥有 API、路由、权限或持久化策略。Catalog 示例覆盖关键词筛选与分页接入。

#### `BusinessInvoiceDetailLedgerProTable`

- `createBusinessInvoiceDetailLedgerSavedViewCodec({ mode, serverSortFields })` 返回与单一模式绑定的保存视图转换器。`fromConfig` 将宿主既有资源 payload 转为 `SavedViewSnapshot`；`toConfig` 写回同一 `{ filters, sort, columns }` 结构。purchase/sales 的 partner key 分别是 `supplierId` / `customerId`，日期映射为 `startDate` / `endDate`；单状态写 `status`，多状态写逗号分隔的 `statuses`；来源方式按 `standard/opening_unmatched/pre_invoice` 枚举严格读写，状态、类别和匹配状态也按当前会计域枚举校验。列状态映射 `show/order/fixed` 与 `visible/order/fixed`，固定方向映射 `left/right` 与 `start/end`；排序通过会计域白名单与宿主字段共同校验，缺省为 `invoiceDate DESC`。
- `createBusinessInvoiceDetailLedgerProTable` 接收 `mode`、对应的 `savedViewCodec`、host `viewController`、列表/导出 API、候选源、状态/类别/匹配/来源方式词条、格式函数、权限结果、导航/下载回调和可选的 `selectionController`；返回 `schema/request/renderers/optionSources/viewController/savedViewCodec/actionAvailability/onToolbarAction/onRowAction/onBatchAction/onExport`。行操作打开所属发票；选择栏支持跨页保留与导出所选明细，宿主导出 API 接收显式 `lineIds`，有 ID 时服务端按所选行过滤并仍按租户范围查询。返回的 `savedViewCodec` 与输入保持同一实例，供宿主页面继续传给 saved-view capability；传给 ProTableSun 前由宿主从 props 中解构出来。宿主使用 codec 将原 resource 转成 controller snapshot，保存时再编码回原 resource，不新建 resource 或把 resource ID 放进组件库。
- 选择栏的稳定用户任务是导出所选明细；最多 500 行，达到上限时批量动作返回可见拒绝结果，不发送不完整导出。权限由宿主提供：`canViewInvoice` 控制行操作，`canExport` 控制完整导出与所选导出。组件只把明细行 ID 和当前应用筛选/排序交给宿主 API，不做权限、租户或发票状态判断。
- 状态契约：默认无选中项，批量导出不可执行；选中后可跨页保留，清除/切换模式由宿主 selection controller 管理；导出进行中的反馈由 ProTableSun 的异步批量动作承载；成功后清空选择；空选择、超过 500 行返回拒绝结果；API/下载错误交由工作台错误状态呈现并保留选择以便重试。行悬停、键盘焦点、选择框和批量工具栏沿用 ProTableSun 的公开交互契约。
- 表格列按配置管理，`scroll.x='max-content'` 保留全部业务字段并使用 ProTableSun 的横向滚动；长值按列配置省略/查看，操作标签为“查看单据”和“导出所选”。操作仅由具名 `actionKey` 与宿主回调触发。使用语义化表格、复选框和按钮，图标动作继承 ProTableSun 的读屏名称与键盘焦点；窄容器、暗色主题和运行时焦点几何未做浏览器验证（UNVERIFIED）。
- Schema ID 随模式变化，schemaVersion 取 codec 的 `business-invoice-detail-ledger-v2`。一个 ProTableSun 只接收当前 schema；mode 切换时由 schema identity 管理请求取消和列表状态重置。价格能力通过 response `capabilities.priceVisible` 与宿主授权结果合成，列、汇总和创建动作据此显隐；工厂不持有第二份 React 价格状态。发票号/登记号与行操作使用相同的宿主授权导航回调。
- Catalog 示例在一个 ProTableSun 中运行保存视图 controller；完整接入片段见 [`business-invoice-detail-ledger-protable.md`](./business-invoice-detail-ledger-protable.md)。

#### 状态、报表范围、配置入口、字典字段与导出

- **`StatusDisplay`**：根出口公开；必填 `enumMap: Readonly<Record<string, { text: string; status?: string; color?: string }>>` 与可选 `value` 构成输入。`mode` 默认 `tag`，也可用 `badge` 或 `text`；`label` 覆盖当前文案，`emptyLabel` 和 `unknownLabel` 配置空值与未映射值（默认分别为 `-` 和原始值）。`size="small"` 只调整标签尺寸。预设状态色映射到 Ant Design 语义令牌，字典显式颜色保留。组件不监听状态变化，也不拥有状态字典、授权或业务动作。
- **`ReportQuickRangeButtons`**：受控 API 为可选 `value?: [string, string]`、`label`（默认“快捷筛选”）、必填 `options: readonly { key, label }[]`、`matchValue(value) => key | null` 和 `onSelect(key)`。当前范围是否匹配某选项及 key 的日期含义完全由宿主定义；组件仅用 AntD `Segmented` 展示选择并回传存在于 options 的字符串 key。无匹配时不选中；不解析日期、不自动刷新报表、不拥有清空或请求动作。`label` 作为 Segmented 的 `aria-label`；选项沿用上游键盘行为。组件不额外包装选项，宿主需确保选项数和标签长度适合其可用宽度，窄容器可在外层安排换行或横向滚动。
- **`ConfigEntryLink` / `ConfigEntryFieldLabel`**：Link 接收 `href?`、`permitted?`（默认 false）、必填 `label`、`actionText?`（默认“去配置”）和 `onOpen?`；仅当权限为真且 href 非空时渲染。它使用新标签页链接、`rel="noreferrer"`、阻止点击冒泡，并调用宿主 `onOpen`。可访问名称包含可见操作文案和目标说明（“${actionText}：新标签页打开${label}”）。FieldLabel 接收 `children` 及同一 href/permission/onOpen，另有可选 `show`（默认 true）；通过 Space 将字段文字与链接并排显示，仅当 `show && permitted && href` 时显示链接，否则原样渲染 children。`ConfigurableProFormSelect` 与两个字典选择器通过 `show` 传递已计算的候选/字段显示状态。FieldLabel 的 Space 不换行，长标签应由宿主检查窄宽度。组件不做权限计算、不生成 URL、不执行导航状态更新或返回后刷新。
- **`ConfigurableProFormSelect`**：保留 ProFormSelect 的其他公开 props，另需 `label: ReactNode`、必填宿主 `request` 和 `configEntry`，可选 `configWhen(params)` 与 `emptyText`（默认“暂无可选数据”）。在字段无值、非禁用/只读且依赖条件成立时，用移除 `keyWords/keyword/search/searchText` 的参数向宿主 request 探测基础候选；仅空数组显示配置标签，请求失败隐藏入口并继续向 ProForm 抛出查询错误。实际候选搜索保留其余参数和错误；搜索中不以关键词结果切换配置标签。配置标签打开时记录回访意图，窗口重新获得 focus 后递增刷新版本以重新请求；源请求前移除内部 `configEntryRefreshVersion`。字段校验、候选服务、路由和授权由宿主提供；组件内的 focus listener 在卸载时清理。ProForm 标签和 Select 键盘/表单状态由上游提供；目录无障碍名称来自表单 label。
- **`DictionaryProFormSelect` / `DictionaryFormItem`**：共享 `dictionary: { options, loading?, error?, retry }`、配置入口 props 和 `showConfigEntry?`（默认 true）。前者使用 ProFormSelect，后者用于原生 `Form.Item`/`Form.List` 并克隆一个 AntD Select 子元素，把 options/loading 注入；子元素已有 `notFoundContent` 优先于组件默认内容。未覆盖时按 loading/error/空候选显示“正在加载字典项”/“字典项加载失败 + 重试”/“暂无可选字典项”。只有 `showConfigEntry` 为真、无当前值、无候选、无 loading/error、字段未禁用且授权/href 有效时才显示配置入口；返回窗口 focus 后调用宿主 retry。字典请求、错误分类、权限、路由及真实重试都归宿主；Select 下拉与 Form 的键盘、label、校验由 AntD/ProForm 管理，目录无障碍名称需使用明确字段 label。配置标签并排区不换行，宿主应检查长字段名。
- **`ExportButton` / `ExportDropdownButton`**：`ExportButton` 接收 `canExport?`（默认 true）、必填 `exportFn/fileName/download`，以及 `onPrepareExport/onSuccess/onError`；`canExport=false` 时不渲染。点击后进入 loading，顺序调用请求、下载、成功回调；捕获请求或下载错误交给 `onError`，最终清除 loading。Dropdown 接收 items（每项 `key/label/exportFn/fileName`，可选 `disabled/applyTableLayout`）、`download` 和相同结果回调；禁用项不可选，同 key 应唯一；`applyTableLayout` 默认 true，选中条目时先回调宿主布局意图再执行请求/下载。按钮本身的 click-capture 也会在打开菜单时调用 `onPrepareExport(true)`，所以宿主应将其视为菜单打开阶段的布局激活信号，选择条目后会再收到一次带条目值的信号。二者均不拥有权限判定、API、文件编码/实际下载、表格列授权或用户通知。可见按钮文字为可访问名称，图标不替代文字；AntD 提供按钮 loading、菜单键盘和禁用状态。目录下载只记录回调，不制造文件。布局适配由宿主表格在按钮捕获阶段激活；窄工具栏的按钮排列由宿主控制。
- **目录示例**：Catalog“宿主注入能力”展示状态文案、受控范围、配置入口权限/候选/请求失败、ProForm/原生 Form 字典的空/错误/重试/就绪状态、单项和多项导出的权限/loading/成功/错误回调及禁用菜单项。示例使用本地确定性宿主回调，不调用业务服务，也不下载文件。旧视觉记录没有归档截图和 DOM 几何，故完整页面状态和视口仍为 `UNVERIFIED`；真实服务/权限接线也未验证。

- `BusinessUiProvider` 接受业务宿主的 `hasPermission(permission)` 函数；`PermissionButton` 的 `permission` 由此函数判断，无 Provider 或无权限时 fail closed 并不渲染动作。确认文案、危险标记、异步 `onConfirm`、loading、成功提示和成功回调沿用业务当前实现；异步错误从 `info.msg`、`data.msg`、`response.data.msg` 或 `Error.message` 提取并显示可确认错误弹窗。请求和权限码的含义由宿主负责。
- `MaterialFilteredSelect` 是业务物料业务复合控件；`MaterialSelectField` 与 `MaterialMultiSelectField` 将其接入 ProForm 字段，`materialSelectColumnProps(request, placeholder?)` 用作 ProTable 查询列。筛选模式为 `always/collapsible/hidden`，默认 hidden；保留 `requestKey` 外部刷新、300ms 防抖、族/系统类型/业务分类级联、选中项保留、关键词精确/前缀排序、旧搜索结果丢弃和选中后清空搜索。多选使用 `values/onValuesChange`，单选保留 `value/onChange` 契约；ProForm 注入的 `fieldProps.value/onChange` 会继续参与表单提交。
- 远程 `request({ keyWords, baseType?, categoryId?, familyId? })` 由调用方提供。`BusinessUiProvider.materialSelectCapabilities` 提供系统类型选项、单位标签、族/分类加载、条码查询、扫码枪注册、自定义字段 schema 和配置入口渲染；Sunxu 不调用 host API、字典、权限或路由。扫码仅在 Select 聚焦且未禁用时启用。键盘扫码宿主可通过 `registerScanGun` 的可选第二参数读取 `acceptEvent`、`endKeys`、`stopEndKeyPropagation` 和 `restoreInput`，限制事件目标、消费结束键并在回调前还原输入。旧版单参数注册器仍可使用。失焦、手选、改筛选或来源变化后丢弃过期扫码响应；解析出的物料必须再次命中调用方当前候选请求，否则不触发字段变更并提示“该物料不在当前可选范围内”。多选扫码去重，已选项在搜索结果刷新后仍保留。
- 候选副信息显示规格、单位标签及最多 3 个启用且 `displayJson.showInSelector=true` 的自定义字段；按 `displayJson.sortOrder` 回退到字段 `sortOrder` 排序。自定义字段显示保留业务的 select/multi-select 选项映射、布尔“是/否”、日期/时间格式和计算异常原因提示；schema 加载失败可重试，错误提示“物料选择器副信息加载失败，请刷新后重试”。
- `renderConfigEntryLabel` 由宿主实现可见权限和配置页链接。来源 `ConfigEntryFieldLabel` 接受的 `show` 是已弃用兼容参数，来源实际忽略它；宿主应按授权决定是否返回链接，`onOpen` 用于回到表单时触发候选刷新。未提供此能力时只显示原标签。调用方拥有表单标签、必填/校验规则、字段间距和 ProTable 查询状态。
- **状态与布局**：远程查询 loading、空候选、disabled、过期搜索拦截 warning、无候选的配置入口和扫码失败提示均由组件保留；筛选控件在容器变窄时换行，候选弹层最小宽度 320px，长副信息截断并通过 title 提供全文。族/系统类型/业务分类筛选器宽度默认 168/112/128px；系统类型默认宽度由来源的 92px 调为 112px，确保 Ant Design 6 下“系统分类”标签完整可见，可由 `baseTypeWidth` 覆盖。Form 标签用 ProForm.Item，基础键盘交互由 AntD Select 承担；扫码键盘监听由宿主注册并应在失焦/禁用时注销。
- **目录和证据**：Catalog 的“业务组件目录 → 物料选择器”覆盖桌面/375px 搜索、筛选、单/多选、单位与自定义字段、扫码验证和宿主配置权限。真实 host API/权限/设备接线以及读屏器完整流程仍为 `UNVERIFIED`；证据见 [`docs/verification/mes-material-selector-2026-11-20/README.md`](./verification/mes-material-selector-2026-11-20/README.md)。
- `MasterDataQuickCreateSelect` 保留客户/供应商 `ProFormSelect` 字段和原有 `request/params/fieldProps`；只允许 customer/supplier 两种实体。客户创建返回的权威 `value/label` 以及可选 `salesRepId/paymentTerms` 回填当前字段；单选 `fieldProps.onChange(nextValue, option)`，多选/tags 将 ID 去重追加并回调 `fieldProps.onChange(values, [option])`，使宿主现有销售联动继续运行。新建后把返回选项保留在首屏候选未命中的情况下，并递增刷新参数；候选请求只用去掉 `keyWords/keyword/search/searchText` 后的参数探测基础候选是否为空，搜索与探测状态丢弃迟到响应。禁用/只读字段不展示新建入口；无 `renderDrawer` 或 `canCreate(entity)` 返回 false 时不渲染新建动作。打开宿主抽屉前收起当前选择下拉，避免候选弹层盖住抽屉；配置标签由宿主渲染，收到来源兼容 `show` 信号和返回配置后的刷新回调。`BusinessUiProvider.masterDataQuickCreateCapabilities` 提供 `canCreate`、`renderDrawer({entity,open,onOpenChange,onCreated})` 与可选 `renderConfigEntryLabel`。Admin 的 `app.tsx` 已通过此能力渲染 Sunxu 客户/供应商抽屉，并注入对应权限、创建接口、字典和字段帮助；真实业务服务/权限运行态、默认值业务联动及读屏器流程仍为 `UNVERIFIED`。
- **目录和证据**：Catalog 的“业务组件目录 → 主数据快捷新增选择器”覆盖配置入口回调、客户权限门控、创建后客户默认值/权威 ID、候选第一页未命中时保留新选项、供应商多选追加、禁用门控和 375px 下拉边界。目录使用本地确定性表单模拟宿主抽屉；真实服务/API/权限/路由与读屏器完整流程仍为 `UNVERIFIED`。证据见 [`docs/verification/mes-master-data-quick-create-2026-11-20/README.md`](./verification/mes-master-data-quick-create-2026-11-20/README.md)。
- 会计选择器完整保留来源字段名、标签、tooltip、required、disabled、autoDefault、宽度和 `bookFieldName`；`AccountingBookField` 取主账簿，无主账簿时仅在唯一选项下默认。`FiscalPeriodField` 将账簿编码放进 request `params` 以触发依赖变化后的请求，按期间编码倒序显示状态；只自动选择覆盖浏览器本地业务日期的期间，状态优先级为 open、soft_closed、not_opened、closed、locked，同级取期间编码较新者，不因未来期间已开启而默认未来期间。`VoucherWordField` 同样把账簿编码放入 params，按 `createdAt` 升序并默认首个启用项；当前凭证字无效时也回退到首项，无候选时不虚构默认值。`AccountField` 支持根字段名或 ProFormList 相对 NamePath，禁用/要求先选账簿、仅请求启用且允许记账的科目，后端按关键词搜索并保留 50 条页大小、300ms 防抖和关闭本地过滤。
- `createAccountingSelectorRequests(capabilities)` 为 ProTable 搜索列提供来源原有七类选项适配：启用账簿、组织、币别，账簿期间，允许记账科目，按创建时间排序的凭证字，以及非末级/不可记账且排除当前编码的上级科目。固定状态、账簿条件和页大小由适配器补齐，实际服务请求由 `BusinessUiProvider.accountingSelectorCapabilities` 注入。`renderConfigEntryLabel` 接收来源配置目标和空候选 `show` 信号；表单字段未选值、可用且基础候选为空时才允许宿主显示配置入口，受账簿依赖的期间/凭证/科目还需有当前账簿。配置标签返回后的窗口 focus 会递增请求版本；搜索错误和旧请求不显示陈旧配置入口。真实 host API/权限/配置页面由宿主提供。
- **目录和证据**：Catalog “业务会计账簿与期间选择器”覆盖主账簿默认、当前期间优先于未来已开启期间、凭证字排序默认、账簿参数联动、七类 ProTable 候选 helper、科目远程搜索、空账簿配置入口及手机下拉边界。真实业务服务、授权、配置路由和读屏器流程仍为 `UNVERIFIED`；截图、DOM 间距与交互记录见 [`docs/verification/mes-accounting-selector-fields-2026-11-20/README.md`](./verification/mes-accounting-selector-fields-2026-11-20/README.md)。
- `BusinessUiProvider.actionIntentRoute` 接收宿主当前 `pathname`、`search` 及路由 `replace(path)` 回调；Sunxu 不依赖 Umi。缺少该路由能力时 `DocumentActionIntent` 不触发操作。
- `DocumentActionsDropdown<T>` 保留 `documentId`、`documentNo`、`loadDocument`、`fallbackDocument`、`actions` 和 `onAction`。打开菜单时优先按 ID 加载权威单据，否则使用宿主提供的安全列表投影；依次按单项 `permission`、全部 `requiredPermissions`、后端 `availableActions` 中的 `requiredAvailableAction` 和 `visible(document)` 过滤。动作项按 action key 显示共享语义图标，宿主可用 `icon` 覆盖；动态 label、danger、loading、未找到和失败重试状态保留图标与文字。动作回调收到选中的 key 和单据。当前用户权限和单据请求由宿主提供；页面不在 Sunxu 中复制业务状态机。
- `DocumentCustomFieldPanel` 保留 `objectType/objectId/editable/title`；无 `objectId` 或宿主未注入渲染能力时返回 `null`，字段为空时隐藏整个面板，字段加载错误时仍显示错误内容，切换单据身份时在新状态到达前先隐藏旧字段。`BusinessUiProvider.renderCustomFieldPanel` 接收 `objectType/objectId/editable/showEmpty: false/onDisplayStateChange`；局部 `title` 只由外层容器渲染。业务提供字段 schema、请求、编辑器和内容。切换身份会重置宿主渲染子树；可见性仅由 `hasFields || hasError` 决定，加载中和无字段不占布局。字段权限、保存与验证仍归 host。
- `DocumentViewSwitch` 用 Ant Design `Segmented` 提供 `detail/orders` 两态切换、默认“明细/单据”文案、对应图标和必填 `ariaLabel`；`createDocumentViewSwitch` 可配置无障碍名称和标签，缺省标签不变。`DocumentLedgerViewSwitch` 预设无障碍名称“单据与明细视图切换”。值由宿主控制，未知切换值被忽略；该组件不改变路由、不保存偏好，也不主动刷新列表。
- `DocumentActionIntent` 保留 `action/enabled/onTrigger`；路由 query 中的首个 `action` 匹配且 enabled 时先通过宿主 replace 到当前 pathname 清除 query，再调用详情页已有流程；组件实例只处理一次，深链不得绕过权威详情和预检。
- `DocumentModalForm<T, U>` 保持 Pro `ModalForm` 的泛型和其余 props 透传。默认宽度为 `100vw` 并实际铺满当前工作区，默认 `getContainer` 为 `false`，不穿透 keep-alive 标签容器；只有显式 `viewportFullscreen` 且仍采用默认标签容器时才固定到视口。最小化时取消遮罩并隐藏弹窗，但保持表单挂载、输入值和当前位置；左下角还原条回到同一组件所在工作区。完整宽度的静态 children 会查找 `.document-form-section-title` / AntD Divider 作为分组标题；内容确实需要滚动且至少有两个分组时，在表单顶部显示横向导航并随表单滚动吸顶。当前分组以主色文字、字重和下划线标识；窄容器内横向滚动，边缘提示随滚动位置更新。点击定位时预留导航高度，滚动时同步当前分组；减少动态效果时直接定位。导航只滚动现有表单，不切组卸载字段。`open` 变化时清除最小化状态；表单值与最近一次初始化快照不同时，标题关闭、取消按钮、Esc 和受控 `open=false` 都先询问是否放弃，恢复到初始值后不再提示。初始化快照在 ProForm `onInit` 和打开后的宿主 `afterOpenChange` 回调完成后读取，以覆盖外部 Form 的延迟回填。AntD `setFieldValue` / `setFieldsValue` 不会触发 `onValuesChange`；宿主在用户触发的程序化写值完成后须调用公开辅助函数 `markDocumentModalFormDirty(form)`，组件会按当前值与初始快照判断是否仍有未保存修改。取消后留在当前表单。提交期间关闭和最小化操作被拦截，提交失败保留输入。`documentKey` 用于标识当前记录；省略时从 `initialValues.documentId/recordId/id` 识别。未保存时身份改变会提示放弃并切换，确认后才重建表单；新增会话若没有这些 ID，应由宿主提供稳定 `documentKey`。默认 `destroyOnHidden=true`、`mask.closable=false`、`closable=false`，标题栏提供带无障碍名称的最小化和关闭按钮；可通过调用方 `modalProps.mask` 覆盖遮罩行为。完整宽度子节点由组件提供 `20px 24px 24px` 内边距，render-function children 原样透传；调用方自定义 Modal 语义样式槽及浮层 `style` 会与默认布局合并。固定数值宽度使用普通 Modal 布局；显式自定义 `getContainer` 保留自定义挂载容器，但仍应用完整宽度布局。完整宽度 Modal 保留 `document-form-modal` class 供业务宿主现有全局样式过渡使用。组件只管理当前会话内的表单修改态，不负责将草稿持久化到服务端、请求、权限、路由或业务校验。
- **分组导航契约**：`DocumentModalForm` 内部业务组合，负责定位现有分组，不切换或卸载字段，不发起请求。标题来源、分组发现与显示条件沿用表单契约；使用带名称的原生 nav 和按钮，当前项提供 `aria-current="location"`。默认、悬停、焦点和当前项使用主题表面、文字、边框及主色令牌；无分组或无需滚动时隐藏。顶部吸附于弹窗 body，定位与表单滚动留出导航高度；窄容器单行横向滚动，长标签完整保留。加载、错误和权限由表单及字段负责。Catalog「单据编辑弹窗」提供分组示例；吸顶、滚动定位、窄屏和深色渲染为 UNVERIFIED。
- `DocumentLineQuantityInput` 是受控数值编辑器：有效数值变化立即交给宿主，清空时只保留本地空草稿、不发送 `null`；失焦时恢复宿主当前值。`InputNumber` 的范围、精度、步长和外观 props 继续透传。
- `StatusDisplay` 是状态字典到视图的唯一映射复合组件，所有宿主使用同一实现。标签模式组合 `StatusTag`，徽标模式组合 Ant Design `Badge`，文本模式输出带语义色的内联文本；三种模式都保留状态文字，颜色不单独表达状态。根宽度随内容，组件不设固定宽度或主动换行；窄容器内的换行由父布局决定。宿主传入值、字典、回退文案和颜色；组件不内置领域状态、授权、请求或状态迁移。目录示例覆盖已映射、空值、未知值、颜色覆盖和三种模式；实际视口与几何证据见 `docs/verification/component-normalization-2026-11-26/`。
- `TableLongText` 保留业务表格现有的 `mes-table-long-text` class，默认使用 `LongText` 的两行换行模式；可用 `maxLines` 调整行数，也可显式选择 `displayMode="truncate"` 使用 64 字符截断和对话框。两行模式的全文 Popover 支持鼠标悬停、触摸点击和键盘 Enter/Space 打开，Escape 关闭；点击不冒泡到可点击表格行。`isTableLongTextValue` 只接受 string/number。
- `AmountText` 保留 `value/prefix/precision/placeholder` API；默认前缀为 `¥`、精度为 2、占位符为 `-`，使用 `zh-CN` 分组格式化，空值和非数字显示占位符。格式化后的字符串交给 `BusinessUiProvider.maskAmount`；没有宿主能力时 fail closed，空值为 `-`、金额为 `****`。金额显隐状态和权限仍由业务宿主管理。
- `AmountPolicySnapshotTag` 保留嵌套快照解析、默认规则文案、版本展示、公式回退、数量/金额详情 Popover；显式 `mask` 优先，否则使用宿主金额脱敏能力。快照输入接受根对象、`priceSnapshot`、`amountPolicySnapshot` 与 `result` 嵌套形态，未识别有效 `policyCode` 时显示 `-`。
- `DateText` 保留 `date/datetime/time` 三种格式（`YYYY-MM-DD`、`YYYY-MM-DD HH:mm`、`HH:mm`），默认 datetime；空值和无效日期显示 `-` 或调用方占位符。`UserText` 优先显示 `realName`，回退 `username`，再回退 `—` 或调用方占位符。
- `ListKeywordSearch` 是列表单一关键词查询的通用输入控件，必填 `ariaLabel` 和 `onSearch`；受控场景由宿主传入草稿 `value/onChange`，命名的 Ant Design `Form.Item` 场景由表单注入这两个属性。`placeholder`、`loading`、`suffix` 及标准 Input props 由宿主提供。`mode` 为 `expanded | collapsible`，默认 expanded；有已提交关键词时输入保持可见。控件以具名原生 `<search>` 包裹 AntD `Input.Search`，包含统一清除与搜索提交按钮；输入法组合期间按 Enter 不提交。`ProTableSun` 的标准查询关键词配置于 `ListSchema.query.keyword`，不再使用 `keywordSearch` prop。
- `DocumentKeywordSearch` 是单据领域的薄封装，不是第二套外观：它复用 `ListKeywordSearch`，只提供单据默认提示、受控值到草稿的同步以及提交 trim/清空立即提交语义；保留 `value`（默认空字符串）、`placeholder`、`loading`、`mode`（默认 expanded）和必填 `onSearch`，查询字段与执行由宿主提供。`MenuSearchInput` 的导航建议、Select/Combobox 的候选过滤、扫码/追溯等显式执行动作属于不同任务，不改造成列表关键词搜索。
- **工作台搜索标准**：标准 CRUD 查询通过 `ListSchema.query.keyword` 和 `query.fields` 配置；工作台拥有查询草稿、表单布局与提交行为，宿主接入请求及查询状态变化。其他自定义列表组合仍可直接使用 `ListKeywordSearch`。目录示例覆盖关键词、结构化筛选和大量字段查找，不依赖业务 API。
- **文本原型**：标准列表：`[输入姓名、企业或电话] [搜索] [清除] [筛选] [列表操作]`；容器确实不足时，同一输入可采用紧凑展开态，并保持当前已生效关键词可见。
- `DefaultRouteHint` 仅在有 `materialId` 且没有 `routeId` 时调用必填的 `requestCandidates({ materialId, customerId, routeSelectionDate })`；取首个 `recommended` 候选，组合路线编码/名称、版本和原因。没有推荐路线时显示业务指引；请求错误静默隐藏，条件变化或卸载会丢弃迟到响应。服务请求和错误策略留在宿主。
- `CustomerMaterialCell` 支持 `combined/internal/customer` 三种模式。combined 时客户别名优先并在下一行保留内部物料值；缺少别名或两者相同则不重复显示。拆分模式可仅在名称字段按对应来源显示规格。`customerMaterialSortValue` 与主值一致，别名优先回落内部快照。内部 `materialId` 是权威身份；客户别名是销售单据的冻结快照，客户输出打印模板不应使用此比较单元格。
- `EntityThumbnail` 保留缩略图优先、预览图回退、主题 `controlHeight` 默认方形尺寸（显式 `size` 覆盖）、无图 Tooltip 图标、损坏图 SVG fallback 和 AntD 图片预览。图片存在时点击/双击停止冒泡，避免触发行选择或编辑；无图提示沿用源实现，不截断行事件。
- `FileUrlsInline` 以受控 URL 数组管理附件，先 trim、去重并忽略空项；保留仅查看、空态、编辑删除和多文件上传。默认最多 20 个、单文件 20 MB；默认允许 jpg/jpeg/png/webp/pdf/doc/docx/xls/xlsx/csv，可通过 `maxCount`、`maxSize`、`maxSizeByExtension`、`accept`、`allowedExtensions` 覆盖。上传将文件放入 `FormData.files`，保留扩展名、大小和并发上传数量校验，上传 URL 交给 `onChange`；未注入上传能力时阻止上传并提示配置缺失。图片通过 AntD `Image.PreviewGroup` 预览；PDF 在当前标签工作区内打开 Drawer，普通附件走授权代理下载。
- `DrawingFilesInline` 沿用 `FileUrlsInline` 的值与上传契约，默认只收 jpg/jpeg/png/pdf；可传 `availableFileUrls` 展示订单头附件选择器，候选仅含图片/PDF。已关联订单附件仍写回当前明细行值；移除旧关联时保留该行独立上传的 URL。源字段名、回调和空态/上传提示均可覆盖。
- `DrawingFilesGallery` 以 `groups[{key,title,description?,urls}]` 按来源分组，空组被过滤；每组显示附件数和图片数，只把图片 URL 交给 `onPrint`，且需同时启用 `canPrint` 和回调。图片打开 Image Preview，PDF 打开 PDF Drawer，其他文件点击下载；文件名优先使用宿主原名解析能力，否则从 URL 解码并回退标签名。
- `PdfPreviewDrawer` 保留页码、上一页/下一页、60%–200%（每次 20%）缩放、PDF 下载和加载/解析错误的下载恢复。页面按预览区域可用宽度渲染；Drawer 留在当前 keep-alive 容器，不用新窗口或裸 URL iframe。宿主通过 `BusinessUiProvider.drawingFilesCapabilities` 提供授权 `fetchFileBlob` / `downloadUrl` / `downloadBlob`、上传 `uploadFiles`、`resolveFileDisplayNames` 与 `pdfWorkerSrc`；Worker 必须和宿主解析到的 `pdfjs-dist` 完全同版本。缺少代理或 worker 时显示明确错误，Sunxu 不调用 host API、鉴权或文件服务。Catalog 用本地确定性能力适配器覆盖这些回调，真实业务代理接线仍归宿主。
- `MaterialDrawingsPanel` 保留物料图纸列表、默认首项选中、当前文件切换和图片/PDF/GLB预览；所有文件下载、仅有编辑权限时的上传/删除、上传策略加载与失败状态、扩展名/大小/数量限制、待上传列表、普通文件与 GLB 分别上传及按选择顺序恢复 URL。未返回 URL、请求失败、只读空态、删除确认和成功后清空/选中首项/刷新回调都保留。图片使用 AntD `Image.PreviewGroup`、PDF 复用 `PdfPreviewDrawer`，GLB 通过 `renderModelPreview(url, name)` 注入；文件服务、策略、权限结果、文件名/URL、消息与错误格式均由 `MaterialDrawingsPanelCapabilities` 注入。Catalog Demo 覆盖编辑权限切换、策略错误与预览类型；真实宿主文件代理接线及视口为 `UNVERIFIED`。源文件 SHA-256：`716b4db60255de468da108b58381c0efdcdea77233f5e637a9c4566b797b3b12`。
- `GlbModelViewer` 接收宿主已授权且浏览器可读取的 `url` 与名称；保留 GLTF 场景加载、轨道旋转/缩放、网格显示、材质线框、恢复相机、加载中/失败状态及卸载、URL 变化和加载竞态时的 renderer/controls/geometry/material/texture 清理。与 `MaterialDrawingsPanel.renderModelPreview` 插槽可组合；three 及 OrbitControls / GLTFLoader 是可选 peer，仅在组件挂载时动态导入，Vite 库构建将其外置，未使用 Viewer 的消费者不会因静态业务入口加载 three。依赖版本与业务当前 `0.185.1` 对齐。源组件 SHA-256：`9e6ae482a3e1fb61cafc08e8153e7896478785d24b08328bfcde861c0fd985d5`。Catalog 独立展示正常/错误状态；实际渲染及无 three 消费端打包验证因 UV 暂停为 `UNVERIFIED`。
- `DocumentLineBatchSettingsButton` 保留业务明细字段 schema；`number` 支持 `min/max/precision`，`date` 的 patch 收到 `YYYY-MM-DD` 字符串，`select` 的 patch 只接收字符串（数值选项仍归一为 `undefined`），`text` 保留最大长度。字段需独立勾选，勾选后留空表示清空；`required` 字段为空时阻止应用并提示。直接调用 `buildDocumentLineBatchPatches` 时可传日期字符串，UI 日期控件产生的 Dayjs 值会格式化为同一字符串。远程选择字段通过 `request(params, values)` 加载候选，竞态结果会丢弃；请求中对应 Select 显示 loading，失败在字段旁显示错误和“重试”入口，重试后清除错误。
- 业务适配组件不请求 host API、不查权限；远程候选请求、权限判断、状态字典和 `onApply` patch 提交由宿主提供。它们位于 `src/business/**`，从 `sunxu-web/business` 导入。
- 业务套件目录中的表格固定列宽为 566px；窄屏将横向溢出限制在表格内，并提供可聚焦命名区域，以左右方向键、Home 和 End 浏览列。
- 两个适配器的桌面/375px 触摸窄屏/844×390 横屏渲染、全文查看、批量字段区滚动、键盘表格滚动与 DOM 几何记录见 `docs/verification/mes-ui-suite-2026-11-19/README.md`。读屏器完整流程仍为 `UNVERIFIED`。
- `DocumentModalForm` 的工作区全屏、视口全屏、固定宽度、遮罩点击不关闭、最小化保留草稿、键盘 Space/Enter 还原、关闭和宿主提交已有历史渲染证据，见 `docs/verification/mes-document-modal-form-2026-11-20/README.md`。本次新增的长表单分组导航、未保存退出确认、`documentKey` 切换保护和提交期间关闭保护尚未做浏览器交互验收，标为 `UNVERIFIED`；自定义 `getContainer` 组合和读屏器流程也标为 `UNVERIFIED`。宿主 keep-alive 标签在删除或刷新路由前须调用 `confirmDocumentModalFormsCanLeave(paths)`；自动回收应跳过 `hasDirtyDocumentModalForms(paths)` 命中的路由，并可通过 `subscribeDocumentModalFormRegistry` 在修改态变化时刷新候选。用户操作导致的 `setFieldValue` / `setFieldsValue` 应在写入后调用 `markDocumentModalFormDirty(form)`；组件会将当前值与初始化快照比较，恢复原值后清除未保存状态。初始数据若由宿主在 `afterOpenChange` 回调中填入，组件会在该回调完成后重新捕获基线。Catalog 的“单据编辑弹窗”包含程序化写入示例。确认离开后再移除路由，避免最小化窗口随页面销毁而丢失草稿。
- `DocumentCustomFieldPanel` 在 Catalog 真实路由覆盖有字段、空字段、加载错误、无单据和身份切换；桌面/375px 几何、截图与 DOM 状态记录见 `docs/verification/mes-document-custom-field-panel-2026-11-20/README.md`。真实 host API/编辑器宿主接线与读屏器流程标为 `UNVERIFIED`。
- `DocumentLedgerViewSwitch` 在 Catalog 真实路由覆盖“明细/单据”受控切换、无障碍名称与窄屏布局；状态只在页面内变化，URL 不变。截图、几何和 DOM 状态见 `docs/verification/mes-document-ledger-view-switch-2026-11-20/README.md`。业务各页面的本地偏好、列表 ref 刷新时机与数据读取为宿主行为，未迁移或验收。
- `ProductionBomSelect` 保留 `name`（默认 `bomHeaderId`）、`label`、`materialId`、`saleOrderId`、`saleOrderItemId`、`autoSelectSingle`（默认 true）、`dependencies`、`params`、`fieldProps` 和其余 ProFormSelect props；默认依赖物料、销售订单及订单明细。显式 ID 优先于同名表单字段。关键词读取 `keyWords/keyword/search/searchText` 并统一传为 `keyWords`；请求同时携带物料和订单上下文。基础请求恰有一个候选且字段仍为空时自动回填，已有选择不会覆盖；查询和自动探测共用请求序号，迟到结果不覆盖新状态。Select 保留远程搜索、关闭本地过滤、清空和“可选，不选则自动使用默认BOM”提示。字段名用于 ProForm 校验消息，显式 `tooltip` 覆盖业务默认 `bomHeaderId` 字段帮助。`BusinessUiProvider.productionBomSelectCapabilities` 注入候选请求、原字段帮助和配置标签；宿主标签负责 `canBom` 权限与 `/material/bom` 新标签页导航。来源当前 `ConfigEntryFieldLabel` 将 `show` 保留为弃用兼容参数并忽略，因此即使候选不为空，有 BOM 配置权限仍显示配置入口；从配置页返回 focus 后重发候选请求。未注入能力时只显示字段标签，不自行请求、授权或路由。Catalog 覆盖空/唯一/多候选、自动选择、权限标签和字段帮助；由于当前 UV 构建/测试暂停，真实路由渲染、375px 几何与浏览器证据为 `UNVERIFIED`。
- `MaterialSupplierPriceTierSummary` 复制价目数组后按等级字典码升序、默认价目优先、`priority` 升序排序；最多显示前三个等级 Tag，尾部用 `+N` 汇总其余项。无等级显示“无等级”，默认价目蓝色标记，币种优先价目币种并回退 `CNY`，单价按四位小数显示后交给宿主金额脱敏。Catalog 覆盖金额显隐、等级名称、默认价目、币种与折叠；桌面/窄屏真实渲染仍为 `UNVERIFIED`。同源的 `MaterialSupplierPriceTiersModal` 作为独立读写组件单独迁移与追踪。
- `MaterialSupplierPriceTiersModal` 保留物料/供应商上下文、新增立即开表单、按当前关系请求首 100 条、物料等级与单位回显、权限门控、三点操作、删除确认、成功提示和列表/宿主刷新。表格字段包括等级、采购价（币种/计价单位/四位金额脱敏）、税率/含税、数量区间、有效期、优先级、默认、状态和供应商料号；表单保留新增 18 项、编辑 19 项（状态仅编辑），编辑时锁定等级/币种/生效日期，新增时默认 CNY、UTC 今天、active 与上下文供应商字段。创建/更新/删除、字典/单位列表、权限结果和备注 help 由宿主注入；请求错误继续由 ProTable/ModalForm 按源端 Promise 行为处理。Catalog 覆盖读写权限、表单直接打开、删除确认、金额脱敏和单位换算；真实浏览器渲染及几何/键盘证据为 `UNVERIFIED`。
- `CustomFieldFormSection` 并发请求字段 schema 与编辑态当前值，按 `fieldKind=input` 和 `displayJson.showInForm=true` 生成输入字段；保留 number/decimal、boolean、date、datetime、select、multi-select、long text/file/image 和普通文本映射，尊重 `optionsJson.enabled=false`、validation `min/max/maxLength` 及 `requiredPolicy=create/update`。详情值写入 `customValues`；向宿主回传 schema 版本、全部输入 key、表单可见 key 和当前值。请求序号会丢弃旧对象的迟到响应；加载失败显示宿主错误及“重新加载”。未注册能力时显示明确的服务未配置错误，不访问 host API。`CustomFieldFormSection` 与 `CustomFieldValuePanel` 编辑抽屉复用同一份领域字段类型映射。目录覆盖创建/编辑必填差异、值回填、无字段和加载失败；当前组件级路由渲染、视口几何及浏览器证据为 `UNVERIFIED`。`CustomFieldValuePanel` 已作为独立公开组件迁入 Sunxu；Admin 通过 `app.tsx` 的 `BusinessUiProvider.renderCustomFieldPanel` 能力以及工装详情页直接消费，schema/value 请求、保存和权限结果由宿主注入。
- `DocumentLineCustomFieldFormItems` 按 `isActive !== false`、`displayJson.showInForm === true` 与 `fieldKind=input` 过滤字段；复制 schema 后按 `displayJson.sortOrder` 回退 `sortOrder` 升序。每项生成 `Col(span=colSpan ?? 6)`，字段路径为 `[...namePrefix, 'customValues', fieldKey]`；保留 number/decimal/money、boolean、date/datetime、select/multi-select、long text/file/image 和普通 Input 映射、`optionsJson.enabled=false`、`requiredPolicy=none` 与日期 ISO/`YYYY-MM-DD` 序列化。组件无内部请求/权限/持久化；宿主提供 schema 和前缀，父级提供 AntD `Row` 与表单实例，校验展示由 `Form.Item` 管理。Catalog 覆盖可见/停用/公式/隐藏字段、类型、排序、禁用选项、初始值回填、提交和空字段。UV 已解锁；真实业务路由、窄视口几何、键盘和深色主题验收尚未完成，保持 `UNVERIFIED`。
- `MaterialTablePicker<TMaterial>` 保留默认单选、受控/非受控弹窗、初次打开时按 `value/values/selectedRecords` 回填、单选 radio/行点击、多选 checkbox/跨页保留、双击切换多选、选中清单移除和确定前数量大于零校验。左侧系统分类映射 `baseType`、自定义分类映射 `categoryId`；物料目录搜索按名称/编码关键词请求，固定筛选参数优先于 UI 筛选。可选客户口径按当前页物料批量覆写库存，请求失败保留公司口径。多选数量摘要按单位分组，库存/订购数各自汇总；预览表显示已选物料、数量、库存、规格、单位、缩略图和删除入口。`BusinessUiProvider.materialTablePickerCapabilities` 要求宿主提供当前业务默认分页对象，以保留全局 page size 记忆与浮层挂载策略；物料服务、分类、客户库存与单位字典也由宿主注入。Catalog 用本地确定性服务覆盖分类筛选、搜索、单双选、数量、客户口径与缩略图；当前 UV 暂停期间未做真实路由渲染与视口验收，证据为 `UNVERIFIED`。
- `BatchMaterialAddButton<TRow>` 复用物料表格选择弹窗，并保留 `buildBatchMaterialOption` 的物料字段/自定义字段运行时快照映射。`BatchMaterialRecord.serialTrackingEnabled` 按宿主提供的布尔值、空值或未提供状态原样传递，序列号业务校验由宿主负责。扫码聚焦与批量选料的实际设备验证为 `UNVERIFIED`。已有 ID、同次重复选择会跳过；仅当至少新增一行时去掉空白占位行；`maxRows` 基于有效旧行计算剩余名额，完整保留默认数量 1、用户录入数量、重复提示和超限提示。先将 `nextRows` 交给 `onRowsChange`，再回调 `onAdded(addedRows, materials, nextRows)`。目录场景覆盖空占位清理、已有物料去重、数量透传和最大行数提醒；浏览器实测仍为 `UNVERIFIED`。

#### `MaterialSupplierPriceTiersModal` 组件规格

计价单位候选由宿主提供，组件沿用基本单位和换算关系渲染字典标签。编辑保留未改动的计价单位，主动清空时提交空字符串，按基本单位计价。

- **职责 / 层级**：业务采购领域复合组件；查看并维护单个物料与供应商关系下的阶梯价。
- **非目标 / 可见所有者**：不实现价格匹配或采购业务规则；页面负责何时打开组件及上下文，业务宿主负责读写、权限解析、字典、单位换算和跨区刷新。
- **来源真相 / 组成**：AntD `Modal`、`Popconfirm`、`App.message`，Pro `ModalForm` 与 host `ResizableProTable`；结构为列表弹窗、三点行操作和条件显示的新增/编辑弹窗。
- **API**：`materialSupplier: SupplierPriceTierContext | null` 控制列表弹窗；`createImmediately` 默认 `false`；`onClose` 必填；`onChanged` 可选。能力由 `BusinessUiProvider.supplierPriceTierCapabilities` 提供，包含 `requestPriceTiers`、`requestUnitConversions`、币种请求/选项、权限布尔值、创建/更新/删除及字典和 help 数据。
- **权限 / 状态**：没有请求能力时显示配置错误；列表读取权限不限制展示。仅 `canCreate` 可显示新增动作，仅 `canUpdate` 可显示编辑，仅 `canDelete` 可显示删除确认。创建、更新、删除成功后显示消息，重载当前表格并调用 `onChanged`；请求失败保留 ProForm/ProTable Promise 错误行为。`createImmediately` 在上下文打开时直接进入新增表单。
- **表单契约**：新增有 18 项、编辑多一个状态字段；编辑锁定等级、币别、生效日期。数量精度、税率范围、价格四位精度、税含口径、报价单位转换、默认价目、有效区间和供应商物料字段沿用业务源映射；新增价格为空时返回错误且不关闭表单。
- **令牌 / 布局 / 响应式**：列表弹窗宽 1040px，横向滚动 `x=1160`；维护表单宽 560px、垂直居中，主体最大高度为视口减 200px 并单独滚动。遵守 AntD 宿主主题；窄屏弹窗折叠行为仍待真实渲染确认。
- **无障碍 / 组合边界**：AntD Modal、ProForm 字段标签和 `RowActions` 提供命名和键盘行为。外层页面必须提供业务上下文和 `BusinessUiProvider`，组件不读取 Umi 或业务服务。
- **证据**：对应业务当前源文件 SHA-256 为 `5ca8b6975876eab916fc53440b6673ee3b9fd7c2ccc31315eb65f9a0f4529cfb`；Catalog 使用本地 mock 服务和权限切换。真实路由、窄屏布局、键盘路径及深色主题为 `UNVERIFIED`。

#### `DocumentLineCustomFieldFormItems` 组件规格

- **职责 / 层级**：业务单据明细业务表单组合；依据宿主传入的字段 schema，在已有表单中渲染可编辑字段。
- **非目标 / 可见所有者**：不加载 schema、不保存值、不执行权限或业务校验、不提交单据；字段行、分组与间距由包含它的业务表单负责。
- **来源真相 / 组成**：Ant Design `Row` / `Col` / `Form.Item` 及 `Input`、`InputNumber`、`Switch`、`DatePicker`、`Select` 是控件与交互真相；Day.js 负责日期值转换。结构为 `Fragment → Col → Form.Item → 对应字段控件`。
- **API**：`schema` 可为对象、`null` 或 `undefined`；`namePrefix` 必填，类型为 `(string | number)[]`；`colSpan` 可选，默认 `6`。无输出事件；值通过父级 AntD Form 的 NamePath 提交到 `[..., 'customValues', fieldKey]`。
- **字段规则 / 变体**：只展示 `isActive !== false`、`showInForm === true`、`fieldKind === 'input'` 的字段；排序使用 `displayJson.sortOrder`，不存在时回退 `sortOrder`。数字/小数/金额、布尔、日期/时间、单/多选、长文本/文件/图片及普通文本映射沿用业务源实现；只有 `requiredPolicy === 'none'` 时不添加必填规则。无可见字段时返回 `null`。
- **状态矩阵**：默认字段及值由 schema / Form 提供；聚焦、选中、禁用及校验状态由 AntD 控件和父 Form 承担。空 schema 为无输出。加载、请求错误、提交成功/失败不适用，因为本组件不发请求或提交；错误恢复由父表单负责。目录示例覆盖可见字段、空字段和提交。
- **令牌 / 布局 / 响应式**：不定义独立颜色、间距、边框或动画 token；控件遵守宿主 AntD 主题。每个字段按 `colSpan` 放入调用方 `Row`，组件不创建 Row、不设置 gutter 或断点；父级控制有效宽度与窄屏重排。
- **无障碍**：字段标签通过 `Form.Item label` 与控件关联；必填规则由 Form 校验；键盘操作与焦点态由 AntD 控件提供。组件不额外设置 ARIA live region 或覆盖焦点样式。
- **组合 / 数据边界**：必须位于有效 AntD Form 和调用方 Row 内。schema、NamePath 前缀及初值由业务宿主传入；Sunxu 不导入业务服务、权限码、路由或持久化逻辑。
- **证据**：业务源文件 SHA-256 为 `f4995364497d5a689c390a93421a9949c198ba963e0aa59ef382c4ae36f3039b`，与盘点时一致；Catalog 有可运行示例。UV 已解锁；真实渲染、窄屏几何、键盘路径与深色主题尚未完成验收，均为 `UNVERIFIED`。

#### `documentLineCustomFieldColumns` helpers 契约

- **职责 / 数据边界**：为业务单据行自定义字段复用 schema 显隐、排序、默认宽度、编辑器、列、保存 payload、公式预览投影和汇总规则。所有函数都是纯呈现或数据转换；schema、业务行、API 请求/响应、权限过滤和保存由宿主提供。
- **公开 API / 签名**：导出 `DocumentLineCustomFieldCarrier`、`DocumentLineCustomFieldFormValues`、`DocumentLineCustomFieldRuntimePreviewItem`、`DocumentLineCustomFieldSummary`、`DocumentLineCustomValuePayload`；并导出 `getVisibleDocumentLineCustomFields(schema, displayKey)`、`getDocumentLineCustomFormFields(schema)`、`getDocumentLineCustomFormDisplayFields(schema)`、`resolveDocumentLineCustomFieldWidth(field)`、`sumDocumentLineCustomFieldColumnWidths(schema, displayKey)`、`summarizeDocumentLineCustomFields(rows, schema)`、`toDocumentLineCustomFieldFormValues(value)`、`buildDocumentLineCustomValuePayload(row, schema)`、`buildDocumentLineCustomFieldRuntimePreviewItems(rows, schema)`、`applyDocumentLineCustomFieldRuntimePreview(rows, previewItems)`、`renderDocumentLineCustomFieldEditor(field, value, onChange)`、`createDocumentLineCustomFieldLineColumns(schema)`、`createDocumentLineCustomFieldColumns(schema, options)` 与 `createDocumentLineCustomFieldColumnsForAntd(schema, options)`。继续复用公开 `DocumentLineCustomFieldDefinition`、`DocumentLineCustomFieldSchema`、`DocumentLineColumn` 与 `DocumentLineRow` 类型。
- **字段 / 列规则**：显隐要求 `isActive !== false` 且对应 `displayJson.showInForm/showInDetail/showInList === true`；排序取 `displayJson.sortOrder`，缺失时回退 `sortOrder ?? 0`。列宽使用正数 `displayJson.listWidth`，否则 long_text=200、date/datetime=168、boolean=96、其他=140。编辑行列展示 input 与 formula；formula 通过 `CustomFieldCell` 只读呈现，保存 payload 只包含启用 input。编辑器沿用 number/decimal/money、boolean、date/datetime、select/multi-select、长文本/file/image 和普通 Input 映射；日期读字符串、写 datetime ISO 或 `YYYY-MM-DD`。
- **payload / 预览 / 汇总**：payload 保留所有启用 input 的既有值（包含隐藏 input），过滤停用/公式/过期 key；下游新行未设置的可见空值省略，显式 `null` 保留。Runtime preview 使用 schema `systemFields` 投影记录值，quantity 缺失时读取 qty；`Array.from` 保留稀疏数组的密集顺序，预览结果按数组索引原序回填，缺少结果的行原样返回。汇总公式字段读取 `customComputedValues`，普通字段读取 `customValues`；空值不参加计算，count_non_empty 统计剩余项，数值聚合遇到非法值或没有有效值时返回 `null`，不伪装成 0。
- **列组合 / 无障碍**：AntD 与 ProColumns builders 默认生成 detail 列，可通过 `displayKey`、`prefixTitle`、`getCarrier` 调整展示来源；普通 AntD 列不附加 ProTable 的 search/sorter 配置。编辑器只返回原生 AntD 控件，标签、Form.Item、校验布局和可访问名称由调用方提供；单据行编辑列以 `required` 标记必填，不创建表单或提交。
- **目录证据 / 限制**：`DocumentLineCustomFieldColumnsDemo` 使用本地确定性 schema/行数据，覆盖隐藏值保留、空值省略、显式清空、formula readonly、聚合非法值、`quantity <- qty` 和按行序应用预览；请求、权限与持久化不在演示组件内。Catalog 已在 1440px 和 390px 视口渲染；本批几何/点击证据见迁移记录。真实业务路由与宿主 API 接线仍为 `UNVERIFIED`。

#### 标准单据列表与明细台账

单据和明细使用同一个 `ProTableSun`。两种模式可以声明不同的字段、筛选项、动作和个人视图范围。通用组件统一渲染搜索、筛选、工具栏、表格、分页和状态。宿主提供当前 schema、业务查询、权限和动作回调。保存视图由 `viewController` 接入。业务抽屉和录入表单继续通过动作回调打开。

#### 业务打印布局规格

- **`PrintLayout`**：保留 `title`、`docNo`、`metaLines`、`printDate` 和 `children` 契约；默认日期与打印时间均使用 `zh-CN` 本地化格式。包含 `/logo.png`、右侧元信息、正文和“本文档由业务系统生成”页脚，并按源实现渲染 A4 `PRINT_STYLES`。
- **`DotMatrixLayout`**：保留可选 `companyName/docNo/docDate`、必填 `title/children`；缺少编号显示 `—`，缺少日期时使用当前中文日期。只渲染 `.dm-root`、抬头和正文，针打黑白宋体/连续纸样式作为 `DOT_MATRIX_STYLES` 导出，由打印宿主放进 iframe。
- **`LabelLayout`**：保留 ref 与 children，按 `orientation` prop 优先级、宿主 `getOrientation()`、默认横版依次选取 `.horizontal/.vertical` 类。标签纸尺寸偏好仍由业务宿主维护；组件不访问 localStorage。`LABEL_STYLES` 保持从源端复制并导出，供打印宿主独立注入。
- **组合 / 边界**：三种布局均为 ref-forwarding 容器，不负责读取单据、调用打印、选择打印机或保存纸张设置。打印样式字符串可从 `sunxu-web/business` 导入；标签方向通过 `BusinessUiProvider.labelLayoutCapabilities` 提供，单次展示可用 `orientation` 覆盖。
- **证据**：三个业务源文件 SHA-256 分别见迁移账本，Catalog 覆盖标题元数据、A4 表格、针打表格和标签横/竖版切换。UV 暂停期间没有真实打印 iframe/页面几何和打印设备验收，均为 `UNVERIFIED`。

#### `CustomFieldValuePanel` 组件规格

- **职责 / 层级**：显示单个业务对象的自定义详情字段、公式结果和计算错误；可编辑时打开 DrawerForm 编辑可输入字段。
- **查询 / 展示**：并发请求 schema 与对象值；详情只筛 `displayJson.showInDetail=true`，输入表单只筛 `fieldKind=input` 且 `showInForm=true`。公式值读取 `customComputedValues`，普通字段读取 `customValues`；保留布尔 Tag、选项 label、多选、日期/日期时间本地格式、空值占位和公式异常 tooltip/ARIA 标签。
- **状态 / 保存**：无对象 ID 时不渲染；切换对象后请求序号丢弃迟到响应。保留 loading、错误、无字段/无可见字段空态、`showEmpty`、`emptyExtra` 和 display state 回调。编辑按钮仅在 `editable`、存在可输入字段且宿主配置 `saveValues` 时出现。保存时携带 schema 版本，并保留当前 schema 下所有输入字段已有值与表单值，成功后关闭并刷新详情。
- **表单字段**：number/decimal、boolean、date、datetime、select/multi-select、long text/file/image 和普通文本；必填遵循 `create/update` 规则，保留 min/max/maxLength 验证。
- **边界**：`BusinessUiProvider.customFieldFormCapabilities` 提供 schema/value 请求、保存与错误文案。组件不读 host API、Umi 权限或路由；没有保存能力时仍可查看，不提供编辑入口。
- **证据**：基于当前 host `CustomFieldValuePanel.tsx` 的显示、抽屉和保存行为；Catalog 覆盖有字段、空字段、加载错误、只读/可编辑和保存。UV 暂停期间真实路由、视口几何和键盘/主题验收为 `UNVERIFIED`。

#### `FormulaDesigner` 组件规格

- **职责 / 层级**：在自定义字段表单中编辑公式表达式，查看系统/自定义字段、可用函数和运算符；父级表单拥有表达式字段和最终保存。
- **目录 / 预览**：按对象类型请求字段 schema，支持搜索、字段/函数/运算符插入和样例数据编辑；预览展示结果、依赖字段、标准化/可读表达式与服务端类型诊断。公式计算和错误文案由 `FormulaDesignerCapabilities` 注入。
- **状态 / 权限**：保留 schema 与预览 loading/error 状态、当前字段不能自引用、公式字段等不可引用候选及只读权限；只读时仍可检查目录和公式预览，不提交保存。
- **边界**：`getExpression/setExpression` 与宿主表单字段绑定；组件不保存自定义字段、不调用 host API/权限模块。`FormulaDesignerDemo` 通过本地 schema 与确定性预览展示编辑、预览和只读切换。
- **证据**：来源 `FormulaDesigner.tsx` SHA-256：`b4c4dc318febd2e1e42447a5773bc0cde6d331908601b3306a2251043006f9d0`。真实 schema/计算服务、路由、视口几何、键盘和读屏验收为 `UNVERIFIED`。

#### `ApprovalPanel` 组件规格

- **职责 / 层级**：在业务详情中显示审批状态、当前步骤、处理意见时间线和审批动作；审批流未配置或宿主实体已不在可提交前置态时按业务规则隐藏。
- **状态 / 权限**：保留 `none/pending_approval/approved/rejected/cancelled` 状态、`draft/submitted` 前置态判断、待提交/无提交权限提示、提交动作、仅提交人撤回、全局审批处理权限与当前节点双重限制、驳回原因必填、重置/撤回/提交确认。
- **数据 / 请求**：加载状态通过请求序号隔离迟到响应；动作成功后显示源端提示、刷新审批状态并回调 `onStatusChange`。`onDataChange` 只接收当前实体最新状态。
- **边界**：`BusinessUiProvider.approvalCapabilities` 注入实体级权限判定、全局审批处理判定、状态查询、提交/撤回/重置/处理 API；Sunxu 不导入 Umi、权限常量或 host API。
- **证据**：组件来源 SHA-256 记于覆盖账本；Catalog 覆盖待提交、审批中、驳回、通过、终止和可操作/只读切换。UV 暂停期间真实路由、视口几何及键盘/主题验收为 `UNVERIFIED`。

#### `BomCostSnapshotEditor` 组件规格

- **职责 / 层级**：展示并调整当前单据 BOM 成本快照或库存快照；业务规则和服务端二次校验仍由 BOM API 执行。
- **API / 状态**：保留 `bomHeaderId`、`productQty`、`asOfDate`、`variant=cost|inventory`、受控 `value/onChange`。BOM ID 变化或刷新时请求服务端预览；缺少 BOM ID 时清空快照。成本与库存模式显示不同列/摘要，库存模式统计未删除行缺料数量。
- **交互 / 行能力**：仅服务端 `lineCapabilities` 允许时开放需求量调整、删除、批准替代料切换。删除行可恢复；保留调整原因失焦保存、供应商价候选优先/默认/等级标签、多候选人工选择提示、缺价说明、成本合计和警告。每次改配以更新后快照再次请求服务端预览。
- **边界**：`BusinessUiProvider.bomCostSnapshotCapabilities` 提供 `requestCostPreview` 和物料单位标签；组件不访问 BOM API、字典 hook 或业务页面权限。替代料选择复用 Sunxu `MaterialFilteredSelect`。
- **证据**：组件来源 SHA-256 为 `d59d443b9e79d2b5e2d5573792a1fff3e61f713e7846d99464a4fa7e5cc54d82`；Catalog 覆盖成本/库存模式、缺料、价格选择和行改配。UV 暂停期间真实路由、页面几何和键盘/主题验收为 `UNVERIFIED`。

#### `ImportDrawer` 组件规格

- **职责 / 层级**：通用 Excel 导入抽屉，提供模板下载、文件选择、Base64 提交、结果统计和错误明细。
- **状态 / 交互**：保持 `upload/importing/result` 三阶段；关闭会清空文件和结果，结果页“继续导入”重置回上传。开始导入仅在有文件时可用；失败回到上传并显示错误。模板下载显示 loading，成功提示开始下载，下载失败保留错误文案。
- **结果契约**：保留新建/更新/跳过/错误计数及物料档案、系列新建/更新/复用统计；有创建或更新时调用 `onSuccess`，单纯跳过/错误不会刷新。
- **边界**：`downloadTemplateFn` 与 `importFn(base64)` 由调用方提供；Sunxu 负责 FileReader 与通用浏览器文件下载，不调用 host API。保留文件类型 `.xlsx/.xls`、`maxRows`、tips 与结果错误滚动区。
- **证据**：组件来源 SHA-256 为 `6ce3bf1b8adaf23e578c5829be3eac310071f6040c9d267c742e262130468d7c`；Catalog 覆盖成功/部分失败/请求错误场景与导入回调。UV 暂停期间真实目录路由、视口几何和键盘/主题验收为 `UNVERIFIED`。

#### `ImportWorkbenchDrawer` 组件规格

- PC 资料维护、建账和盘点人员从当前工具栏或原单进入，直接选择 XLSX。已有仓库、来源、有效权限由宿主传入，避免二次选单或另建导入中心。只有可编辑档案才选模式，关联数据和可写字段由业务服务裁定。
- `sunxu-web/business/documents` 公开抽屉保留 `targetType / targets / profileId / open / onClose / onSuccess`。宿主按需提供 `modes / context / contextFields / onComplete`。目标键由宿主的 `ImportWorkbenchBindings` 绑定，权限、模板、字段、预览、分页、校对表和执行服务由 `BusinessUiProvider` 注入。切换目标、模式、范围或文件后旧预览作废，重新预检后才能执行。
- 内部通用文件区由抽屉和盘点原表单共同使用。文件选择后自动预检，工作表不唯一时选表，列歧义时可更正映射。差异及错误支持筛选和翻页。预检失败保留文件，警告要求确认，零变更不写入。直接执行以任务和计划标识返回单据回执，带入模式只向表单传完整行和任务标识，原表单负责保存和关闭。更新模式由宿主注入 `scopeIds` 或 `updateFilter`，下载和上传预检都核对范围。`updateTotal / updatePartSize` 用于超限分包。本人在同一业务对象最近一次有错误或部分成功时，可经 `requestRecent` 下载校对表。失败保留反馈，部分成功按行区分已导入与未导入，校对表只含未成功分组。
- 预检可返回 `warningGroups`。每类以 `code` 标识，按 `label` 显示，点击行数按 `sourceRowNos` 查看涉及的行。同一行可有多类影响，全部确认后由 `execute` 回传 `confirmedWarningCodes`。无分类的旧目标保留原确认方式。
- `requestRecent` 可按任务 ID 和当前业务范围查询，响应 `processing` 时停用重复提交并定时复查。重开后由宿主识别待取回的回执，用户查看后经 `acknowledgeResult` 清除标记。切换范围时取消查询，遇断网仅重查原任务，不自动重放。宿主负责用户隔离及回执持久化。
- 使用 AntD 6 的 Drawer、Space、Upload、Select、Button、Checkbox、Alert，表格沿用 ResizableTable。操作行窄屏自动换行，长文本折行，表格独立横向滚动。交互、焦点、禁用、加载、选择和主题色继承默认令牌。错误播报且可重试，汇总有状态播报，图标按钮提供无障碍名称。
- 库存领域在 `CreateStockCountModal` 和 `StockCountDetailDrawer` 通过 `imports` 注入目标与回填适配，分别处理范围、实盘。勾选明细可只下载所选行，未勾选时按仓位筛选或全单下载，超限分包。新建时误传原单表可携文件转回原单重新预检。保存时遇到同一快照的并发变更，按最新行版本复核后由用户再次保存。复用 `StockCountLineFormList`，已盘值须明确开始才保存，空白不清值，冲突确认后替换。按可用动作开放暂存和提交，审核表单补差异原因，盲盘不展示受控数量。关闭或重建前保护尚未提交的更改，保存失败可保留输入重试。
- 目录示例见 `ImportWorkbenchDrawerDemo`、`StockCountDocumentComponentsDemo`。隔离浏览器中使用模拟服务验证了警告确认、断联重查、分页取回、键盘横向滚动与长表操作。真实登录、线上权限、主题矩阵仍为 `UNVERIFIED`。

#### `BomImportWorkbenchDrawer` 组件规格

- **职责 / 层级**：BOM 专属导入抽屉。通用 `ImportWorkbenchDrawer` 不包含 BOM 映射方案选择、映射后数据列和待建物料候选确认/忽略，因此此组件保留这些领域交互，并固定请求目标为 `bom`。
- **映射 / 预览**：抽屉打开时读取启用的 BOM 映射方案，默认选择默认方案或首个方案；支持按当前方案下载模板和上传 Excel 预览。优先显示预览响应中的行，没有行但有任务 ID 时读取首 100 行；保留源行、映射 JSON、状态、错误及警告明细和汇总，允许配置是否导入警告行。
- **候选 / 执行**：预览产生任务 ID 后读取首 100 条待建料候选；支持选择候选后批量确认建料（基础类型、物料类型、分类、采购类型、备注）或忽略，并在操作后刷新候选。只有预览任务存在时可执行导入；执行错误保留工作台并提示，成功回传 `onSuccess` 并关闭。
- **边界**：`BomImportWorkbenchCapabilities` 注入映射方案、模板、预览、行诊断、候选读取/确认/忽略、执行、单位和状态标签、物料选项、字段帮助及消息；组件不读取 host API、字典 hook 或权限常量。文件读取和通用 Blob 下载留在 Sunxu。
- **证据**：组件来源 SHA-256 为 `1ac565f675d9ebb69adaa3bb2e034e7135bc0dd55ccfd1527553a1c1a83b5697`；目录示例为 `BomImportWorkbenchDrawerDemo`。真实业务路由、视口几何、键盘和主题验收因 UV 暂停保持 `UNVERIFIED`。

#### `AllowedEquipmentPriorityField` 组件规格

- **职责 / 层级**：在工序表单中维护允许参与排产的设备范围、优先级、设备默认单件工时和按班次覆盖的工时。
- **状态 / 交互**：允许设备为空时表示按设备类型/工作中心匹配全范围；有设备时按用户排序优先级参与排程。设备选择弹窗保留分页搜索、工作中心及下级设备过滤、多页选中、确认后去重；删除允许设备时同步清理其班次工时配置。已配置设备详情失败时提示并保留移除能力。
- **工时规则**：默认设备工时和班次工时均按分钟/件输入，精度 4 位；班次值覆盖设备默认值，设备默认值为空时继承工序默认值。班次不得重复配置；班次列表分页全量加载，新配置只提供启用班次，已有停用班次作为当前历史值保留并禁用，空余启用班次可新增。
- **边界**：设备与班次列表、设备详情、设备类型字典标签和业务记忆分页配置由 `BusinessUiProvider.allowedEquipmentPriorityCapabilities` 提供；设备范围和工时仍写入当前 AntD 表单字段 `value` 与 `equipmentTimeProfiles`。
- **证据**：组件来源 SHA-256 为 `7e068d2c25047e24820ea3a313e9dd500014fa24c6cc847e66f51899efee75ef`；Catalog 展示设备候选、优先级和班次配置。UV 暂停期间真实目录路由、视口几何和键盘/主题验收为 `UNVERIFIED`。

#### 生产排程工作流组件

- **自动/计划排产**：`AutoScheduleDrawer` 保留排产算法、方向、派工规则与缓冲策略，候选工单分页搜索、预览/结果、工序安排和 BOM 外协摘要；`ScheduleFromPlansDrawer` 保留计划/工单树、筛选、已排状态、委外行、结果和刷新回调。宿主可通过行的 `scheduleAction` 提供下一步操作，并用 `onOpenPlanAction` 接入已有工单排产、重排或批次下达，`allowedPlanActions` 由宿主按权限限制入口。关联工单弹窗展示工单状态，宿主可按权限通过 `onOpenWorkOrder` 打开工单详情；未提供时保留只读查看。仅创建或替换操作可勾选，未提供该字段时沿用原有规则。策略、查询/预览/提交 API、权限、状态标签和错误消息由宿主注入。
- **分析/方案**：`BottleneckPanel` 保留日期范围、瓶颈计划/实际工时与利用率；`ScenarioCompare` 保留方案指标比较、当前基线、风险/改进量、选择并采纳回调。方案组件维持业务请求契约，不额外提交仅用于展示的 `bufferRatio`。
- **手工排程/台账**：`EntryFormDrawer` 保留工单扫码/选择、工序、资源、日期、班次、设备与工作中心联动、加载/验证和提交回调；工单 ID 因扫码改变时清空原工序、工作中心和设备，同一工单重复扫码则保留已选值。`EntryList` 使用 `ResizableProTable`，保留排产业务列序、搜索/状态筛选、服务端分页/排序、复制/编辑/删除/批量状态动作及确认，并在结果区工具栏提供列设置齿轮和表头拖拽调宽。列宽、显隐和顺序按稳定列表 key 保存在浏览器本地；服务端排序不写入浏览器排序缓存。工单/工序/资源/班次请求、状态与权限、字段帮助、消息、删除确认、刷新和路由由宿主注入。
- 开启 `EntryFormDrawer.preserveDurationOnMove` 后，修改开始时间或设备时，结束时间框显示“保存后按班次计算”。待确认记录可以另选结束时间。`update` 仅在结束时间按分钟比较有变化且晚于开始时间时提交 `plannedEnd`。留空或未改动时由宿主按班次推算结束时间。已确认记录锁定结束时间。新建和未启用该选项的表单保持原校验。沿用抽屉布局和日期选择器的键盘操作。目录中的排产列表和甘特图均可进入编辑，实际渲染为 `UNVERIFIED`。
- **甘特**：`ProductionScheduleGanttView` 与现有 `ProductionSchedulePlanningWidgets`、`ScheduleGanttWidgets` 组合，保留时间窗口/缩放/下钻、热力/产能、条目拖拽/缩放/选择、资源泳道、待排项拖入、上下文动作与阻止行告警；跨资源拖拽按最终资源分别提交，清空设备时保留合法空资源状态。待排产面板位置、容量条位置及右键选中行为可由宿主配置。甘特数据、日期计算、资源/状态呈现、权限动作、路由与拖拽提交由宿主注入。
- **来源证据**：迁移归档中的 7 个源组件 SHA-256：AutoScheduleDrawer `08941101d38bff06dc7328c25b226865b4e8165e8809fb9996870b64122a93c8`；BottleneckPanel `de6e647cd338866ea5323c1da7aa80c39de42aeefc9a385420756d3f1445d3fa`；EntryFormDrawer `a46a491d26461ce576df623c63565fcbc3db3c0f485b506c4d25f56690bafbd2`；EntryList `9a529de6083995d161179bb318f0a6be6162daf9063a1f5948be2d3d179bb284`；ScenarioCompare `6ab0eec2a4f0daaa3c4a0393c7315f7d43655871e4492b7fe84837f63bab7047`；ScheduleFromPlansDrawer `b7b4ae680ae2a67c2e47ddf84985defb2e54e35699aecd799931e2fb96513437`；GanttView `b5b628b32bcf2a75e1a115222565fc24111e4d0f3113f03eea81a32fbd2e2e16`。当前 `EntryFormDrawer` 与 `EntryList` 同在 `src/business/domains/manufacturing/ProductionScheduleEntryComponents.tsx`，该实现文件 SHA-256 为 `b3d63b3c7753bd7484973e75cb42d2a20819a138df5b813723a97790947dea7b`。Catalog `ProductionScheduleWorkflowsDemo` 在本地 capabilities 下已于 1440×900、1024×768 渲染，验证齿轮弹层、表头拖宽和本地列宽缓存，证据位于 `docs/verification/production-schedule-entry-list-2026-11-26/`；真实业务路由/API/权限接线仍为 `UNVERIFIED`。

#### `ProductionShiftCalendar` 班次与例外日历

- 班次表单保留归属范围、班次名称/类型、计薪系数、工作日、开始/结束时间、跨天、休息时段、生效日期和启用状态；结束日期早于开始日期时阻止提交。工作中心/供应商切换及空值序列化沿用业务行为。
- 例外表单保留固定节假日/维护/加班类型、单日或日期范围、全天/时段及班次关联；日期顺序、必填日期/时间和非全天时段校验不变。班次和例外列表都保留服务端筛选/分页、刷新、授权创建/编辑/删除、删除确认与变更记录入口。例外状态列默认把缺省状态视为启用；具备例外编辑权限的用户可以确认后启用/停用，状态写入只提交 `{ isActive }`；停用例外仍保留在管理列表，但后端排产和产能查询会排除它。
- `ProductionShiftCalendarCapabilities` 注入读写 API、归属/班次选项、权限、字段帮助、消息、删除确认和历史查询；UI 不访问 host API 或权限码。`shiftPermissions` 与 `exceptionPermissions` 分别控制两张表的新增、编辑、删除、例外启停和历史入口；未提供时兼容使用 `permissions`。非全天例外的开始/结束时间必填消息可分别通过 `messages.exceptionStartTimeRequired` 与 `messages.exceptionEndTimeRequired` 覆盖；未提供时沿用 `messages.allDayTimeRequired`。Catalog 的 `ProductionShiftCalendarComponentsDemo` 使用本地确定性数据，包含停用状态与启停操作。
- 当前共享实现 `ProductionShiftCalendarComponents.tsx` SHA-256：`980d9e458e16892eb933595730b6912dc9586262251589f15df33a86fadce072`。Catalog 确定性演示已验证 1440×900 与 1024×768 的状态列、确认启停和横向滚动；截图、DOM 几何、交互结果与线上登录页证据见 `docs/verification/calendar-exception-status-2026-11-27/`。真实 MES 业务路由、权限账户和 API 写入仍为 `UNVERIFIED`。

#### 业务首页快捷入口与工单生产组件

- `DashboardShortcutConfigModal` 打开时读取固定入口偏好和自定义入口；读取失败可重试。保留按业务模块排序、固定入口显隐、不可访问状态提示、自定义入口新增/编辑/确认删除、最多 20 个自定义项，以及名称/模块/平台/HTTP(S) URL 校验。显隐、排序和增删改成功后立即保存并回写偏好；入口目录、访问权限结果、读写服务和通知由宿主注入。Modal 在窄视口使用视口内宽度并限制正文高度。源文件 SHA-256：`c389ddb6c9fce449cf0bd472cf62c050524755015e0de864e0d03e4bd23117dc`。
- `WorkOrderBatchReportModal` 仅呈现可批量报工工序，按前置依赖排序；保留外协/跳过/无剩余量/质检阻断/非产出/需工时会话等过滤、上下游转移批量与合格数量门槛、报工人/排班/设备/时间/完成量/报废量/原因/备注、报废照片与现场照片上传，以及部分成功/失败结果。工单与工序、候选请求、照片上传、批量提交、字段帮助和反馈由 `WorkOrderBatchReportCapabilities` 注入。源文件 SHA-256：`b09a10d2d73b56aebbcc6b7381c466f3542f52adbc5503a988c787fe368604cd`。
- `WorkOrderMaterialShortageSection` 保留 BOM/物料就绪检查、需求行数量调整/删除、供料来源解算/按行覆盖、生产计划关联/创建、补料及退回单创建、执行/取消/冲正、分页供料记录与打印动作。权限结果、库存/工单/计划/供料/打印服务、选项字典、单位和数量格式、自定义字段、表单帮助与错误反馈由 `MaterialShortageCapabilities` 注入；宿主仍需提供 BOM 选择与单据自定义字段能力。源文件 SHA-256：`72e593c70ede5ff2b10ab85d69187d70d0a7094f80f754ac1183344426d59991`。
- `checkMaterialReadiness` 的 `ready` 决定原有缺料动作，`message` 提供摘要。可选 `displayTone` 仅控制摘要的成功、提醒或错误样式及读屏状态；缺省时齐套显示成功，其余显示提醒。齐套但存在共用库存风险时可传 `ready: true, displayTone: 'warning'`，保留原有动作规则。可选 `sharedStockRisks` 按库存池去重显示次级预警，按需求行呈现已知顺序的预计缺口；`supplyActionHint` 保留原供料建议，`nonSharedStockWarnings` 保留其余提示，未提供时回退到 `warnings`。摘要随容器换行，状态同时使用图标与文字。Catalog 提供齐套、当前缺料与共享库存预警示例；真实业务路由渲染为 `UNVERIFIED`。
- `WorkOrderTemporaryReportQrPrint` 是非 JSX UI helper：保留工序/工单状态打印资格、临时报工门户 URL fallback、动态文字转义、每张 A4 六个标签分页、有效期与打印窗口流程。门户 origin、二维码 SVG renderer、日期格式和窗口策略由宿主注入；该来源不是 JSX import 组件，因此在覆盖账本的 `supplemental_page_local_ui_helpers` 单独登记，不计入 627/237 组件引用。源文件 SHA-256：`3927f816c1b0d728d4a5eba0798c63757121a91bbf6cc7b4a2be37f667b34587`。
- `DashboardShortcutConfigModalDemo` 与 `WorkOrderProductionComponentsDemo` 已接入 Catalog 并使用确定性宿主能力。以上迁移的真实 host API/权限接线、浏览器页面/打印窗口、键盘交互和视口几何受 UV 暂停影响，均为 `UNVERIFIED`。

#### 外协订单台账与进度抽屉

- `OutsourcingProgressDrawer` 打开时并行加载工序步骤和首 100 条进度记录，并展示当前二维码。步骤支持增删、名称/数量上限校验，计划量不得低于已上报量；保存后刷新步骤/记录/二维码。重生成二维码前保留旧码失效确认；进度记录保留步骤、加工数量、合格/缺陷量、来源、提交人和时间。空态与只读权限仍可查看历史。
- 台账服务、步骤/进度/二维码服务、权限结果、二维码 URL/renderer、日期格式、打印能力和成功反馈均由宿主注入。`OutsourcingComponentsDemo` 使用确定性数据覆盖视图/筛选、批量打印映射、步骤维护和二维码。台账/抽屉来源 SHA-256 分别为 `3d8cad75b57cffd2f4db8f6f715e29d48f0016d9c777a10941561de236785cd5`、`a07690a8655eb87024e96650a5a5a6aa7b619e63b06ac4e5e51982a44452dfe4`；真实宿主、浏览器及视口验收为 `UNVERIFIED`。

#### `CustomerQuickCreateDrawer` / `CustomerFormFields` 与 `SupplierQuickCreateDrawer` / `SupplierFormFields`

- **职责 / 层级**：在客户/供应商选择器中创建主数据；Sunxu 业务套件承载字段表单、抽屉生命周期、校验与创建成功后的选择值适配。
- **字段 / 校验**：客户保留名称必填、邮箱格式、简称/联系人/电话/邮箱/微信/企业微信/飞书、等级/行业/收款条件字典、销售员远程搜索与当前值回显、非负两位信用额度、地址及备注。供应商保留名称必填、邮箱格式、简称/联系人/电话/邮箱、评级/供应品类/付款条件字典、采购员搜索与回显、非负整数交货天数、地址及备注。
- **提交 / 状态**：提交失败保持抽屉打开；请求层已处理的业务/HTTP 错误不重复弹 toast，其他客户端异常显示错误；字段校验失败提示数量且保留字段内联错误；成功回传实体 ID/名称，客户另回传销售员 ID 和收款条件，再显示成功消息并关闭。
- **边界**：业务创建请求、字典下拉实现、用户候选、字段帮助文案和配置入口由 `BusinessUiProvider.masterDataQuickCreateCapabilities.forms` 注入；表单字段值、名称和校验规则由 Sunxu 业务组件统一维护。
- **证据**：客户源 SHA-256 为 `7cef4989aef55b5342d6d8b15e2d8b973d65fa949dce2b2b82a3397dddacbad2`；供应商源 SHA-256 为 `604dd2be3cb7344a423958bde5d82ce0991e12c272ad019c13321f6b4e385ccb`。Catalog 展示两类表单和创建回调；UV 暂停期间真实目录路由、视口几何和键盘/主题验收为 `UNVERIFIED`。

#### 自定义字段展示与物料列表列适配

- `CustomFieldCell` 优先显示计算异常原因，其次用计算值回退原始值；布尔、单选、多选、日期和日期时间格式统一，空值为 `-`，异常展示带 Tooltip 的告警文案。
- `materialCustomFieldColumns` 仅显示启用且配置为列表可见的字段，按显示排序排序并按配置宽度生成只读 ProColumns 或明细行列；选项 label、计算字段和错误回退共用 CustomFieldCell。只读列可选注入 `maskAmount` / `priceAllowed`，仅对 `money` 类型遮罩，并可用 `amountVisibilityRevision` 通知可调整列宽表格更新金额 render 闭包。
- `useDocumentCustomFieldDetailVisibility` 在启用且对象类型有效时请求 schema，只有含启用详情字段才展示展开入口；禁用/对象切换时隐藏，组件卸载或参数变化后忽略迟到响应。schema 请求使用 `BusinessUiProvider.customFieldFormCapabilities.requestFormSchema`。

#### `DocumentBomOpenButton` 组件规格

- **职责 / 层级**：以链接按钮打开当前单据 BOM；无单据 ID 或宿主无查看权限时显示 `—`。
- **交互 / 权限**：保留“查看单据 BOM”默认文案、按钮属性覆盖及 `initialEdit` / `initialImport` 快捷入口；快捷入口无更新权限时降级为只读文案并清除编辑/导入意图，且保留文件图标。可编辑能力只在 `editable` 与更新权限同时满足时传入抽屉。
- **边界**：Sunxu 业务套件提供查看/编辑/导入抽屉、层级明细、排除/恢复、路线、单位、自定义字段、粘贴与 Excel 导入、校验和两阶段保存交互。宿主通过 `BusinessUiProvider.documentBomOpenCapabilities` 注入权限、API、字典、字段 schema、路线策略、文件和物料选择器；`searchMaterials` 用于导入匹配，`searchSelectableMaterials` 用于仅展示启用物料的人工选择，保持两条业务路径的筛选口径；宿主也可暂时提供旧式 `renderDrawer` 适配器。
- **证据**：组件来源 SHA-256 为 `fe7024f884b319177797c329b9c80d962e49455db42e074f790163dbefebf2fe`；组件类型检查与库/目录构建通过，Catalog 接入完整抽屉与只读权限状态。真实业务路由和浏览器视觉验收为 `UNVERIFIED`。

#### 单据 Modal 样式适配

- `mergeDocumentModalStyles` 合并调用方语义槽与业务单据表单默认样式，支持工作区/视口 overlay、公式工作台和带内边距的表单 body；`mergeDocumentModalPanelStyle` 将全屏尺寸落在对话框面板并保留调用方覆盖。
- 遮罩交互通过 `modalProps.mask.closable` 配置；组件默认不允许点击遮罩关闭，调用方使用 `mask` 对象覆盖该行为。
- 完整宽度 `DocumentModalForm` 的 Pro 包装层、内部表单布局和 Modal 语义插槽共同参与高度分配；表单 body 自己滚动，视口层使用 `100dvh`。
- **边界**：样式只定义布局；业务字段、公式 schema、保存状态和路由由业务宿主控制。未运行浏览器验收，视口和嵌套 keep-alive 几何为 `UNVERIFIED`。

#### 业务标签模板

- **模板字段**：物料标签显示名称、编码、可选规格、字典单位和物料条码（无条码时回退编码）；批次标签显示批号、可选物料/供应商/生产日期/有效期；设备标签显示名称、编码、可选型号/工作中心；包装单元显示包装号、可选产品/编码/批次/数量单位/包装类型/仓库；工装显示名称、编码、可选类型/规格；工单显示工单号、可选产品/编码/数量单位。
- **条码 / 格式**：所有二维码尺寸 48、容错级别 M；工单 QR 值按 `work_order` 与 ID 由业务宿主编码。包装和工单数量最多显示 4 位小数；物料单位用宿主传入字典标签。
- **边界**：组件只布局标签内容；`renderBarcode`、`unitLabelMap` 和工单 `buildQrValue` 由宿主注入。`LabelLayout` 的打印纸张方向仍由 `BusinessUiProvider.labelLayoutCapabilities` 决定。
- **证据**：六个业务标签模板源码分别迁入 `src/business/domains/printing/LabelTemplates.tsx`。Catalog 展示模板字段与宿主 adapter 插槽；UV 暂停期间打印机/纸张真实预览为 `UNVERIFIED`。

#### 业务打印 Hooks

- **`usePrint`**：返回 `contentRef` 与 `handlePrint`，使用 A4、10mm 页边距和调用方提供的文档标题。
- **`useDotMatrixPrint`**：返回打印 ref/回调；保留 241×140、241×93、241×279、190×140、210×140mm 预设，自定义纸张尺寸、本地公司抬头设置，并在打印 iframe 使用连续纸专属样式。
- **`useLabelPrint`**：返回打印 ref/回调；保留横/竖版标签纸预设、自定义宽高、本地纸型设置、自动方向和标签专属打印样式。
- **依赖 / 边界**：三个 Hook 使用 `react-to-print` peer dependency；纸型/公司抬头偏好使用业务约定的 localStorage key。打印模板数据、浏览器打印目标和打印操作由宿主控制。
- **证据**：对应业务源文件及 `LabelTemplates/index.ts` 汇总出口已迁入 `src/business`。UV 暂停期间浏览器打印预览和实际标签机输出为 `UNVERIFIED`。

#### 业务打印动作与记录

- **`PrintAction`**：打印设置以“打印”提交，自动创建打印记录并打开预览；保留模板/纸型设置加载、份数上限、提交并发保护、批量逐项创建与失败重试、纸张尺寸、打印确认和可选 PDF 下载。
- **`PrintRecordsAction`**：保留打印历史列表、详情请求竞态隔离、预览、补打原因必填/字数限制和授权补打。
- **宿主能力**：`PrintJobActionsProvider` 接收打印选项和记录 API、权限结果、状态判断与文案、文件名策略、HTML 净化、消息和刷新回调；业务请求、权限码和文件命名规则不写入 Sunxu。
- **安全与限制**：预览 iframe 使用 sandbox，进入预览/打印前必须经过宿主 HTML 净化。Catalog 使用确定性 mock 能力；真实业务接口、PDF 文件、打印窗口和打印机输出未验收，当前均为 `UNVERIFIED`。

#### 业务单据打印模板

- **模板**：送货单针打、送货单 A4、质检报告、领料单、工序流转卡、采购订单针打、采购订单 A4、采购入库单、销售订单和生产工单。
- **保留内容**：各模板的来源字段、单据与关联信息、明细表、数量/金额汇总、二维码位置、备注和签字区域；针打版继续使用 `DotMatrixLayout`，A4 版继续使用 `PrintLayout`。
- **宿主能力**：二维码绘制与内部二维码载荷、单位/质量/单据/工序/付款条件文案、金额脱敏和可选公司抬头由模板 props 提供；组件不访问 host API、权限或路由。
- **目录和证据**：`BusinessPrintTemplatesDemo` 覆盖 10 种模板及确定性宿主 adapters。因当前 UV 暂停，真实打印视口、浏览器打印预览与打印设备输出为 `UNVERIFIED`。

#### 业务打印选项适配器

- 保留四类模板类型的固定标签和业务支持范围筛选；业务选项过滤停用业务并显示“业务名称（业务类型）”；模板选项显示默认标记与当前版本；纸型选项显示毫米尺寸和默认标记。
- 已发布模板、打印业务场景和纸型服务均由 `PrintOptionsCapabilities` 提供；分页上限也由宿主传入。适配器只负责过滤/映射与请求参数，不包含 host URL 或请求客户端。

### 打印模板字段与盘点明细组件

- `TemplateFieldSelector` 的 `value/onChange` 为受控字段路径；`businessType/templateType/layoutPreset/disabled` 决定字段候选与可编辑状态。宿主 `capabilities.loadFields({businessType,templateType})` 提供业务字段；枚举值、条码字段、偏好字段列表、默认数量上限和代码版式规则均由宿主提供。组件保留不可见/数组/条码过滤、必选项锁定、序列号模板默认字段、优先字段与数量上限、分组搜索和 `@dnd-kit` 拖拽排序。源文件 SHA-256：`e9f2e04937971025227bb40727f3dab8363dd809960126a35c8de43d1cd38536`。
- `TemplateLayoutPresetSelect` 保留必填 ProForm.Item `layoutPreset`、响应式单选卡片和全部 12 种内联 SVG 图示；调用方按模板类型筛选 `options` 并映射真实模板值到对应 thumbnail。`formItemProps` 承载业务字段帮助，`rules` 可覆写默认必填校验。来源 SHA-256：`2e661e65dc2bfd084bdad07bea95fe4868239c3e3c647ee4398e13d650905e80`。
- `GridPrintDesigner` 保留业务网格设计画布、八类模板预设、v2/v3 schema 归一化、旧 detail schema 迁移、单元格/明细 band 编辑、合并/拖动/缩放/撤销重做、沉浸编辑、纸宽辅助线和草稿预览。字段权限过滤和字段/样例数据、纸张参数、预览动作由宿主提供；保存、发布、实际打印和路由继续由宿主控制。`dataSource` 引用应稳定，避免父级重渲染触发重复加载。来源组件 SHA-256：`bd641249aa0aa247a4f1a3363d1f8831a295a62b2e8458daf68fd5018a090b02`；factory：`6f43164a29088b7fe6127d51313cdb33dcb4f2bac63e7353b78acbcd9d92e708`；schema：`71753ff5bcbfdf6916e4d191c37d0efaf234b9aa3fe0ecfaceaa8062207e790b`。Catalog 示例已接入。
- 网格属性面板复用 Ant Design `Checkbox` 编辑单元格四边。选择未配置内容的格子时，四边默认关闭。开启一边后，`onChange` 输出当前位置的 1×1 单元格，其 `content` 为 `{ type: 'static_text', text: '' }`，四边开关写入 `style.border`。合并纯空白区域后，四边默认关闭，仍可在同一属性面板启用需要的边。键盘可聚焦并通过空格切换边框，撤销和重做沿用设计器历史。Catalog 的 B4 可验证单格边框，C4–E4 可验证合并后加边，A4 的数值用于检查相邻内容保留。已在 Catalog 的 1440×960 与 1024×900 视口验证边框操作、键盘、撤销与重做。MES 宿主登录后的路由渲染为 `UNVERIFIED`。
- `TemplatePrintComponentsDemo` 在 Catalog 中切换标签、单据和连续纸类型，覆盖字段搜索/锁定/默认值，以及宿主映射的版式和 12 个预览图。真实模板 API/保存接线、浏览器渲染与视口验收为 `UNVERIFIED`。
- `StockCountLineFormList` 现在从传入 Form 实例内部 `Form.useWatch('lines')` 读取行数据，与当前业务源实现一致；调用方不再向组件重复传递 `lines` 快照。其余 props 提供自定义字段 schema、仓库/库位状态、最小行数和 capability。保留物料表格选择/批量加入、空行判定、客户/供应商货主字段、货主和物料切换后的引用清空、仓位候选、批次及自定义字段、配置页返回刷新。来源文件 SHA-256（包含当前源工作区改动）：`283c6383c79ed0220792dc2c6bcb1fac98e0c9a71d49549f196941951837ae57`。目录示例也已改为依赖组件内部观察。
- `CreateStockCountModal` 保留仓库/仓位、盘点方式/日期/备注、手工明细、动态行自定义字段、创建 payload 映射及成功回调；warehouse/location 字段、默认日期/方式、payload builder、创建 API、权限与提示由宿主提供。
- `StockCountDetailDrawer` 保留明盘/盲盘账面字段显隐、计数状态和动作授权、行自定义字段、明细维护、实盘数量/备注批量设置，以及提交、审核过账、冲正、取消的校验和确认流程；业务服务、日期字段、状态/货主文案、单位和权限由宿主提供。组件需要与 `StockCountLineFormList` 一起使用，且宿主在 `BusinessUiProvider` 注入物料选择器能力。
- `StockCountDetailLedger` 保留关键词/盘点单号/物料/仓库/仓位/批号/日期筛选，仓位筛选权限门控、多选状态与默认“已审核”、动态明细/物料字段、物料/数量/单号/状态/仓库/仓位/时间列、详情跳转、服务端分页/排序、当前视图导出、保存视图、批量打印插槽和六项汇总。列表/导出请求、权限结果、远程选择器、动态字段列、保存视图 controller、批量打印 props、导出/新建权限码和格式由业务宿主注入。源 SHA-256：`f9678041e3063aed4f90ca08594cd88fffccd14bf08391013004eac7f1426f13`。Catalog 使用本地确定性响应；真实 API/权限接线和浏览器视口验收为 `UNVERIFIED`。
- `StockConversionDetailLedger` 保留转换单状态/日期/物料筛选、投入与产出行、自定义字段、状态列、数量汇总、保存视图、服务端排序、单据打开与新建/打印回调；列表/导出请求、权限、状态字典、动态字段 schema、保存视图 controller/shared refs、格式与路由由宿主注入。源 SHA-256：`ff3e1ce1c6a1cd2e49cd927031035644a8ec41c982cd66c71b1d656952574ea8`。两项 Catalog Demo 使用本地数据；真实 API/权限与视口验收因 UV 暂停为 `UNVERIFIED`。
- `StockCountDocumentComponentsDemo` 使用确定性本地仓库/物料/盘点数据覆盖创建和详情动作。真实业务服务、权限与打印接线、视口/键盘/屏幕阅读器验收为 `UNVERIFIED`。
- 组件的业务数据、策略、字段文案与路由能力由宿主注入。当前 UV 暂停期间未运行浏览器/类型检查，组件类型兼容、真实表单联动和实际视口均为 `UNVERIFIED`。

### 采购、报价、领用与入库明细台账

- `PurchaseRequisitionItemsTable` 是采购申请列表展开行的只读物料表。列序为物料名称、编码、规格、单位、需求/已下单/剩余数量、建议供应商和采购/到货日期、行号、备注和审计日期；行号优先使用 `lineNo`，缺失时按 `sortOrder + 1` 或当前行序回退。缺少期望到货日期时显示红色“未填写”标签。单位、数量和日期格式函数由宿主传入；剩余数量缺失时按 `max(0, 需求数量 - 已下单数量)` 计算，非法数量按 0 处理。组件不读取业务服务、不判断权限，也不拥有采购申请列表/展开状态。Catalog 示例和 SSR 行为测试覆盖列序、格式注入、行号及缺失日期提示；Catalog 浏览器 E2 在 1280×900 与 390×844 视口通过，DOM 几何、横向滚动和截图见 [`verification/purchase-requisition-items-table-2026-11-22/`](./verification/purchase-requisition-items-table-2026-11-22/)。实际 host Admin 路由视觉验收仍为 `UNVERIFIED`；目录其他示例造成的整体溢出已单独记录。
- `PurchaseReturnDetailLedger` 保留退料单筛选/默认排序、物料与行自定义字段、价格权限遮罩、退料汇总、详情/来源动作和批量打印；列表/导出、权限、候选项、价格可见性、格式、保存视图及打印由宿主注入。
- `QuotationDetailLedger` 保留报价状态/客户/物料/日期筛选、报价行明细、自定义字段、报价汇总、绑定材料/详情导航和打印入口；查询/导出、绑定动作、权限、动态列、格式与保存视图由宿主注入。
- `MaterialIssueDetailLedger` 保留生产领料类型/状态/人员/部门/设备/工单/物料/仓库/批号/日期筛选、动态字段、数量汇总、生命周期动作与打印入口；请求、动作/弹窗、权限、候选项、视图和格式由宿主注入。
- `PurchaseReceiptDetailLedger` 保留收货记录及展开的退货流水、采购来源明细筛选、价格显示/遮罩、质检状态、动态字段与不同入库/退货打印参数；API、权限、质检文案/跳转、字段、筛选候选、生命周期动作和打印由宿主注入。
- **公开类型**：四个台账的行类型显式声明当前展示/操作读取的字段及物料、订单、仓位等嵌套结构；额外服务端字段保持为 `unknown` 扩展，不使用 `any`。日期快捷项使用 Ant Design `RangePickerProps['presets']`，视图使用 `SavedViewController`；报价行内绑定回调要求稳定 ID，批量绑定对象允许尚未持久化的可选 ID。
- 四项 Catalog 示例使用本地确定性 capabilities。源 SHA-256：采购退料 `3ec221312e274a91993a38a34a9908c601b5a453fc5ac55e6fd58fe1f412905b`；报价 `c16f961d6c1c689db117bdd40ce9360b23244957226bbc86efa4efff5ec772f9`；生产领料 `09a67d33779c3243da46f3fcd6714eaaa1ea986636def420a2b7d8c178094342`；采购入库流水 `933497679520b4f8e656944faefe277416c56902581517e5e97417681ad05df2`。宿主 service/permission/action wiring 和浏览器视觉验收为 `UNVERIFIED`。

### BOM 与集成说明组件

- `BomEffectiveBomSelector` 收到系列基础/型号差异 BOM、已解析 BOM 和 `resolutionKey`。系列基础场景保留 host `MaterialFilteredSelect` 的物料型号搜索与 `familyId` 请求键；查询和解析分别通过 `requestMaterialOptions`、`resolveBom` 注入。单一有效版本直接交给 `onResolved`；多个候选先显示方案/版本选择，再按所选 header ID 重新请求，只有后端仍返回 matched 才提交。重置源 BOM 或 `resolutionKey` 时清除选中物料、候选及错误。模块不做客户端 BOM 合并或默认方案选择。来源 `BomEffectiveBomSelector.tsx` SHA-256：`b85b9d2f0ecbc762a5912e322aff1f4383ae572f0ac857008bb2a54a572965a2`。
- `BomWorkspaceDetail` 按 `bomId/refreshKey` 请求并展示 BOM 主档；请求版本号隔离过期详情/展开响应。标准型号 BOM 直接以最大深度 20 展开；系列基础或型号差异 BOM 经 `BomEffectiveBomSelector` 解析后展开，保留失败提示/重试、4 位数量、单位、版本/循环/缺失/截断标记、树/图切换、授权导出和打开完整详情。详情/展开/导出、直接展开判定、导出许可、状态词条、单位标签、导航和图表 renderer 由宿主 capability/props 提供，模块不持有 host API、权限或路由。`BomWorkspaceDetailDemo` 覆盖有效版本选择、展开树/图、导出和刷新；真实服务/权限接线及浏览器视口为 `UNVERIFIED`。源文件 SHA-256：`3f63e2372b04b45ada43a0658dfa614baf054fe56103c6b8f3fc24ceffa9ea97`。
- `BomItemSourcingModal` 的列表候选只包含状态不是 inactive 的采购价目，已配置价目不重复列出；新增首个价目时设为主选，移除、主选切换和优先级编辑保留业务原逻辑。打开时并行读取 BOM 位来源及该物料前 100 条供应商价目，取消/上下文切换后忽略迟到结果。保存请求、警告/成功通知和关闭由 `BomItemSourcingModalCapabilities` / `onClose` 注入。弹窗宽 680px，列表保留 host `ResizableTable`。来源文件 SHA-256：`06cd53824e106e60553926ae0944cb70b363b9421449d6a4842b693fb3ab8de3`。
- `BomExpansionCreateModal` 默认展开深度 8；打开时重置物料行、数量错误、预览和建议日期。保留物料批量添加、重复料/非正数量/空行校验、预览来源明细、来源排序与前两条摘要、警告前五条和总数、需求汇总、建议采购/到货日期、备注，以及必须先预览并有结果才可创建请购单。物料请求、预览/创建、权限、单位字典、数量格式、字段帮助和消息由 capabilities / `BusinessUiProvider` 注入；复用 `OrderItemEditor`、`BatchMaterialAddButton`、`ResizableTable` 与 `DocumentModalForm`。`BomExpansionCreateModalDemo` 展示预览与请购回调；真实宿主接线及视口验收为 `UNVERIFIED`。来源 SHA-256：`33790018f0fab4c7b42ab3defda57dd351873ea61f6cf8ded0bc30356f335cf3`。
- `BomExplosionTree` 复制来源节点颜色、4 位数量格式、万/亿摘要、前 5 条展开告警、Tooltip 文案和 LR 方向、初始 3 层、节点展开/收起与 roam 参数；图高限制为 520–1800px。用户偏好减少动态效果时将图表动画时长设为 0。为避免将来源的 ECharts runtime 加入 Sunxu 包，宿主必须提供 `renderChart({ option, style, notMerge, lazyUpdate, showLoading, ariaLabel })`；组件仍生成完整图表配置，不在 Sunxu 调用 host API 或直接依赖 ECharts。`loading` 且无数据时显示 Spin，无数据时显示 Empty。来源文件 SHA-256：`3b787f4224bd677ebbc214d8c054d5de87becf492c4bc5d0c59e7842abcb564b`。
- `IntegrationGuideLink` 默认保留来源“接入说明”按钮、840px 弹窗、滚动正文和“关闭”按钮；宿主通过 `title`、`children` 注入主题内容，可覆写标签和宽度。来源 `IntegrationGuideLink.tsx` SHA-256：`8299c0a8bd4209dbac50692fea06635f4681f1deba1eb1353c0e353c4c62fd06`。
- `ServerInfoCard` 在挂载时请求一次主机指标并订阅实时推送，卸载时取消订阅；首次加载显示 Spinner，请求失败显示宿主格式化的错误，实时到达后标记“实时”并覆盖旧值。保留 CPU/内存/磁盘使用率、负载、OS/Node 运行信息、文件总量、各实体/MIME 分布与孤儿文件统计。REST/WebSocket 订阅（包括重连后重订阅）、文件统计、字节/数量/运行时间/平台/错误格式均由 `ServerInfoCardCapabilities` 或 props 提供。Catalog Demo 覆盖本地数据、实时推送和请求失败；真实服务器接线与视口为 `UNVERIFIED`。源文件 SHA-256：`abbf2799e34a40b1245f38278686aaa67b6a2a99378fcfce66ae9da373baf689`。
- `CompleteMaintenanceFields` 必须位于有效 ProForm/Form 上下文；模板步骤按来源顺序生成结果和备注字段，`required !== false` 的步骤要求填写结果，`photoRequired` 步骤要求上传至少 1 张现场照片且最多 5 张，照片不自动上传。整体备注始终保留；无步骤时显示可直接完成的提示。父级提交负责上传图片和构造维护完成 DTO；字段 help 三个 key 由 `getFieldHelpProps` 注入。源文件 SHA-256：`c5221d428efe4d4c5bc8b5e705deee24696dbccac0b9a5ef50ed20c0c8edcec4`。
- `BomComponentsDemo` 与 `IntegrationGuideLinkDemo` 已接入 Catalog；图表 renderer 示例用原生可展开树验证宿主插槽的数据形状。业务集成说明正文与主题属于宿主产品内容，库只提供可注入 children 的 `IntegrationGuideLink` 弹窗。
- `CompleteMaintenanceFieldsDemo` 已接入 Catalog，覆盖模板来源、必填/可选步骤与必拍照片。真实业务上传/提交接线、视口几何、键盘/读屏和组件渲染均为 `UNVERIFIED`。

#### 业务批号与成品追溯

- 从 `sunxu-web/business/inventory` 导入。完整页面由宿主提供页头、返回、路由和鉴权，可将 `TraceTimeline` 放入页面容器；`TraceTimelineDrawer` 由宿主通过 `open/onClose` 控制。二者共用查询及结果内容。进入页面、打开抽屉或更改初始参数时应用 `initialIdentifierType`、`initialIdentifier`；默认按批号双向查，提供编号时自动发起查询。
- 方向、查询类型和输入框支持键盘访问及可访问名称。页内查询行按可用宽度换行，长记录可自动折行，摘要从宽屏多列随断点收为单列。组件区分待输入、查询中、失败与有结果但无事件，失败后可重新点击查询。每个查询使用递增请求版本，输入变化、切换、关闭或组件卸载后忽略过期响应。
- 批号先按编号读取批次，再以深度 10、完整单据、测量上下文和环境数据请求谱系图。成品序列号展示自身流转，并在有关联批次时追加反向批次谱系；谱系加载失败或无批次时保留单件记录并显示警告。
- 页内 `TraceTimeline` 可用 `renderRelationships(graph)` 在摘要和警告之后、时间线之前展示已查询的节点和关系。宿主只读消费现有结果，可用关系的可选 `type` 区分业务含义；查询进行中、失败或序列号未关联批号时无插槽内容。
- 时间线按发生时间正序显示状态/类型、来源关系、最多三条节点关联、数量/单位、4M1E 上下文、缺失上下文、备注和图片预览；批号摘要展示批号、工单、质检和客户数量。请求 API、业务状态/事件字典、日期与单位格式由 `TraceTimelineCapabilities` 注入。
- Catalog 的 `TraceTimelineDrawerDemo` 用本地批次和序列号数据演示页内关系插槽与抽屉。真实业务请求/字典接线、照片服务、视口和读屏流程为 `UNVERIFIED`。

#### 业务质量检验工作流

- `QualityInspectionSubmitModal` 保留抽检/合格/不合格数量联动、模板检验项自动结论、总检查结论、过程检验方式和作业人、缺陷覆盖提示与新增缺陷、备注及复检来源说明。提交校验数量合法性、数量闭合、结论、数值测量和必拍照片；照片上传后将 URL 与检验值、自定义字段 payload 一并交给宿主提交。
- `QualityInspectionDefectModal` 收集缺陷编码、描述、数量、严重程度和备注；新增服务、字典字段、字段帮助、成功消息与父级刷新由宿主注入。
- `QualityInspectionItemResultFields` 保留数值多次测量、选择、文本、人工判定、自动判定标签、备注、自定义字段插槽和必拍照片校验。文本项设为 `record_only` 时只保存录入值并隐藏项目级判定；必检仍由宿主提交校验执行。模板未配置自动判定规则时使用人工选择；`isRequired` 沿用来源实现，只显示“必检”标签，不额外改变必填契约。
- Catalog 的 `QualityInspectionWorkflowDemo` 展示提交弹窗、数量/结论联动和缺陷流程；`QualityInspectionItemResultFieldsDemo` 展示各类字段。真实计算、上传、服务、读屏和表单布局验收为 `UNVERIFIED`。

### 订单专属质检要求

- 从 `sunxu-web/business/quality` 导入。`OrderQualityRequirementsSection` 接收受控的 `lines`、检验类型 `type`、关联方 `partyId` 和 `capabilities`。宿主提供稳定行 ID、行标签和 `canEditRequirements`，按 `onChange` 回传的 `lineId`、`materialId` 和 `requirements` 合并当前订单行；组件不持有单据或权限状态。
- 展开明细时，组件区分缺少物料或关联方、正在加载、已匹配、未匹配及加载失败。补充检验项始终必检，每项可选最多五张合格参考照片。数值检验清理参考照片；关闭或删除明细后，宿主可用行 ID 和物料 ID 丢弃过时回调。`ref.validate()` 等待已开始的照片上传，再校验已挂载的非空行表单，整单提交由宿主调用。
- 编辑和详情按同一行标识垂直折叠。折叠触发器由 AntD 提供键盘交互，规格字段由宿主按 `renderSpecTypeField` 的标签和规则渲染。行标签和照片预览支持换行，详情照片有检验项名称和序号作为替代文本。`OrderQualityRequirementsReadOnly` 只展示已有要求的行，不发起请求。
- 目录“采购订单质检要求”在 1440×900 和 390×844 验证了键盘展开、模板预览、参考照片、只读回显和校验。采购、销售订单真实路由的渲染证据为 `UNVERIFIED`。

#### 工艺路线 IPQC 模板规则

- `ProcessOperationInspectionRulesForm` 是受控表单字段：保留默认 IPQC 模板、按物料配置专属模板、暂存中的新增/取消、删除已有项、模板/物料快照回显和重复物料拦截。更新时兼容并原样保留历史 `routeApplicabilityId` 条件规则，但只展示直接默认/物料绑定。
- 模板候选限定为启用的 IPQC 模板，首屏最多 50 条并支持 300ms 搜索；当前绑定模板可单独读取详情补齐选项。物料候选由宿主提供，切换到相同物料时阻止重复并给出错误反馈。
- 字段帮助/配置入口、IPQC 模板和物料请求、通知及 disabled 权限结果通过 `ProcessOperationInspectionRulesCapabilities` / props 注入；组件不拼装业务提交 DTO，宿主保存时忽略只用于回显的 material 快照。源文件 SHA-256：`be512d7ca085a18b28a0c56a23d8780933ba995133d77ef43dc54acfc0ff841b`。Catalog Demo 已覆盖默认、物料专属与历史条件规则；服务接线及浏览器视口为 `UNVERIFIED`。

#### 成品检验规则面板

- `FqcRulesPanel` 保留健康问题 Alert、关键词/物料/系列/批次形成方式/入库拦截/启用筛选、服务端排序分页和完整历史规则列；物料与系列筛选互斥，规则不存在范围时仍展示来源文案。
- 新增/编辑保留必填字段、范围联动、物料预选、模板/系列远程候选、空选项时配置入口和配置页返回刷新。提交 payload 排除仅用于编辑的 scopeType；创建/编辑/删除按宿主授权布尔值呈现，删除确认、成功反馈及保存后刷新沿用来源行为。
- `FqcRulesPanelCapabilities` 注入列表/详情/增删改、health、候选/字典、权限结果、配置导航、日期/状态映射和反馈。Panel 支持 page 与 embedded 两种标题边界；Catalog Demo 覆盖筛选、健康提示、权限及表单。源文件 SHA-256：`586752a80483f33a53ba9b61213aad86910251931168e249557b5a556abc7fc8`。真实 API/权限接线、浏览器状态和视口几何为 `UNVERIFIED`。

#### 业务销售退货

- `SaleReturnReceiveModal` 在确认收货时填写实际收货日期，默认当天，可补录历史日期。按退货明细收集实收数量、处置、批号、存放位置与备注；批次跟踪物料保留批号校验，数量和状态由宿主接收服务确认。
- `SaleReturnReverseModal` 显示单据/库存影响摘要并要求填写冲正原因和业务日期；日期归一化、状态文案、冲正服务和反馈由宿主提供。
- `SaleReturnStockConversionDrawer` 保留转换类型、仓库远程搜索和转换提交；成本分摊方式沿用来源禁用状态，仓库服务、字典、转换 API 与成功消息由宿主注入。
- `SaleReturnEditDrawer` 使用视口全屏编辑，保留来源退货/手工退货的字段差异、价格可见权限、扣款项目与金额计算、原因/数量校验、明细自定义字段和字典配置插槽。明细处理与单据选择不一致时显示“按明细处理”，保留原选择；用户选择统一处理后，明细沿用新的单据选择。有扣款时所有明细须生成贷项。更新服务、价格权限、字段 schema、金额规则、字典与消息由宿主提供。
- Catalog 的 `SaleReturnComponentsDemo` 展示四种 UI 并使用本地确定性 adapters。业务数据、权限、服务和实际视口验收为 `UNVERIFIED`。

## 组件状态验收记录

#### 业务信息与表单模式

- **`InfoCard`**：字段按宿主权限逐项过滤，支持嵌套字段、日期/日期时间、金额脱敏、用户、状态和自定义渲染；复制字段保留可选中内容。卡片、字段排列及 children 由调用方配置。
- **`DetailHeader`**：保留可选返回、标题、状态、children 操作和 extra 插槽；没有任何可见内容时返回 `null`。默认渲染 `sxw-detail-header--sticky` 吸顶：滚动时标题与操作区停靠在页面滚动容器顶边，呈现卡片式工具条（白底、边框、圆角与轻投影），正文从其下滑过；偏移由宿主通过 `--sxw-sticky-top` 提供（默认 0，页面在内层容器滚动时容器顶边即停靠位）；`sticky={false}` 关闭吸顶。
- **`DetailPageContainer`**：接收 `title/onBack/status/actions/extra/breadcrumbs/approval/children/footer`，组合 `DetailScreenContainer`、面包屑、`DetailHeader`、审批展示槽、正文和固定操作区。审批槽接收宿主渲染好的节点；API、路由、权限和审批生命周期均由宿主控制。父应用已有 main landmark 或容器时通过 `as="section"` 与 `frame="none"` 避免重复语义根和页面留白；窄屏详情操作由 `DetailHeader` 换行处理。
- **`DetailTable`**：复用 host `ResizableProTable`，默认关闭搜索/分页/序号、关闭刷新和密度菜单、开启列设置；可选服务端分页适配器保留 `remoteFn({page,pageSize})` 契约。远程适配器不接收排序参数，因此默认关闭隐式排序；调用方显式配置的 sorter 保留。固定列默认横向滚动。
- **`TabsPanel`**：保留每项自定义渲染或 `DetailTable` 内容、基于当前本地数据长度生成标签、默认首项激活和外部刷新 `actionRef`。
- **`BatchSelectionSummary`**：展示批次中每张单据编号、可复制入口和可选摘要；它不替代 ProTable 的选择计数/清空工具栏。
- **`ContextualHelp` / `withSharedFieldHelp`**：标签可选，标题必填，内容和 aria-label 可配置；触发器始终有稳定读屏名称，默认由 hover/focus 显示提示，避免指针或触屏点击同时触发多种事件而关闭提示。触屏设备的点击聚焦触发 focus 提示，触控目标至少 44×44px；说明内容由宿主提供，错误和可执行状态仍应直接可见；不同业务不得复制同样的图标提示组合。
- **`FormDrawer`**：保留 create/update 转换、成功回调、BizError/HTTP toast 去重、校验失败提示和首错滚动聚焦；普通 `DrawerForm` 在打开或切换记录时 reset 并回填初值，host `DocumentModalForm` 使用记录身份保护未保存输入，确认切换后才接收新记录，不在确认前重置共享表单。
- **宿主边界**：`AvatarDropdown`、`AvatarName`、`HeaderDropdown` 依赖 Umi 用户模型、退出登录、业务支持联系方式和应用导航，留在业务应用壳；`DetailPageShell` 与 `ListPageShell` 的请求、路由 keepalive、审批/权限、批量操作、导入导出编排留在宿主，页面容器和可复用子组件使用 Sunxu Web/业务契约。
- **目录和证据**：`ApplicationShellComponentsDemo` 覆盖信息字段权限、详情头、明细表、页签、批次摘要、帮助提示及抽屉表单。字段帮助已在桌面与触屏窄屏验收；其余复合示例的完整键盘和视觉状态仍为 `UNVERIFIED`，记录见 `docs/verification/component-normalization-2026-11-26/`。

#### 业务顶栏与宿主壳层呈现

- **`HeaderActionButton`**：只承载一个图标操作，必须提供 `aria-label`；常态、hover、pressed 和 selected 都不显示边框、底色或阴影，键盘 `focus-visible` 保留焦点环。桌面命中区域至少 24×24 CSS px，触屏至少 44×44 CSS px；图标大小与命中尺寸分离。Tooltip、Popover、Badge、权限和动作由宿主组合；禁用态及 ref 继续透传给 AntD Button，间距由父级工具栏拥有。
- **`NotificationPanel`**：宿主以受控 `open/onOpenChange` 注入弹层状态，以 `items/unreadCount/loading` 提供当前通知快照，并注入单条已读、全部已读和查看全部动作。组件覆盖加载、空、已读/未读及按钮状态；时间文案和通知跳转由宿主生成。通知列表固定最多 5 条时关闭虚拟滚动，弹层宽度为 `min(360px, 视口宽度 - 16px)`；重复行由 `Listy` 项和原生按钮表达。
- **`ThemeOptionsPanel`**：`options/currentKey/onSelect` 控制主题标签、色样和选中按钮；组件只呈现 `aria-pressed`、主题 token hover/focus/selected 状态，不写入主题偏好或修改 ProLayout。面板宽度为 `min(260px, 视口宽度 - 16px)`。
- **`AppDownloadPanel`** 与 **`SupportQRCode`**：二维码始终由宿主通过 `qrCode` slot 提供；下载面板要求 `applicationName` 和 `appStoreSearchName`，可选 `appStoreInstruction` 与 `serverAddressInstruction`，接收加载、下载地址、版本和服务器地址；支持二维码接收账号及 vertical/horizontal 布局。未加载、加载中、无下载项及可复制文本由组件呈现，发布请求、应用商店名称、二维码内容和联系数据仍由宿主拥有。下载面板宽度上限 280px；支持卡片受父容器限制，横向模式可换行。
- **`AnnouncementBanner`**：接收公告快照、可见状态和 `onOpen`；保留优先级标签、多个公告轮播、数量、关闭当前公告和读屏名称。空列表/宿主隐藏时不渲染。
- **`MenuSearchInput`** 与 **`BusinessSideNavView`**：菜单搜索为受控输入，宿主传入过滤候选及路径选择回调；侧栏只呈现宿主给出的主次菜单、当前选中项、折叠状态和导航回调，权限过滤、路由判断与菜单快捷键留在宿主。
- **侧栏主题**：宿主可通过 `--sxw-sider-*` 变量配置侧栏。主项选中支持 `--sxw-sider-primary-active-bg`、`--sxw-sider-primary-active-text`、`--sxw-sider-primary-active-shadow`，图标支持 `--sxw-sider-active-icon-bg`、`--sxw-sider-active-icon-text`、`--sxw-sider-active-icon-shadow`，子项指示线支持 `--sxw-sider-active-indicator`。未配置时沿用原有选中样式。使用弹出菜单时须在弹层可继承的祖先上提供变量。
- **目录和证据**：`ApplicationShellComponentsDemo` 展示以上组件的公开 props 和宿主注入边界；SSR 契约测试覆盖 accessible name、通知加载/空/未读、主题选择语义、二维码 slot、公告隐藏/优先级、搜索候选和侧栏折叠。真实目录路由截图、键盘交互、窄屏几何和 DOM 溢出未取得，均为 `UNVERIFIED`。

#### host `OrderItemEditor`

可选 `resolveFieldLabel(fieldKey, fallback)` 更新表格布局内的物料编码、金额字段以及数量汇总标题。逐行数量、物料选择和扩展列仍通过既有标签与插槽参数设置。别名只传给原有列标题和对应的输入提示，不改变列键、选项值、校验、金额计算或保存数据。折扣率和税率继续使用百分数，标签未含百分号时在输入框显示百分号。未提供时继续使用组件内置名称。独立目录示例与宿主视觉验收状态为 `UNVERIFIED`。

- **布局与行行为**：保留 inline/card/table 三种布局，新增行、最小行数、复制/删除门控、临时件/档案物料切换、数量错误提示、物料选择后的联动回调、展开内容插槽、紧凑密度、列宽记忆与汇总行。表格新增、插入、复制和删除等操作基于最新行状态提交，保留操作前刚编辑的单元格值。
- **业务字段**：保留单价/币种、商业金额折扣与税率、含税/未税口径、物料字段摘要、单据行自定义字段与公式预览、批量复制/删除和批量字段覆盖。
- **`DocumentLineEditableTable`**：共享表格能力不足以覆盖业务列宽 key、展开行、Summary、compact 样式及来源行删除校验，因此在业务组件套件增加适配器；仍复用 Sunxu `ResizableTable` / `ResizableProTable`、`DocumentLineBatchSettingsButton` 和 `BatchFieldSettingsButton`。`minRows` 仅在删除后补齐空白行，单行删除仍可用，来源业务的 `canRemoveRows` 是删除限制的权威入口。
- **金额策略**：预览请求由宿主提供，使用与单据保存一致的 `default` 策略。单据类型或明细变化后旧预览失效。没有可用预览时金额显示为空；未指定预览单据类型时，宿主可显式提供 `calculateCommercialAmounts`，也可选择公开的 `calculateOrderItemAmounts`。
- **宿主能力**：物料/币种服务、字典与配置入口、客户/单据字段 schema、公式预览、金额策略试算与可选字段帮助通过 `BusinessUiProvider.orderItemEditorCapabilities` 注入。组件不直接访问 host API 或权限码。
- **目录和证据**：`OrderItemEditorDemo` 可切换三种布局，使用确定性物料/币种/金额 mock。当前 UV 暂停期间未执行真实浏览器视口、键盘表格滚动和业务 API 对接验收，状态为 `UNVERIFIED`。

当前新增 wrapper 的 props/状态契约已记录；真实目录渲染、响应式几何、键盘操作及深色主题的最终证据在 `docs/verification/`。未记录的状态都为 `UNVERIFIED`，不能根据 API 推断为已通过。

- 本次批号候选查询失败重试、范围切换、扫码长度校验及盘点行分页和保质期日期的界面渲染与交互为 `UNVERIFIED`。盘点范围调整保留有效快照的未变行实盘；显式重取快照由宿主通过 `refreshSnapshot` 执行，变更行与失效快照按服务端规则处理。

### 工单编辑字段策略

`WorkOrderFormFields` 和 `WorkOrderFormDrawer` 共用编辑字段策略。详情记录的 `editableFields` 控制界面与更新请求，空数组表示不可编辑。宿主可通过 `resolveEditableFields(record)` 进一步限制字段。记录未提供字段列表时，草稿开放全部编辑字段，已下达开放常规字段，其他状态关闭编辑字段。创建表单不应用记录编辑策略。

### 单据金额预览

`OrderItemEditor` 和 `SaleOrderLineEditableTable` 按明细输入复用宿主试算结果。单行试算失败时保留其他行结果，并提供重试入口。保存时仍由服务端按当前规则计算金额。宿主应按价格查看权限传入 `showPrice`，为 `false` 时组件不发起金额试算。
