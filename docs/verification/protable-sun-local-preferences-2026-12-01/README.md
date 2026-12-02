# ProTableSun 本地偏好与视图优先级

## 验收范围

在组件目录的真实 CRUD 列表路由 `http://localhost:5173/` →「CRUD 列表工作台」中，使用「fill 模式：单列表视口页」验证未传 `preferences` controller 的表格。该示例使用稳定 `schema.id = product-fill-demo`，不启用保存视图。

## 本地偏好

| 操作 | 结果 |
| --- | --- |
| 初始产品名称列宽 | 170px |
| 拖动产品名称列 | 234px；写入 `sunxu-web:table-width:product-fill-demo` |
| 隐藏产品编码 | 写入 `sunxu-web:table-preferences:product-fill-demo` |
| 刷新页面并重新进入列表 | 产品名称保持 234px，产品编码仍隐藏 |
| 点击“恢复列与密度默认” | 产品名称回到 170px，产品编码恢复显示；宽度缓存被清除 |

浏览器无 console/page error。视口为 1440×900；填充表格的表格区为 x=290、宽 1084px，`scrollWidth === clientWidth === 1084`；文档宽度与视口同为 1440px，没有页面级横向溢出。列宽、列显隐、存储 key 和上述尺寸均记录在 [`local-preferences-observations.json`](./local-preferences-observations.json)。

## 活动视图优先级

另在复杂列表中拖宽一个显式保存了 `columns` 的活动视图。拖动期间该视图变脏；刷新后视图快照恢复其 170px 宽度。本地宽度仍保存在 `sunxu-web:table-width:product-catalog-complex-normal`，但只有在未应用包含列布局的视图时作为个人偏好回退。尺寸、存储内容和刷新结果见 [`view-precedence-observations.json`](./view-precedence-observations.json)。

## 截图

- 无视图本地偏好：[初始](./local-fallback-before.png)、[修改后刷新](./local-fallback-after-refresh.png)、[恢复默认](./local-fallback-after-reset.png)
- 活动视图显式列快照：[拖动后](./view-after-resize.png)、[刷新后](./view-after-refresh.png)

MES Admin 的 `/warehouse/customer-inbound` 真实路由仍未完成视觉验收：本地 Umi 已成功编译，但该路由跳转到登录页，无法在未登录状态下看到列表。没有使用页面预填的凭据；该业务路由因此保留 `UNVERIFIED`，组件行为已在以上实际渲染的目录路由核对。

MES Admin 全量 `tsc --noEmit` 目前有 4 个类型错误，集中在采购询价和采购订单页面的筛选字段声明；本次相关的客户来料页面、偏好 hook 和表格持久化配置未出现在错误清单中。该结果不替代业务路由构建与视觉验收。
