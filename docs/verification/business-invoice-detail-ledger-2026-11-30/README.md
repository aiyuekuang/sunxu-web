# 发票明细台账浏览器验收

- 日期：2026-11-30
- 路由：Catalog 根路由 →“业务复合组件”→“业务发票明细台账与期初导入”
- 状态：采购/销售模式、价格权限开启、服务端金额可见、两条明细数据。
- 浏览器：Playwright Chromium，使用当前 Vite Catalog 服务。

## 桌面视口 1440 × 1000

采购模式卡片为 x=273、y=470.4、宽 1118、高 537.1 px；结果表格为 x=314、y=748.6、宽 1036、高 161 px。销售模式卡片宽度相同；切换模式后使用“销售发票明细结果”作为当前滚动区名称。两种模式的 document `clientWidth` 与 `scrollWidth` 都是 1440 px。

实际横向溢出节点带有 `role="region"`、模式化 `aria-label` 和 `tabindex="0"`。采购模式该节点的 `clientWidth=1036`、`scrollWidth=2969`；外层工作台滚动包装的 `clientWidth=scrollWidth=1036`，横向滚动只发生在表格自身。聚焦该节点并按 `ArrowRight` 后，`scrollLeft` 从 0 增至 28.5 px。

## 移动视口 390 × 844

页面 document `clientWidth` 与 `scrollWidth` 都是 390 px。发票卡片宽 324 px，表格视口宽 258 px；实际滚动节点宽 258 px、内容宽 2971 px，名称为“采购发票明细结果”，可聚焦。横向溢出保持在表格内。

## 单元格导航

横向滚动到发票号列后，Catalog 中带真实发票号的单元格渲染为具名按钮；登记单号也使用相同导航按钮。缺少真实发票号的行显示“待回填”文本。点击真实发票号按钮触发宿主注入的 `openInvoice('invoice-1')` 回调。模式切换和该导航操作未产生新的 console/page error。

## 截图

- `desktop-purchase.png`：采购台账、筛选工具栏、结果与汇总。
- `desktop-sales.png`：销售模式的同一 ProTableSun 实例。
- `desktop-invoice-navigation.png`：登记单号和真实发票号的显式导航按钮。
- `mobile-purchase.png`：移动页面中发票工具栏的所在位置。
- `mobile-purchase-results.png`：移动结果表格、汇总与分页；表格内横向滚动。

## 限制

Catalog 页面加载其他业务示例时还出现 Ant Design `List` 弃用提示，以及 `use-antd-resizable-header` 关于所有列均配置宽度的提示；本次没有追溯这两个整页级提示的来源。隔离发票示例可见后的模式切换、键盘滚动和单元格导航未再产生 console/page error。实际 MES 路由、真实服务和权限接线、读屏器与深色主题仍为 `UNVERIFIED`。
