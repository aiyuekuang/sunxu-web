# 报价明细台账视图切换验收

**状态：`UNVERIFIED`（MES Admin 报价单真实路由）**

## 组件目录检查

- 路由：Sunxu Web Catalog → `业务复合组件` → `DocumentDetailLedgerTableDemo`
- 视口：1280 × 720
- 明细模式：目标卡片为 `x=273, y=203, width=958, height=500`；卡片 `clientWidth=956, scrollWidth=956`。切换器为 `x=710, y=421, width=128, height=32`；表格为 `x=306, y=471, width=892, height=171, scrollWidth=892`。
- 单据模式：目标卡片为 `x=273, y=126, width=958, height=258`；卡片 `clientWidth=956, scrollWidth=956`。切换器为 `x=290, y=267, width=128, height=32`。
- 两种模式都使用同一个 `DemoDocumentViewSwitch`，无障碍名称均为“采购收货单据与明细视图切换”；单据模式选中“单据”，明细模式选中“明细”。页面宽度 `clientWidth=scrollWidth=1280`，无横向溢出。
- 两种模式的浏览器截图已在本次 Codex 任务的 CUA 检查记录中展示；本地路由截图因目标宿主无法渲染，未生成图片文件。

Catalog 的单据模式使用占位说明代替宿主单据列表，只验证共用切换组件及两种选中状态，不代表报价单业务数据或 MES Admin 页面验收。

## MES Admin 报价单路由

- 路由：`http://localhost:8001/sales/quotations`
- 状态：`UNVERIFIED`。页面正文为空，截图为白屏；DOM 没有可见文本，`scrollWidth=1470`。浏览器控制台报 `ScriptExternalLoadError`，加载 `http://localhost:8001/mf-va_remoteEntry.js` 失败。开发服务日志还显示本地 API `127.0.0.1:6033` 未启动并拒绝连接。
- 因页面未成功渲染，无法核对真实报价列表、明细模式、布局几何或页面溢出；Catalog 检查不能替代该路由验收。

## 修复范围

`DocumentDetailLedgerTable` 统一承载视图切换组件插槽，并默认使用通用切换组件。全项目配对扫描结果：

| 模块 | 列表侧 | 明细侧 | 处理 |
| --- | --- | --- | --- |
| 销售报价 | `QuotationViewSwitch` | 原先落到默认通用切换器 | 注入同一个 `QuotationViewSwitch` |
| 销售订单 | `SaleOrderViewSwitch` | 销售明细包装器 | 注入同一个 `SaleOrderViewSwitch` |
| 销售出库 | `SaleDeliveryViewSwitch` | 销售明细包装器 | 注入同一个 `SaleDeliveryViewSwitch` |
| 采购入库 | `PurchaseReceiptViewSwitch` | 采购入库明细包装器 | 注入同一个 `PurchaseReceiptViewSwitch`；列表工具栏只在单据模式显示，避免明细模式重复 |
| 业务发票、库存盘点、库存调拨、委外加工 | `DocumentLedgerViewSwitch` | 默认通用切换器 | 两侧保持通用组件 |

另有通过“明细台账”行/工具栏动作进入的模块（采购询价、采购退货、采购申请、客户料处置、生产领料、内部领料、生产入库、库存转换等），列表侧没有独立的单据/明细切换组件，不存在两套切换组件冲突；明细侧统一使用通用默认组件。销售退货与采购订单详情各自保留业务预设，但扫描未发现对应的列表侧模式切换控件。所有台账在没有 `onViewChange` 时都不再渲染无效切换器。
