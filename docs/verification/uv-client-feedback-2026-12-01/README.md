# UV 反馈组件渲染证据

## 已渲染场景

- 应用：Sunxu Web 组件目录（本地演示，不是 MES 业务实例）
- 路由：`/` → `CRUD 列表工作台` → `复杂视图`
- 视口：1440 × 960
- 数据状态：组件目录中的 5 条示例产品记录
- 操作：打开“列设置”，展开“产品编码”的固定位置选择器

## 几何与结果

- 列设置 Drawer：`x=920, y=0, width=520, height=960, right=1440, bottom=960`，在视口内完整显示。
- 固定位置控件：位于 Drawer 内容区内，右侧固定选项展开后显示于 `x=1136, y=289`，文字区域约 `52 × 22`；选项菜单覆盖在 Drawer 上层，没有被表格或 Drawer 边界遮挡。
- “右侧”选项可触发，选择后“产品编码”控件回显“右侧”；此证据只验证共享组件演示页的渲染与选择，不代表 UV 生产账号的业务路由验收。

## 截图

- [列表工作区](./sunxu-column-settings-list.png)
- [列设置 Drawer](./sunxu-column-settings-drawer.png)
- [固定位置选项展开](./sunxu-column-settings-right-option.png)
- [选择右侧后的回显](./sunxu-column-settings-after-pin.png)

## 未验证范围

MES Admin 的受保护业务路由没有可用登录会话，因此 `/warehouse/receipts`、`/purchase/orders`、`/sales/customers`、`/purchase/suppliers`、`/production/report-logs` 以及本轮迁移的生产/报表路由均标记为 **UNVERIFIED**。浏览器服务自动探测到的 `localhost:5000` 实际返回 AirTunes 403，不是 MES 页面；客户数据和权限状态也未在浏览器中读取。
