# Sunxu → Sunxu Web 组件映射

`ProTableSun` 的 `selectionController.summary` 用于在已选数量旁展示宿主提供的汇总。

Sunxu Web 将现有 React Native 组件的稳定用户任务映射到 Web 端的权威库；不把 React Native 文件原样搬进 Web 包。`AntD/Pro direct` 代表复用上游公开 API，不另造一个导出名义相同的包装组件。本清单同时记录组件的迁移来源；来源宿主或历史目录不限定组件的接入范围。目标是按原子、复合、业务层级与业务领域维护唯一实现。

当前公开入口、示例导航和宿主 lint 场景标记见 [组件场景清单](../tooling/eslint-plugin-sunxu-web/component-catalog.json)。

## Sunxu 自有 Web 组件

这些组件表达 Sunxu 现有契约在 Web 端的可复用缺口：

`ProTableSun` 统一解析已应用筛选的选项名称，支持远程分页和按值解析，名称加载失败时可重试。

`ProTableSun` 的列设置、拖拽与视图恢复共享有效列宽，固定表头使用当前列宽计算横向滚动范围。

`ProTableSun` 的 Facet 层级筛选树在侧栏和抽屉共用紧凑布局，保留叶节点对齐空间。节点支持补充搜索文本和悬停说明。

`ProTableSun` 的筛选分组导航位于抽屉标题下方，宽度与抽屉一致，随字段滚动同步选中状态。

`ProTableSun` 的两个筛选字段仅依赖彼此并显式启用变更清除时支持双向互斥，宿主可通过 `getFilterPatch` 在编辑筛选草稿时同步关联字段。

`ProTableSun.toolbar.overflow` 的菜单入口只显示三点图标；操作名称保留在读屏名称、悬停提示和菜单项中。

`ProTableSun` 的内置日期类筛选控件使用 Ant Design 原生日期控件，并填满快捷筛选字段宽度与抽屉网格列。

页面级 `ProTableSun` 的结果工具栏位于首行时，不再叠加额外的顶部留白；前置主范围行或视图栏时保留行间距，嵌入式列表保持原布局。

`ProTableSun` 的 `height: 'fill'` 由共享工作台把确定高度传递到 Spin、Table 与真实表体滚动区；短数据和空数据也填满表头与分页之间的空间，列表页不需要逐页补高度。

| 组件 | Web 实现 |
|---|---|
| `WorkspaceTabBar` | 已打开页面的受控页签导航、关闭与操作菜单，路由与缓存由宿主管理 |
| `ScreenContainer` | Web 工作区主区和统一内边距 |
| `PageHeader` | 页面标题、说明、面包屑和操作插槽。仅有操作时，工具在紧凑行内靠末端排列，并保留已有语义标题 |
| `ListScreenContainer` | 页级工具由 `actions` 放入页头，`pageToolbar` 保留位于列表工具栏之前的路由级控件，`pageContentBefore` 放置提示和摘要等路由级内容，`toolbar` 组织列表专属筛选或工具。语义标题默认隐藏，容器提供响应式横向内距。宿主外框下，首行工具栏及其前方的纯操作页头使用标准顶部留白 |
| `ProTableSun` | 以 `ListSchema` 声明字段、查询（内置快捷条件直接使用 AntD 基础控件）、范围/状态、Facet、视图、AntD Table 列、树行默认展开、单列/多列排序、分页、外部跨页选择及可选的查询级全选与排除、宿主解析显式记录全选、工具栏、行操作、状态触发和无分页导出快照；已选记录时在结果工具栏下方独占一行显示紧凑批量选择样式，含选择数、声明动作、可用的失败重试和清除选择；Facet 树使用整行交互、紧凑层级缩进、对齐的数量和主题化选中态；表格默认显示行列分隔线，空结果占位行下方保留通栏底线，`table.bordered: false` 可关闭；路由级页面直接返回 `ProTableSun`，由其内部 `ListScreenContainer` 拥有页面内容面，标题、描述、面包屑和页级操作走 `pageHeader`，原容器工具栏走 `pageToolbar`，提示与统计走 `pageContentBefore`；嵌入布局关闭内部横向内距并继承父容器留白；request capabilities 原子驱动列、汇总、renderer 和动作门控；视图快照的列配置和排序也遵循字段的能力门控；`table.ariaLabel` 必填并命名实际可滚动区域，该区域可由键盘聚焦；嵌入式列表将纵向滚动交给页面，`height: 'fill'` 列表由表体滚动且输出 `.sxw-screen--fill` 供宿主容器适配；`schema.id/schemaVersion` 管理列表定义生命周期；低风险次要动作可用 `labelMode: 'icon-only'` 呈现无边框纯图标入口；`toolbar.export.labelMode` 默认为 `icon-only`，用 `HeaderActionButton` 展示下载图标，并将解析后的导出名称用于 Tooltip 与 `aria-label`；需要可见标签时显式设为 `visible`；筛选抽屉入口为无边框图标，角标避开 fill 工作面裁切边界；列宽由 `width` 指定默认值，省略宽度的列参与自适应；`minWidth/maxWidth` 同时约束拖拽与恢复的本地宽度；存在可见的声明式行操作时，显示固定在最右侧的 48px 三点菜单列；自定义操作列显式标记 `table.kind: 'actions'`；有筛选抽屉时已应用条件摘要位于抽屉内容顶部，不再单独占列表工具栏一行；可调整列宽的表格默认按 `schema.id` 将拖动宽度写入本地，显式保存列布局的活动视图优先于本地宽度；`columnWidthPersistenceKey` 可指定 key 或设为 false 关闭；校验宿主 handler 与 offset 总数，使用 AntD Form/Table 等基础控件实现固定列表工作区，不提供 `tableProps`、`renderTable` 或 Pro schema 兼容转换；SavedView `activeId` 驱动快照与查询/结果同步，异步应用可由新查询取消；查询加载使用 Table 自带 loading，不叠加独立过期提示 |
| `SchemaFormFields` | 在已有 AntD Form 或 ProForm 中复用 Schema 字段布局；依赖清空由容器调用公开辅助函数 |
| `SchemaForm` | 以 `FormSchema` 声明标准单记录表单的字段、分组、规则、条件和响应式栅格；基于 AntD Form/基础控件，不包装或转换 ProForm |
| `SavedViewBar` | 受控系统/个人视图切换和管理操作；选中视图仅改变文字颜色，不显示下划线；全部视图标签在选择区单行横向滚动；选择区与操作共用全宽底部分隔线，保存操作缩至 28px 并留有底边间距；支持 `trailingActions` 与排序/保存操作同行；宽屏同一行，窄容器下操作移至选择区下方 |
| `EditableDetailTable` | 受控重复明细编辑、行选择和批量字段设置 |
| `BatchFieldSettingsButton` | 选择批量覆盖字段并在确认后生成宿主 patch |
| `RemoteSelect` | 搜索候选时由宿主请求并由组件防抖的 Select |
| `LongText` | 表格长文本截断和全文查看；按字符上限或实际宽度溢出显示全文入口 |
| `ContextualHelp`（`sunxu-web`） | 统一图标触发器、说明内容、可访问名称和 hover/focus 行为；触屏点击聚焦后显示，目标至少 44×44px；文案由宿主提供 |
| `PermissionButton`（`sunxu-web/business`） | 业务宿主注入权限判断；统一确认、异步 loading、成功提示和错误恢复 |
| `DocumentModalForm`（`sunxu-web/business`） | 业务单据表单全屏容器、顶部吸附的长表单分组定位、未保存退出确认、`documentKey` 切换保护、最小化草稿保留与还原；程序化改值通过 `markDocumentModalFormDirty(form)` 接入草稿保护 |
| `mergeDocumentModalStyles`、`mergeDocumentModalPanelStyle`（`sunxu-web/business`） | 合并业务单据表单、公式工作台、视口/工作区浮层和 Ant Design 语义样式槽 |
| `DocumentCustomFieldPanel`（`sunxu-web/business`） | 保留单据自定义字段区的空态隐藏、错误展示和单据切换隔离；字段结构与编辑器由宿主渲染 |
| `DocumentLedgerViewSwitch`（`sunxu-web/business`） | 单据列表与只读明细间的默认受控切换；也可由业务列表和明细台账注入同一个领域切换组件；页面状态、路由和列表刷新由宿主管理 |
| `DocumentLineQuantityInput`（`sunxu-web/business`） | 可清空的数量编辑草稿；有效值由宿主控制，空值失焦时恢复最近有效值 |
| `StatusDisplay`（`sunxu-web`） | 唯一状态字典映射组件；支持 Tag、Badge、文本三种呈现 |
| `ReportQuickRangeButtons`（`sunxu-web/business`） | 报表快捷范围的受控 Segmented 选择；匹配规则、日期范围和数据刷新由宿主提供 |
| `ConfigEntryLink`、`ConfigEntryFieldLabel`（`sunxu-web/business`） | 在字段标签旁提供宿主授权的配置页新标签页链接；目标路由与权限结果由宿主提供 |
| `DetailPageContainer`、`DetailPageContent`、`DetailPageState`（`sunxu-web/business`） | 组合业务详情页容器/内容/加载错误空状态；错误和空状态支持宿主注入重试/返回；请求、路由、权限、重试决策与审批服务由宿主保留 |
| `HeaderActionButton`（`sunxu-web`） | 统一无边框纯图标按钮的尺寸、主题与交互态；无障碍名称必填，Tooltip、徽标、弹层和动作由宿主组合 |
| `AnnouncementBanner`（`sunxu-web/business`） | 呈现公告优先级、轮播摘要、数量和隐藏操作；公告数据、可见权限、轮询与详情路由由宿主保留 |
| `MenuSearchInput`（`sunxu-web/business`） | 呈现受控菜单搜索框和上下文候选；菜单过滤、快捷键、授权和导航由宿主保留 |
| `ListKeywordSearch`（`sunxu-web`） | 列表单关键词查询的唯一通用输入外观。清除、提交和可选紧凑态共用同一契约，关键词字段、草稿和请求由宿主保留 |
| `DocumentKeywordSearch`（`sunxu-web/business/documents`） | 单据领域的薄适配，复用 `ListKeywordSearch` 外观，只增加单据默认提示和草稿/提交语义；业务字段与请求由宿主提供 |
| `BusinessSideNavView`（`sunxu-web/business`） | 呈现业务主/次级导航、折叠态和当前选中项；菜单数据、权限过滤、路径判断和导航由宿主保留 |
| `NotificationPanel`（`sunxu-web/business`） | 呈现通知列表、未读/加载/空状态和操作入口；通知服务、已读状态、权限与导航由宿主保留 |
| `ThemeOptionsPanel`（`sunxu-web/business`） | 呈现主题选项、色样和当前选择；主题持久化与应用配置由宿主保留 |
| `AppDownloadPanel`（`sunxu-web/business/application`） | 呈现应用下载二维码、版本、应用商店指引和服务器地址；`applicationName`、`appStoreSearchName`、发布数据、地址与二维码由宿主传入 |
| `SupportQRCode`（`sunxu-web/business`） | 呈现宿主提供的支持账号与二维码；联系信息和二维码内容由宿主保留 |
| `ConfigurableProFormSelect`（`sunxu-web/business`） | 保留宿主 ProForm 远程候选、空候选探测与配置页回访刷新；候选请求/依赖/授权/路由由宿主提供 |
| `DictionaryProFormSelect`、`DictionaryFormItem`（`sunxu-web/business`） | 将宿主字典选项、加载/错误/重试反馈接入 ProForm 或原生 Form Select；字典服务由宿主提供 |
| `ExportButton`、`ExportDropdownButton`（`sunxu-web/business`） | 保留导出 loading、宿主表格布局准备、单项/多项结果回调；权限、请求、通知与文件下载由宿主提供 |
| `AmountText`、`AmountPolicySnapshotTag`（`sunxu-web/business`） | 按业务金额格式展示并通过宿主金额策略脱敏；金额快照可展开查看公式和计算结果 |
| `DateText`、`UserText`（`sunxu-web/business`） | 业务日期格式与用户姓名/账号回退展示 |
| `DefaultRouteHint`（`sunxu-web/business`） | 宿主注入工艺路线候选请求，提示未手选时的推荐路线 |
| `CustomerMaterialCell`（`sunxu-web/business`） | 同时保留销售单据客户物料别名与内部物料身份，并提供一致排序值 |
| `MaterialFilteredSelect`、`MaterialSelectField`、`MaterialMultiSelectField`（`sunxu-web/business`） | 保留业务物料远程搜索、级联筛选、聚焦扫码、过期回填保护、候选校验、单位与自定义字段摘要；API、字典、权限、配置入口和扫码设备由宿主注入 |
| `MasterDataQuickCreateSelect`（`sunxu-web/business`） | 保留客户/供应商 ProForm 关联选择、候选内快捷新建、创建后权威 ID 与默认值回填；快捷建档使用工作区全屏并按资料、联系方式、合作条件和备注分组；API、权限和配置链接由宿主注入 |
| `CustomerQuickCreateDrawer`、`CustomerFormFields`（`sunxu-web/business`） | 保留客户名称/联系人及渠道、等级/行业/收款字典、销售员回显、信用额度和创建后客户/销售员/收款条件回填；字段按基本资料、联系方式、合作条件和备注分组；创建服务、字段帮助和字典能力由 `BusinessUiProvider` 注入 |
| `SupplierQuickCreateDrawer`、`SupplierFormFields`（`sunxu-web/business`） | 保留供应商联系人、评级/供应品类/付款条件字典、采购员回显、交货周期和创建后回填；字段按基本资料、联系方式、合作条件和备注分组；创建服务、字段帮助和字典能力由 `BusinessUiProvider` 注入 |
| `AccountingBookField`、`FiscalPeriodField`、`VoucherWordField`、`AccountField`（`sunxu-web/business`） | 会计账簿/期间/凭证字/科目远程选择、账簿联动和默认值；服务端列表、权限与基础资料配置路由由宿主注入 |
| 业务会计选项（`sunxu-web/business`） | 会计记录状态、汇率、核算维度、财务字段用途、费用类别、分摊依据、触发事件、税类及现金/银行选项与标签映射 |
| `PurchaseReceiptCapacitySummary`（`sunxu-web/business`） | 保留采购订单量、已收量、待收量及业务单位格式；数量与单位字典由宿主提供 |
| `GeneratePurchaseReceiptBatchNoButton`（`sunxu-web/business`） | 保留采购系统批号生成按钮、禁用/loading 状态、明细回填与操作提示；批号服务由宿主注入 |
| `PurchaseReceiptSourcePicker`（`sunxu-web/business`） | 保留可收货订单选择、待收明细顺序/筛选、数量限制、跨页选择和超限提示；来源查询与策略由宿主注入 |
| `IncomingInspectionCell`（`sunxu-web/business`） | 展示来料检验状态与原因；状态字典、授权结果和检验单导航由宿主注入 |
| `IncomingInspectionPolicyCard`（`sunxu-web/business`） | 保留物料档案 IQC 政策说明和检验方案维护指引 |
| `PurchaseReturnOutboundModal`（`sunxu-web/business`） | 保留采购退货出库数量、日期、退款账户、批次/仓位及库存预览；查询、出库请求和副作用由宿主注入 |
| `PurchaseReturnEditDrawer`（`sunxu-web/business`） | 保留采购退货来源/独立表单差异、扣款与金额校验、自定义字段和库存预览；在工作区全屏按退货信息、明细和扣款分组；价格权限、服务、仓位候选、字典及消息由宿主注入 |
| `ReverseLandedCostModal`（`sunxu-web/business`） | 保留采购附加费用冲销说明、必填原因、业务日期与成功回调；冲销服务和日期转换由宿主注入 |
| `LandedCostFormDrawer`、`LandedCostDetailDrawer`、`LandedCostReceiptContextCard`（`sunxu-web/business`） | 保留采购附加费用创建/编辑、分摊与冲销明细、采购入库上下文及会计来源处理；创建/编辑在工作区全屏按费用税额、入库来源、分摊和备注分组；服务、权限、状态和金额格式由宿主注入 |
| `SaleReturnReceiveModal`、`SaleReturnReverseModal`、`SaleReturnStockConversionDrawer`、`SaleReturnEditDrawer`（`sunxu-web/business/sales`） | 保留销售退货实收日期、实收、冲正、库存转换与编辑表单；退货编辑在工作区全屏按退货信息、明细和扣款分组，短动作保留原窗口；校验、价格权限、字典、自定义字段和 API 由宿主注入 |
| `SaleOrderShipActionModal`、`ConvertToProductionDrawer`（`sunxu-web/business`） | 保留销售订单出库入口、转生产数量/物料/路线交互；所有服务与权限由宿主注入 |
| `SaleDeliveryItemsPanel`、`SaleDeliveryEditorModal`、`ProductSerialPicker`、`PackageUnitPickerModal`、`SaleOrderLineEditableTable`（`sunxu-web/business`） | 保留出库明细编辑和逐行实际出库仓展示、成品序列号及包装单元选择、订单行物料/价格/BOM/图纸编辑；接口、权限、字典、金额、自定义字段与选择器能力由宿主注入。订单行标准标签可由宿主覆盖 |
| `SaleDeliveryDocumentActionDrawer`（`sunxu-web/business/sales`） | 展示销售出库详情、合并来源订单及执行操作，数据和权限由宿主注入。明细面板展示来源订单行和成品序列号 |
| `PackageSpecManager`、`PackageUnitCreateDrawer`（`sunxu-web/business`） | 保留包装规格维护、可包装来源筛选、箱规建议、创建校验和权限门控；规格表单在工作区全屏按物料包装、数量范围和状态分组；数据请求、字典、配置入口和消息由宿主注入 |
| `SaleOrderFulfillmentScenarioField`、`SaleOrderSettlementModeField`（`sunxu-web/business/sales`） | 复用 ProForm 字段，允许宿主覆盖显示标签并保留履约、结算联动 |
| `CustomerOrderPortalQrModal`（`sunxu-web/business`） | 保留客户门户二维码、全局展示配置、字段选择和库存可见性设置；权限、请求、门户 URL、二维码 renderer 与消息由宿主注入 |
| `VoiceBroadcastSettingsPanel`（`sunxu-web/business`） | 保留大屏语音播报间隔、异常/生产事件类型设置、待播数量提示与清理已播记录；偏好存储和清理确认由宿主注入 |
| `SendQuotationModal`、`QuotationFormDrawer`、`QuotationBindMaterialsModal`（`sunxu-web/business`） | 保留报价编辑、邮件/分享发送、客户料号与物料绑定流程；新建时可选填报价单号，留空自动生成；价格、权限、字典、API 和上传由宿主注入 |
| `PurchaseReceiptActionModal`、`PurchaseOrderViewSwitch`、`SendPurchaseOrderModal`、`RequisitionFormModal`、`CreateInquiryDrawer`、`ConvertToOrderDrawer`、`SendActionModal`、`SendAttachmentRow`（`sunxu-web/business`） | 保留采购收货动作、采购单发送、请购编辑/询价/转订单和通用邮件附件交互；采购收货在工作区全屏按收货信息、收货明细和备注分组；新建请购/询价支持手填单号并默认自动生成；所有请求、权限、附件下载与副作用由宿主注入 |
| `BomExpansionCreateModal`（`sunxu-web/business`） | 保留 BOM 展开预览、来源/告警核对、物料行调整与生成请购单；申请号可选填，留空自动生成；预览/创建服务、物料候选、权限、单位字典和反馈由宿主注入 |
| `BomImportWorkbenchDrawer`（`sunxu-web/business`） | 保留 BOM 映射方案、mapped data 行诊断、物料候选确认/忽略与执行；导入服务、字典、字段帮助和反馈由宿主注入 |
| `BusinessInvoiceCoverageCard`（`sunxu-web/business`） | 保留采购/销售来源单据发票覆盖、金额权限显隐、待定价拦截、待红冲提示、草稿续填和发票生成；权限、请求及携带来源返回地址的导航由业务宿主注入 |
| `BusinessInvoiceCreateDrawer`、`BusinessInvoiceEditDrawer`、`BusinessInvoiceLineFormList`、`BusinessInvoiceMatchDrawer`、`InvoiceSourceCandidateTable`、`InvoiceSourceBatchModal`（`sunxu-web/business`） | 保留发票创建/编辑、来源匹配、明细表单、候选筛选、分组拆并/移动及批量预检；发票创建/编辑在工作区全屏按发票信息、来源、明细和备注分组；API、权限、字典、格式与通知由宿主注入 |
| `BusinessInvoiceLineTable`、`BusinessInvoiceRelationsLedger`、`ProductCostResultsTable`（`sunxu-web/business`） | 保留发票明细列、来源关系台账和产品成本结果列表；单位/金额格式、状态词条、分页请求和查看权限/导航由宿主注入 |
| `BusinessInvoiceDetailLedgerProTable`、`BusinessInvoiceOpeningImportDrawer`（`sunxu-web/business/accounting`） | 单一 ProTableSun schema 承接发票明细/汇总，支持单据查看、权限/状态驱动的行操作、批量确认/取消和选中行导出；codec 映射既有 purchase/sales 视图资源，期初发票 CSV 导入保留原业务 drawer；服务、权限、格式和副作用由宿主注入 |
| `InventoryOpeningBalancePanel`、`InventoryResultTable`、`InventoryStockSummaryTable`、`OpeningWipModal`、`ClosingWipModal`、`ExpenseCollectionModal`、`ProductCostCollectionsPanel`（`sunxu-web/business`） | 保留存货期初/结果/库存汇总、期初/期末在产品及费用归集工作流；费用归集在工作区全屏按来源、日期、账簿和分配信息分组；API、权限、分页、格式化、刷新和反馈由宿主注入 |
| `ExpenseBillLinesEditableTable`、`FundsTransactionDrawer`（`sunxu-web/business`） | 保留费用明细编辑/公式预览/合计和资金流水详情；入库来源、服务、字段格式、状态文案与反馈由宿主注入 |
| `ScanAwareInput`（`sunxu-web/business`） | 保留聚焦后键盘楔子扫码监听、原生 input 事件回填、异步扫码回调、失焦/禁用停用和业务源码的扫码判定参数 |
| `WarehouseRemoteSelect`（`sunxu-web/business/inventory`） | 保留仓库远程搜索、范围/类型族筛选、历史值回显、稳定排序以及选中后 ID/名称双值回传。仓库服务由宿主注入 |
| `BatchSuggestInput`（`sunxu-web/business`） | 保留批次搜索/回显、出入库及盘点可见性规则、仓位范围/有效期/库存摘要、250 ms 搜索防抖、扫码长度限制、错误重试、扫码精确匹配与竞态请求隔离；加载状态保持输入节点和焦点，批次服务和状态词条由宿主注入 |
| `ReasonActionModal`（`sunxu-web/business`） | 保留高风险业务动作原因必填、trim、最大字数、异步确认 loading、错误期间保持弹窗、关闭再打开清空原因；宿主提交具体操作 |
| `DetailDocumentActions`、`DetailLedgerDocumentActions`（`sunxu-web/business`） | 保留带语义图标的详情动作直显/更多分组、主按钮样式、服务端动作态与权限过滤、台账权威单据按需加载、动作 intent 路由和宿主直办回调；直显动作自带小型换行工具条容器 |
| `WorkOrderScanSelect`（`sunxu-web/business`） | 保留远程工单搜索、候选排序、过期搜索快照阻止选择、键盘楔子扫码解析、页面自定义校验、ID/工单号取值模式及异步解析回调；请求由宿主注入 |
| `DocumentViewLegacyRedirect`（`sunxu-web/business`） | 保留历史深链命中判断、明细视图偏好写入、search 条件保留和宿主 replace 跳转 |
| `PriceControlPrecheckButton`（`sunxu-web/business`） | 保留后端价格规则预检、warn/block/approval 三态展示、原始权限回退、操作前校验、一次性自动运行、例外审批申请和确认失败错误弹窗 |
| `MaterialPriceSection`（`sunxu-web/business`） | 保留参考进价/售价编辑、价格边界只读展示、移动加权平均成本、币别缺失提示和价格管理跳转；更新服务、权限结果与路由由宿主注入 |
| `ProductionBomSelect`（`sunxu-web/business`） | 保留 BOM 远程候选、物料/销售订单依赖、唯一候选自动选中、搜索竞态隔离、字段帮助和配置页回访刷新；BOM 服务、字段帮助与配置权限/路由由宿主注入 |
| `ProcessOperationInspectionRulesForm`（`sunxu-web/business`） | 保留工艺/标准工序默认 IPQC 模板和物料专属模板配置、历史条件规则兼容及重复物料校验；模板/物料查询、配置入口和反馈由宿主注入 |
| `FqcRulesPanel`（`sunxu-web/business`） | 保留成品检验规则筛选、服务端列表、健康告警和规则新增/编辑/删除；规则新增/编辑在工作区全屏按适用范围、检验设置和启用状态分组；规则服务、权限、字典和配置入口由宿主注入 |
| `MaterialSupplierPriceTierSummary`（`sunxu-web/business`） | 按物料等级、默认标记和优先级展示最多三项供应商阶梯价，金额脱敏和等级字典由宿主注入 |
| `MaterialSupplierPriceTiersModal`（`sunxu-web/business`） | 查询和维护物料-供应商阶梯价；阶梯价新增/编辑在工作区全屏按单价、币税、有效期、数量区间和供应商物料信息分组；服务请求、权限结果、币种/等级字典、单位换算和备注帮助由宿主注入 |
| `CustomFieldFormSection`（`sunxu-web/business`） | 按业务自定义字段 schema 生成动态表单、校验、编辑值回填和运行时元数据；字段 schema/value API 与错误格式由宿主注入 |
| `FormulaDesigner`（`sunxu-web/business`） | 保留字段/函数/运算符目录、表达式编辑、样例预览、类型诊断和依赖字段；schema、公式预览与错误格式由宿主注入 |
| `CustomFieldValuePanel`（`sunxu-web/business`） | 展示详情/公式字段、计算异常、空态和编辑抽屉；schema/value 查询、保存和错误文案由宿主注入 |
| `CustomFieldCell`、`materialCustomFieldColumns`、`useDocumentCustomFieldDetailVisibility`（`sunxu-web/business`） | 共享计算值/原始值展示、公式错误文案、物料自定义列可见性/排序/宽度；销售台账中的 `money` 自定义列服从金额显隐；详情展开 schema 请求由宿主注入 |
| `ApprovalPanel`（`sunxu-web/business`） | 保留审批状态、步骤时间线、提交/撤回/通过/驳回/重置流程；审批接口和实体级/全局权限决策由宿主注入 |
| `BomCostSnapshotEditor`（`sunxu-web/business`） | 保留 BOM 成本/库存快照、替代料与订单改配能力、供应商价选择和缺料提示；成本预览 API、单位标签由宿主注入 |
| `BomEffectiveBomSelector`（`sunxu-web/business`） | 保留系列基础/型号差异 BOM 的有效版本解析、冲突候选选择和当前展开结果；物料搜索、解析请求与文档更新回调由宿主注入 |
| `BomExplosionTree`（`sunxu-web/business`） | 保留 BOM 树图配置、数量口径、节点摘要、警告和展开/缩放参数；ECharts renderer 由宿主提供，避免把可选图表运行时打入通用包 |
| `BomItemSourcingModal`（`sunxu-web/business`） | 保留 BOM 行供应商价目候选、主选、优先级、移除与警告反馈；价目查询、来源读写和消息由宿主注入 |
| `BomVersionHistoryDrawer`（`sunxu-web/business`） | 保留 BOM 版本列表、状态、变更说明、时间、选中高亮和宿主动作；权限、动作及日期格式由宿主注入 |
| `BomWorkspaceDetail`（`sunxu-web/business`） | 保留 BOM 详情、有效版本解析、多级展开树/图、警告重试、导出和完整详情导航；BOM 服务、权限、图表 renderer 与路由由宿主注入 |
| `BomIssueOperationSelect`、`useBomIssueOperationOptions`（`sunxu-web/business`） | 保留按候选路线展开工序、同一路线单一投料点、历史未识别绑定和搜索；路线候选/详情服务及生效日期由宿主注入 |
| `IntegrationGuideLink`（`sunxu-web/business`） | 保留接入说明按钮和可滚动弹窗；标题、指南正文与主题内容由业务宿主传入 |
| `ServerInfoCard`（`sunxu-web/business`） | 展示 CPU、内存、磁盘、系统运行环境和文件存储统计，并标注实时数据；REST/WebSocket 与格式化由宿主注入 |
| `DashboardShortcutConfigModal`（`sunxu-web/business`） | 维护仪表盘固定/自定义快捷入口、显隐/排序、编辑和权限结果；保存、入口定义和反馈由宿主注入 |
| `CompleteMaintenanceFields`（`sunxu-web/business`） | 保留保养步骤结果/备注、必拍照片校验和整体完成备注；设备字段帮助文案由业务宿主注入 |
| `EquipmentFaultVerifyModal`（`sunxu-web/business`） | 保留故障验收通过/退回维修、必填说明、提交反馈及成功回调；验收服务、字段帮助与通知由宿主注入 |
| `QualityInspectionSubmitModal`、`QualityInspectionDefectModal`（`sunxu-web/business`） | 保留检验提交表单、数量/结论联动、缺陷覆盖校验与缺陷新增；检验提交在工作区全屏按检验人员、结果、检验项目和结论分组，缺陷新增保留原窗口；计算、字典、服务和反馈由宿主注入 |
| `QualityInspectionItemResultFields`（`sunxu-web/business`） | 保留数值多测量、选择/文本/人工判定、自定义字段、备注和必拍照片校验；文本项支持隐藏判定的 `record_only` 模式，模板规则和动态字段由宿主提供 |
| `AiAnalysisCard`（`sunxu-web/business`） | 展示拍照质检 AI 建议、依据、照片、模型/提示词版本、失败信息与服务端拒绝项；分析查询和时间格式由宿主注入 |
| `OqcSourceDeliveryCard`（`sunxu-web/business`） | 展示自动 OQC 关联的销售出库单/明细、出库数量/批次/位置和数据缺失/失败状态；销售出库查询、单位/状态字典与数值格式由宿主注入 |
| `QualityInspectionActionModals`（`sunxu-web/business`） | 保留提交报工/登记缺陷前读取质检单详情、加载/失败/重试状态与两类弹窗编排；详情、字段 schema 和检验/缺陷能力由宿主注入 |
| `QualityTemplateItemsEditor`（`sunxu-web/business`） | 保留模板检验项动态增删/复制、数值范围与测量次数校验、选择结果、自动判定提示、判定/仅记录方式、SPC/必检/必拍；宿主可锁定必检并隐藏 SPC，规格类型字典和每项全宽扩展字段由宿主渲染 |
| `OrderQualityRequirementsSection`、`OrderQualityRequirementsReadOnly`（`sunxu-web/business/quality`） | 归并基线 MES 销售订单和采购订单共用的专属质检要求编辑、通用模板预览、参考照片及详情只读区；物料适用性、匹配请求、字典、上传和通知由宿主注入 |
| `ScrapDeductionPolicySection`、`MaterialScrapDeductionPolicySection`（`sunxu-web/business`） | 保留公司级报废扣款策略和物料覆盖/继承编辑；权限、策略 API 与保存提示由宿主注入 |
| `SelectedWorkOrdersTable`、`ProductionBatchNoField`、`WorkOrderAllocatedSerialsButton`（`sunxu-web/business`） | 保留批量工单核对、报工批号输入/扫码和已分配序列号查询；物料显示、批号候选和序列号服务由宿主注入 |
| `WorkOrderReportModal`、`WorkOrderReportDirectModal`、`WorkOrderBatchReportModal`、`WorkOrderFormDrawer/Fields`、`WorkOrderListProgress/RiskTags`（`sunxu-web/business`） | 保留单工序、整单和批量报工、工单表单、动态字段与列表进度风险摘要；整单/工序/批量报工在工作区全屏按来源、人员工时、产量质量、报废追溯分组；新建工单号可留空自动生成或填写自定义编号，编辑不开放改号；详情的 editableFields 控制编辑范围，宿主可进一步限制；工单 API、公司内唯一校验、权限、序列/仓位/批号候选及副作用由宿主注入 |
| `WorkOrderBatchReportModal`、`WorkOrderMaterialShortageSection`（`sunxu-web/business/manufacturing`） | 保留多工序批量报工和工单缺料补料闭环；齐套摘要接收宿主结果、可选展示状态与按库存池去重的结构化预警；数据/API、权限、上传、打印、字段帮助和消息由宿主注入 |
| `WorkOrderTemporaryReportQrPrint`（`sunxu-web/business`） | 保留临时报工码资格、门户 URL、动态文案转义、六码分页和打印窗口；二维码 renderer 与窗口策略由宿主注入 |
| `OutsourcingProgressDrawer`（`sunxu-web/business/procurement`） | 管理外协供应商进度及临时报告二维码，由宿主提供权限和服务 |
| `ReportLogDetailDrawer`（`sunxu-web/business`） | 保留报工日志详情字段、权限门控、状态/日期/工价/报废率展示和来源跳转；日志数据及格式、导航由宿主注入 |
| `ReportDynamicFields`（`sunxu-web/business`） | 保留预检驱动的工序/成品数量、批号、排产、报废、零报工及异常工时字段；服务端预检结果与数值格式由宿主提供 |
| `ProductionReceiptSummaryCard`、`WorkOrderSplitModal`（`sunxu-web/business`） | 保留工单生产入库数量摘要、权限控制的列表入口和拆分数量边界/子工单回调；查询、导航、拆分服务、单位字典、字段帮助与提示由宿主注入 |
| `TraceTimeline`、`TraceTimelineDrawer`（`sunxu-web/business/inventory`） | 分别提供页内、抽屉承载，共享批号与成品序列号查询、追溯方向、记录时间线、照片预览和异常提示；查询、字典及格式化由宿主注入 |
| 业务单据视图切换预设（`sunxu-web/business`） | 保留采购申请/退料/入库、销售订单/出库/退货、报价和生产领料各自的 `aria-label`，共享受控的明细/单据切换 |
| `ScheduleGanttWidgets`、`ShiftBreakListField`（`sunxu-web/business`） | 保留排产当前时刻线、负荷热力格点击与班次休息时段增删；产能格式/颜色和时间字段策略由宿主提供 |
| `AllowedEquipmentPriorityField`（`sunxu-web/business`） | 维护允许设备、优先级和按班次覆盖工时；新配置只选启用班次，已有停用班次值保留并禁用 |
| `ProductionShiftCalendar`、`ShiftFormModal`、`ShiftTable`、`ExceptionFormModal`、`ExceptionTable`（`sunxu-web/business`） | 保留班次及日期例外的归属、校验、分页筛选、分域权限动作、例外状态确认启停、删除确认与变更历史；业务请求、主数据候选和字段级消息由宿主注入 |
| `RescheduleDrawer`、`ChangeHistoryModal`（`sunxu-web/business`） | 保留排程策略配置、影响预览/筛选、风险入口、历史与提交刷新；权限、字典、服务、错误和导航由宿主注入 |
| 生产排程甘特组件（`sunxu-web/business`） | 保留产能格、排程条拖拽/缩放/选择、右键菜单、详情检查器、日期筛选工具栏、提示和待排产拖放；待排产面板/容量条位置和右键选择行为可配置，时间/排产模型、颜色/文案、权限动作、数据和提交由宿主注入 |
| `AutoScheduleDrawer`、`ScheduleFromPlansDrawer`、`BottleneckPanel`、`ScenarioCompare`、`EntryFormDrawer`、`EntryList`、`ProductionScheduleGanttView`（`sunxu-web/business`） | 保留自动/计划排产、计划与外协摘要、瓶颈/方案分析、人工排程表单（可选平移保留工时）与台账（列设置与列宽使用共享 `ResizableProTable`）、甘特交互；计划下一步通过 `scheduleAction` 和 `onOpenPlanAction` 接入，关联工单可通过 `onOpenWorkOrder` 打开详情；策略/API/权限/字典/导航/提交由业务宿主注入 |
| `BatchReleaseModal`（`sunxu-web/business`） | 保留生产计划批量下达草稿的增删、数量/交期编辑、受保护行过滤、日期序列化和成功刷新；草稿查询/保存与提示由宿主注入 |
| `TemplateFieldSelector`、`TemplateLayoutPresetSelect`（`sunxu-web/business`） | 保留打印字段筛选、必选锁定、默认选择、搜索、拖拽排序与 12 种版式 SVG；打印字段、模板枚举、版式选项和字段帮助由宿主注入 |
| `GridPrintDesigner`（`sunxu-web/business/printing`） | 编辑网格打印模板，支持单个空白格或合并后的空白格分别设置四边，沿用模板 schema 和预览入口。授权字段、样例数据、纸张参数与预览动作由业务宿主注入 |
| `StockCountLineFormList`（`sunxu-web/business`） | 保留盘点行物料选择、货主联动、批次和日期维护、明细搜索分页、仓位搜索、配置入口与自定义字段；表单由组件观察，物料/仓位/货主能力由业务宿主提供 |
| `CreateStockCountModal`、`StockCountDetailDrawer`（`sunxu-web/business/inventory`） | 按原仓库范围下载和导入明细、合并手工行、明盲盘暂存与提交、转入审核后补充差异原因，服务、版本、动态字段与权限由宿主注入 |
| `PurchaseRequisitionItemsTable`（`sunxu-web/business`） | 保留采购申请展开行的物料优先列序、数量回退、建议采购上下文和缺失到货日期提示；单位、数量、日期格式由宿主注入 |
| `PurchaseReceiptDetailLedger`（`sunxu-web/business/procurement`） | 通过 `ProTableSun` 渲染采购入库流水，保留筛选、汇总、动态字段、视图、导出与行操作 |
| `StockTransferModal`、`StockTransferActionModals`（`sunxu-web/business`） | 保留仓库调拨单编辑、物料批量加入、确认/取消/撤销流程和明细校验；调拨编辑在工作区全屏按调拨仓库、日期库位与物料数量分组；仓库/物料/库存服务及权限由宿主注入 |
| `CustomerMaterialDispositionForm`、`CustomerMaterialDispositionReverseModal`（`sunxu-web/business/inventory`） | 保留来源余额、批次校验、自定义字段和冲正；处置表单在工作区全屏按来源、处置明细、物流与说明分组；服务与权限由宿主注入 |
| `ImportDrawer`（`sunxu-web/business`） | 保留模板下载、Excel 上传、Base64 导入、导入结果/错误展示和继续导入；导入/模板服务与刷新回调由调用方提供 |
| `BackupDirectoryPicker`（`sunxu-web/business`） | 保留服务器目录浏览、路径输入/上级跳转、失败重试、最近存在目录提示和当前目录选择；文件系统访问由宿主服务注入 |
| `ImportWorkbenchDrawer`（`sunxu-web/business/documents`） | 单目标或多目标的模板、更新列、工作表和列匹配、分行预览、差异、校对表、警告分类确认、执行中查询与回执恢复，服务由 `BusinessUiProvider` 注入，原单带入共用同一文件区 |
| `AllowedEquipmentPriorityField`（`sunxu-web/business`） | 保留允许设备范围、设备优先级排序、默认/班次单件工时配置和工序默认工时继承；设备/班次请求、设备类型字典与分页策略由 `BusinessUiProvider` 注入 |
| `DocumentBomOpenButton`、`DocumentBomDrawer`（`sunxu-web/business`） | 提供单据 BOM 权限降级、查看/编辑/导入、层级明细、文件/物料交互、校验与保存；API、字典、字段 schema、路线策略及选择器由宿主注入 |
| `InfoCard`、`DetailHeader`、`DetailTable`、`TabsPanel`、`BatchSelectionSummary`、`FormDrawer`（`sunxu-web/business`） | 保留信息字段权限与格式、详情标题/状态/操作槽（默认吸顶，偏移由 `--sxw-sticky-top` 提供）、明细表默认、页签内容、批量单据摘要，以及新增/编辑表单的消息和弹窗生命周期 |
| `OrderItemEditor`、`DocumentLineEditableTable`（`sunxu-web/business`） | 保留物料/临时件、数量/价格/税率/折扣、金额与自定义字段预览、三种布局、列宽与密度、展开行和批量明细操作；最小行数在单行删除后补空白行，来源删除策略由宿主注入。表格布局可覆盖物料编码、金额字段与数量汇总标题 |
| `DocumentLineCustomFieldFormItems`（`sunxu-web/business`） | 按单据行 schema 排序并渲染启用、可见的输入字段；字段值路径由宿主指定，表单/行布局由调用方提供 |
| `documentLineCustomFieldColumns`（`sunxu-web/business`） | 统一单据行 schema 显隐/排序/宽度、编辑与只读列、payload、预览投影及聚合；API 数据、权限、业务计算与持久化由宿主负责 |
| `PrintLayout`、`DotMatrixLayout`、`LabelLayout`（`sunxu-web/business`） | 保留 A4、针式连续纸、标签纸三种业务打印根布局；打印模板样式导出供打印宿主注入，标签纸方向由宿主当前设置提供 |
| 业务单据打印模板（`sunxu-web/business`） | 送货单针打/A4、质检报告、领料单、工序流转卡、采购订单针打/A4、采购入库单、销售订单和生产工单；二维码、单位/状态/质量/付款文案及金额脱敏由宿主注入 |
| `usePrint`、`useDotMatrixPrint`、`useLabelPrint`（`sunxu-web/business`） | 分别提供 A4、可配置连续纸和可配置标签纸打印 ref、纸型/抬头设置及隔离样式；使用 `react-to-print` |
| `PrintAction`、`PrintRecordsAction`（`sunxu-web/business`） | 打印设置以“打印”提交并自动创建记录、打开预览；保留打印确认、PDF 与历史补打工作流；请求、权限、打印状态、消息、文件名和 HTML 净化由宿主能力注入 |
| 业务打印选项适配器（`sunxu-web/business`） | 输出打印业务/模板/纸型选项与模板类型文案；打印业务、场景、已发布模板、纸型请求由宿主注入 |
| 业务标签模板（物料、批次、设备、包装单元、工装、工单） | 保留模板字段和条码值映射；QR 绘制、单位字典与工单内部二维码编码由宿主提供 |
| `AccountImportModal`、`OpeningBalanceImportModal`、`LedgerQueryContext`、`NarrativeSummaryTable`、`TrialBalanceButton`、`PurchaseAccrualDetailDrawer`、`PurchaseAccrualPreviewDrawer`（`sunxu-web/business`） | 保留会计导入、总账筛选/摘要/试算及采购暂估详情/冲销预览；摘要台账使用 `ProTableSun` 混合筛选和关键词搜索；权限、请求、文件、分页、字典、导航和通知由宿主注入 |
| `AccountingReconciliationModals`、`BookModal`、`AccountModal`、`ProductCostWipPanels`（`sunxu-web/business`） | 保留银行对账、账簿/科目表单及期初/期末在产品处理；账簿/科目编辑在工作区全屏按账簿信息、币种、期间与记账控制分组，并支持 `open` / `onOpenChange` 和 `trigger={null}`；API、字典、权限、刷新和 WIP 表单宿主能力由调用方注入 |
| `FundsTransactionModals`、`FinanceInvoiceCurrencyRepairModal`、`FinanceInvoiceCancelModal`、`CreditNoteRefundModal`（`sunxu-web/business`） | 保留资金流水导入/记账、币别修复、发票取消和贷项退款操作；资金流水手工新增和贷项退款在工作区全屏按账户金额、日期往来与支付信息分组，文件导入及短动作保留原窗口；权限、API、日期和导航由宿主注入 |
| `PaymentRequestActionModals`、`ExportTemplateModal`、`SendStatementModal`（`sunxu-web/business`） | 保留付款申请调整/执行、对账单导出模板配置与发送；付款申请编辑在工作区全屏按申请与付款计划、方式和说明分组，实际付款执行及其他短动作保留原窗口；付款账户/方式、权限、模板文件/上传/下载和通知由宿主注入 |
| `MaterialTablePicker`（`sunxu-web/business`） | 支持物料分类、搜索、服务端分页单/多选、跨页记录回显、数量录入、库存汇总和缩略图预览；物料/分类/库存请求、单位字典与分页设置由宿主注入 |
| `BatchMaterialAddButton`（`sunxu-web/business`） | 将批量选中的新物料追加为明细行，过滤已存在项、移除空占位行、保留数量和序列号追踪标志并限制最大行数；行结构与明细联动由宿主提供 |
| `EntityThumbnail`（`sunxu-web/business`） | 实体缩略图、主题控件高度默认尺寸、空图/损坏图回退、预览和表格行事件隔离 |
| `DrawingFilesInline`、`FileUrlsInline`、`DrawingFilesGallery`、`PdfPreviewDrawer`（`sunxu-web/business`） | 业务图纸/附件上传、订单头附件关联、分组预览/打印和 PDF 分页缩放；文件代理、原名解析和上传由宿主注入 |
| `MaterialDrawingsPanel`（`sunxu-web/business`） | 保留物料图纸/附件列表、图片/PDF/GLB 预览、受权限控制的上传/删除及上传策略校验；文件请求、授权 URL 和预览 renderer 由宿主注入，可接入套件 `GlbModelViewer` |
| `GlbModelViewer`（`sunxu-web/business`） | 提供 GLB/GLTF 加载、旋转缩放、网格/线框切换、恢复视角、加载失败及 WebGL 资源清理；宿主传入已授权可读 URL，three 为可选 peer 且挂载后动态加载 |
| `ResizableProTable`（`sunxu-web/business/shared/table`） | 特殊业务表格适配：默认显示行列分隔线，可用 `bordered={false}` 关闭；可调列宽、持久化列序/显隐/排序、全局行号、密度、空态、金额显隐刷新和导出布局；它的 `fitContainerHeight` 是该表格组件自己的 API，与标准 `ListSchema.height` 无关 |
| `ResizableTable`（`sunxu-web/business/shared/table`） | 原生 AntD Table 的业务明细表适配：默认显示行列分隔线，可用 `bordered={false}` 关闭；支持可调列宽、可选行号、密度、空态、金额显隐刷新和本地排序 |
| `TableDensityOption`、`TableEmpty`（`sunxu-web/business/shared/table`） | 专用表格密度控制和空态；行操作由根出口 `RowActions` 渲染 |
| `todayBusinessDate`（`sunxu-web/business`） | 以 `Asia/Shanghai` 返回当前业务业务日 `YYYY-MM-DD`，供日期默认值和业务日比较复用 |
| `RowActions` | 标准三点表格行操作菜单；按触发按钮可用视口空间限制高度并滚动；`ResizableProTable` 识别它为完整菜单，不再自动嵌套第二层菜单（来源：tel_admin 行操作契约适配） |
| `TableSummary` | 在表格结果区末尾固定展示列合计，或以普通表格行承载多单位摘要；`fullWidth` 由业务表格适配器按最终可见列解析，独立适配器可调用 `withResolvedTableSummary`；不承担请求、聚合或单位换算 |
| `PaginationSummary` | 在分页栏左侧显示宿主提供的简短筛选摘要；不承担请求或聚合 |
| `FormScreenContainer` | 表单内容滚动 + 固定底部操作 |
| `DetailScreenContainer` | 详情内容滚动 + 固定底部操作 |
| `StickyActionBar` | 页面级固定动作区 |
| `SectionCard` | 基于 ProCard 的可选标题容器 |
| `StatusTabs` | 基于 AntD Segmented 的受控互斥状态筛选 |
| `StatusTag` | 使用 Ant Design `solid` 变体和原生颜色令牌呈现只读状态标签 |
| `FilterBar` | 轻量筛选字段与同级操作组合 |
| `PageFilterBar` | 页面级共用筛选。单字段紧凑排列，多字段按容器使用 1–4 列栅格和收起/展开。操作区位于行内末端，栅格中占末列，窄容器换行后仍保持末端对齐。`renderSubmitActions` 配置提交模式的操作区并复用库的提交与重置流程。候选、值和业务查询由宿主提供。单表筛选使用 `ProTableSun` 的 `ListSchema.query` |
| `ListFilterBar` | ProTableSun 内部唯一的紧凑筛选工具栏；字段按容器宽度栅格排布，最多两行，溢出条件进入统一抽屉 |
| `MetricCard` | ProCard + Statistic |
| `DetailCard` | ProCard + Descriptions |
| `SettingsRow` | 链接、单动作或静态信息行 |
| `ProfileIdentity` | Avatar + 姓名 + 宿主摘要插槽 |
| `ChartPanel` | ProCard + loading / empty / error 状态 |
| `ErrorBoundary` | React 边界 + AntD Result |
| `PermissionGuard` | 仅消费宿主授权结果 |
| `SunxuWebProvider` | AntD ConfigProvider / App + Sunxu 色彩主题、locale、统一控件尺寸、Tree 节点间距和页面外框归属 |
| `ConfigProvider`, `notification`, `Pagination`, `SettingDrawer`, `TreeSelect`, `EyeInvisibleOutlined` | 按需直通 Ant Design / Pro Components / Icons 根导出；不增加宿主配置状态或反馈行为 |
| `MessageInstance`, `NotificationInstance`, `InputRef`, `TablePaginationConfig` | 按需直通 Ant Design 类型导出，供宿主从 `sunxu-web` 根入口引用 |

`ProTableSun` 是标准列表的 schema 驱动复合根：字段 schema 分别描述列与筛选；`query` 控制关键词和筛选面，关键词显示在结果工具栏；页面级标题由宿主页面容器承载。`schema.id/schemaVersion` 标识列表定义并控制内部状态生命周期；request response capabilities 与数据、summary 一起原子提交，可由列/汇总 predicate、renderer 和 action availability 读取。`ActionKey` 泛型贯穿 schema、权限可见性和动作回调。`scopes` 描述分类/状态/层级目录，`table`、`pagination`、`selection`、`rowActions`、`toolbar`、`views` 和 `states` 配置结果区能力。列组按有效顺序定位和排序；`table.sortMode` 默认多列，必要时可声明单列模式以满足只接受一个排序字段的接口，视图和回调也会规范化为一个排序项。列偏好支持宽度与固定位置，摘要区分当前页与服务端筛选结果。查询服务、动态候选、权限结果、保存/偏好持久化和业务副作用由宿主控制器或回调接入；空结果可通过 request 结果的 `emptyKind: 'not-configured'` 区分未配置数据。标准工作台使用 AntD Form/Table；宿主受控的结果呈现控件可通过唯一 `toolbarLeadingContent` 接缝注入结果工具栏，位于 schema 主操作之前、次要动作之前。可运行组合示例见目录的“CRUD 列表工作台”页。列分组的组位置由第一个可见成员决定，组内成员按有效顺序展示；未锁定列可设 `fixed: false` 清除 schema 默认固定，密度入口仅位于结果工具栏。当前页 `count` 统计 `valueKey` 非空值，sum/min/max 仅处理有限数值；筛选结果摘要只采用 request 返回值。

`ProTableSun` 统一使用紧凑筛选工具栏：关键词固定在结果工具栏，快捷字段直接显示原生 Ant Design 控件，并按容器宽度使用响应式栅格，优先单行、最多两行；超出容量的字段和高级字段进入同一个筛选抽屉。快捷筛选值变化后自动提交；高级筛选抽屉保留草稿，由“应用”提交、“取消”放弃。关键词搜索、状态 Tab 和快捷控件跟随表格密度映射为 Ant Design `small/middle/large`；触屏端快捷控件和状态选项保留 44px 最小命中尺寸。筛选字段、草稿、验证、请求及保存视图统一由当前 `ListSchema` 管理；重置为带可访问名称和 Tooltip 的图标按钮。当前空结果展示已应用查询范围，宿主可通过 `ListRequestResult.emptyScope` 提供实际生效的隐含条件和规范化值。旧 schema 的 `query.filterPresentation` 保留用于过渡，但已废弃且不再切换样式。页面级条件使用独立的 `PageFilterSchema`，不进入列表查询。

`ProTableSun` 的筛选抽屉按 `query.groups` 与 `filter.groupKey` 组织字段。多组时可按组名定位，导航随宽度换行，搜索或条件联动后只显示有可见字段的组。抽屉“重置”修改草稿，工具栏“重置”立即生效。目录“仅快捷筛选”展示无关键词框时的自动查询。

`query.drawerWidth` 控制高级筛选抽屉的最大 CSS 宽度，默认 720px，超出当前视口时收缩。字段默认排三列，在小于 768px 的视口排一列，页面可通过 `query.columns` 覆写列数。数字输入控件默认填满所在网格列。日期范围筛选沿用 Ant Design RangePicker，双月日历与预设超过空间时在浮层内滚动。

`mode` 仅决定字段候选范围：`inline` 将所有字段作为快捷候选，`hybrid` 按字段 `surface` 筛选候选，`advanced` 将所有字段留在抽屉；`frequency` 决定快捷候选优先顺序。快捷区按容器宽度计算列数，最多两行，更多字段自动进入同一个抽屉。独立主范围行、目录入口和视图栏位于结果工具栏之前。结果工具栏按关键词、状态 Tab、快捷条件的顺序排列。状态 Tab 由 `scopes.statusFilters` 声明并直接切换，空间不足时在工具栏内换行。

`scopes.primaryTabs.placement` 默认使用 `'scope-row'` 显示独立主范围行，设为 `'toolbar'` 时在结果工具栏右侧操作组的开头显示，早于 `toolbarLeadingContent` 和列表动作。两种位置复用同一套范围状态与控件。主范围切换可通过 `scopes.primaryTabs.clearFilterKeys` 原子清除指定查询筛选，并与分页重置合并为一次查询提交；重复点击当前主范围不提交，筛选表单值在请求成功后清空。`onQueryChange` 只通知宿主查询快照，不应重复请求。

快捷清除按钮与已应用筛选标签公用单项清除流程，清除上游条件时递归清除其依赖值，再提交一次查询。

`filter.formatValueLabel` 统一生成已应用筛选值的显示文案。抽屉中的已应用条件摘要、移除按钮的可访问名称和组件推导的空结果范围共用此配置。查询使用字段原始值。

关键词配置在 `ListSchema.query.keyword`，筛选字段配置在 `query.fields` 与字段的 `filter` schema；字段量较大时可启用分组和检索。`ListKeywordSearch` 仍用于不属于标准工作台的其他搜索组合。可运行组合示例见目录的“CRUD 列表工作台”页。

标准工具栏动作在 `ListSchema.toolbar` 声明，由宿主通过 `onToolbarAction` 执行；行操作由 `ListSchema.rowActions` 声明并通过 `onRowAction` 执行。操作可见性和禁用状态由宿主提供，业务标签、权限、确认与副作用留在宿主。

声明式 `rowActions` 根据当前表格结果和 `actionAvailability` 决定列显隐。没有可见动作时省略整列，禁用但可见的动作仍可经对应行菜单查看。自定义操作列声明 `table.kind: 'actions'`，按需使用 `table.visibleWhen` 消费宿主能力。操作列显示时由 `ProTableSun` 统一固定在最右侧 48px。完整条件见 [ProTableSun 组件契约](./component-contracts.md#protablesun)。

`ProTableSun` 的列设置默认支持手柄拖拽、键盘排序和点击手柄移动菜单。锁定列保持位置，`table.columnState.orderable: false` 可关闭排序。目录复杂列表已验证桌面与触屏模拟下的排序和取消。

`ProTableSun` 的横向滚动使用浏览器原生滚动条。支持 WebKit 滚动条样式时，横向轨道高 18px，滑块最小宽度为 36px。其他浏览器沿用系统滚动条。实际拖动表现为 `UNVERIFIED`。

### 依赖服务端结果的显示和操作

- `OqcSourceDeliveryCard`、`BusinessInvoiceCoverageCard`、`SaleDeliveryDocumentActionDrawer` 和 `SaleDeliveryItemsPanel` 在当前单据结果返回前呈现加载状态，分别处理确认无数据和请求失败。
- `DashboardShortcutConfigModal` 只在当次偏好读取成功后开放修改，`CustomerOrderPortalQrModal` 在各自结果到达后开放库存可见性和门户配置。
- 采购入库和采购/销售发票明细使用 `ProTableSun` 首次表头门禁，让金额权限和结果结构一起出现。发票新增直接读取宿主创建许可，导出等待列表能力。

## 直接映射到 Ant Design / Pro Components

| Sunxu 组件/任务 | Web 权威实现 |
|---|---|
| `AppText` | `Typography.Text` / `Typography.Title` |
| `ActionButton`, `IconActionButton`, `FilterActionButton` | `Button`；纯图标按钮使用 `aria-label` |
| `ActionMenu`, `PageHeader.headerActions` | `Dropdown` + `Menu` 或页面级按钮 |
| `ActionToast`, `AppToast`, `ToastHost`, `MessageAlert` | `App.useApp()` 的 message / notification |
| `Avatar`, `Badge`, `Divider`, `ProgressBar`, `Skeleton` | Ant Design 同名组件 |
| `BottomSheet`, `ChoiceSheet`, `FullScreenModal`, `EntityPickerModal` | `Drawer` / `Modal` / `Select`，按任务语义选择 |
| `ChipSelectField`, `PickerField`, `EntityPickerField` | `Select` / `Radio.Group` + `Form.Item` |
| `CheckboxField` | `Checkbox` + `Form.Item` |
| `DatePickerField`, `DateRangeQuickSelect` | `DatePicker` / `RangePicker` + `Form.Item` |
| `DateNavigator` | `DatePicker` 与 `Button` 组合，由宿主控制日期和周期 |
| `DrillDownTreePicker`, `TreePickerField` | `Cascader` / `TreeSelect` |
| `EmptyState`, `LoadingView`, `ErrorView` | `Empty`, `Spin` / `Skeleton`, `Alert` / `Result` |
| 列表内容行 | Ant Design `Listy`；使用 `items`、`itemRender` 和必填 `rowKey` |
| `FormField`, `FormLabel`, `FormPage` | `Form.Item` / `ProForm` + `FormScreenContainer` |
| `ListCard`, `ListSortSheet`, `MultiSelectBar` | `ProTable` / `ProCard`、table sorter、工具栏与 `rowSelection` |
| `SearchBar`, `FilterQuickControl`, `FilterBar` | 单表关键词与筛选使用 `ProTableSun` 的查询配置，独立关键词使用 `ListKeywordSearch`，互斥状态筛选使用 `StatusTabs`，页面共用筛选使用 `PageFilterBar` 或 `FilterBar` |
| `MetricCard`, `ChartPanel`, `DetailCard` | 本库语义容器；数据可视化引擎由宿主提供 |
| `PhotoPicker`, `ScanCameraModal`, `ImagePreviewModal` | `Upload` / 原生文件输入、宿主相机能力、`Image.PreviewGroup` |
| `QuickNumInput` | `InputNumber` |
| `ScanInput` | `Input`；扫码键盘/浏览器设备事件由宿主管理 |
| `SelectableChip`, `EntityFilterChip` | `Checkbox.Button` / `Tag.CheckableTag`、`Select` |
| `AudioPlayer` | 浏览器 `<audio controls>`，播放源由宿主提供 |
| 地图/图表控件 | 供应商视图插槽；地图 SDK 和图表引擎不进入基础 peer 列表 |
| AntD/Pro 原生控件、图标及关联类型 | 由 `src/upstream.ts` 从 `sunxu-web` 根出口直通上游公开 API；消费端统一经根出口导入 |

直接映射项的业务请求、日期值、表单提交、文件权限与错误恢复由宿主管理。基础库通过上游公开组件提供交互状态，不再维护同义包装层。

## 暂不作为通用 Web 控件迁入

| 来源 | 处理 |
|---|---|
| `DialPad` | 属于电话输入交互；仅在明确有跨宿主 Web 需求时作为独立可选模块评估 |
| `PersistentBottomSheet` | Web 侧吸附式常驻面板与 Drawer 生命周期不同；不做同名兼容组件 |
| `SwipeableRow` | 不要求桌面用户依赖触控滑动；使用 ProTable 行操作/Dropdown，并保留键盘入口 |
| `MapScreenContainer` | SDK/地图视图由宿主提供，Web 包不绑定地图供应商或全屏导航 |
| `ScalePressable` | Web 使用语义 button/link 与 AntD hover/focus 状态，不复制 RN 按压动画组件 |
| `ModalRequestCloseContext` | 由 Modal/Drawer 的受控 open、onCancel/onClose 契约承载 |
| 分页实体选择器与通用格式工具 | 业务数据请求、字段字典及格式口径不默认放进 UI 核心包 |

## 映射状态

- **ADAPTED**：上方 Sunxu Web 自有组件已实现，并有组件契约。
- **UPSTREAM**：由 Ant Design / Pro Components 原生 API 承担，不重复导出。
- **HOST**：由宿主的 API、权限、路由、文件/地图/图表供应商承担。
- **DEFERRED**：保留来源职责记录，等待明确的跨宿主 Web 需求。

## 来源业务 Web 旧版组件覆盖记录

本节记录早期只建设通用组件层时的边界和处理决定。来源是来源业务 Web 管理端固定提交 `133e8673e92c24119024f9b4fbcfe2ce5247bf79`，不是 App；当时 `src/components/**` 共盘点 193 个跟踪文件，其中 4 个 Web 交互适配为 `EditableDetailTable`、`BatchFieldSettingsButton`、`RemoteSelect`、`LongText`。

其中明细表复合组件采用受控行数据与列渲染回调；选择状态、复制/删除、最少行数、逐字段批量应用由共享层管理。字段 schema、服务请求、权限及提交副作用由宿主决定。这是当时“通用包只放跨项目组件”的实现快照。

其余来源代码当时映射到目标已有契约或 Ant Design / Pro Components，或标记为宿主/业务领域/待评估；逐文件路径、SHA-256、旧处理决定见 [来源业务 Web 组件迁移账本](./migrations/mes-web-components.json)。该处理决定不再作为当前迁移目标。

`ProTableSun` 根据 `ListSchema.query` 生成筛选抽屉，通过 `SavedViewController` 接入 `SavedViewBar`。配置进快照的列与密度由当前视图维护草稿，业务宿主负责筛选字段、视图数据、权限和持久化，并可将列宽配置为当前浏览器的列表偏好。

### 业务当前运行时代码组件使用快照（2026-11-19）

上面的逐文件迁移账本锁定于旧提交；为避免把旧清点误认为当前覆盖，当前 `mes-admin` 运行时代码另有 [JSX 组件使用快照](./migrations/mes-admin-component-usage-2026-11-19.json)。快照扫描了 1,066 个非生成、非测试 TS/TSX 源文件，记录 627 个导入组件条目、348 个来源模块、13,465 处 JSX 使用和 559 个调用文件；涵盖 Ant Design、Pro Components、Sunxu Web、业务公共目录、页面局部组件及其他组件包。

当前 `src/components/**` 的逐文件快照另见 [业务公共组件源文件清单](./migrations/mes-admin-src-components-2026-11-19.json)：共 195 个跟踪文件（146 个运行时源文件、46 个测试文件、3 个样式文件）；其中 102 个运行时文件在扫描范围内被 JSX 直接使用，共 2,137 处。文件清单记录每个文件的 SHA-256，并与使用快照的消费者统计关联。与旧账本来源比较，162 个文件内容未变、31 个文件内容已变、2 个文件新增、0 个文件删除；未变文件沿用旧处理决定，改动和新增文件均标记为需重新核对。

上述快照和逐文件清单记录 2026-11-19/20 来源映射时的历史基线，不代表之后的消费者替换状态。组件职责仍按 Sunxu 通用层、Sunxu 业务套件、根层 AntD/Pro/图标直通出口或宿主页面控制器分类；业务套件通过 props/回调接收请求与权限结果，页面、路由和服务实现继续留在宿主。后续替换状态见下方最新账本说明。

### 业务组件覆盖账本（2026-11-20 基线；状态更新于 2026-11-24）

[业务组件全量覆盖账本](./migrations/mes-admin-component-coverage-2026-11-20.json) 固定记录 `mes-admin@8f3eb022977ee3fe4bff856f1bcf1b2fd5f625e8` 的历史基线，不能作为当前消费者替换进度。该基线的 627 个运行时组件引用中，245 项映射至 Sunxu 通用/上游出口，328 项标记为已实现，53 项仍在宿主页面/集成/平台层，另有 1 项工作区实现。`src/components` 的 197 个来源文件中，112 项进入 Sunxu 业务层、3 项进入 Sunxu 通用层、36 项保留在宿主集成、46 项是未发布的测试文件。237 个页面局部组件引用中，228 项已迁入 Sunxu、9 项由宿主承接；204 个页面组件源文件中，195 个已完整迁入，9 个确认为业务页面/内容控制器，0 个组件源文件待迁移。非 JSX 的页面局部 UI helper 单独列在覆盖账本的 `supplemental_page_local_ui_helpers`，不计入 JSX 组件引用数量。

后续 Admin 迁移曾锁定 `sunxu-web@902a01675e92362ad32de0e22ec7833509d81ba3`；该阶段的组件消费者替换、路由与组件契约门禁记录见 [Admin 迁移进度](../../mes-main/mes-admin/docs/sunxu-web-migration/progress.md)。页面路由、服务、权限结果和控制器仍由业务宿主持有；业务组件目录组件通过 props、回调或宿主能力接收这些结果。

2026-11-24 跨域静态业务动作审计没有发现新的 Sunxu 可复用组件缺口；发现并补齐了 Admin 质检详情页遗漏的“作废并修正”动作，复用 `ReasonActionModal` 与既有后端接口。组件目录和静态契约检查不能证明所有受保护路由已完成真实 API/权限/状态组合验收；全路由运行与视觉证据仍为 `UNVERIFIED` 或 `BLOCKED`，见 Admin 迁移进度和验证记录。

### 基线 MES Admin 组件盘点（2026-12-03）

[当前基线盘点](./mes-admin-component-audit-2026-12-03.md)固定 `mes-admin@e89dc51b` 与其锁定的 Sunxu Web `478c28c`，收录当前路由、共享和页面组件定义、静态调用点，并按真实缺口给出首批实施范围。[源码调用台账](./migrations/mes-admin-component-inventory-2026-12-03.json)保留文件和行号，统计与运行验收分开。

## 东健 CRM 列表场景

CRM 产品列表的一级产品分类、启用状态、关键词、列表操作和 AntD Table 结果区由 `ProTableSun` 的 schema 配置；低频状态切换可以作为普通筛选字段。CRM 产品字段、字典、增删改表单、请求和权限仍由 CRM 宿主负责。综合示例位于目录的“CRUD 列表工作台”页，展示轻量、分类/状态、复杂视图和大量筛选字段模式。
# 查询级批量选择

`ProTableSun` 通过 `BulkSelection` 表示显式选择和筛选全选。使用 `toListBulkRequestSelection` 将已应用的领域筛选转换为服务请求；组件不加载全量记录。见 [组件契约](./component-contracts.md#protablesun)。
