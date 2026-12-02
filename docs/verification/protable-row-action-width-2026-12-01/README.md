# ProTableSun 行操作列宽验收

- 路由：组件目录的 CRUD 列表工作台
- 场景：复杂视图 + 自定义操作列
- 视口：1440 × 900 CSS px，devicePixelRatio 1
- 页面截图：[action-column-desktop.png](./action-column-desktop.png)
- 表格截图：[action-column-table.png](./action-column-table.png)
- DOM 尺寸与溢出数据：[geometry.json](./geometry.json)

## 结果

操作列表头和行单元格边框盒宽均为 49px，其中列内容宽为 48px；行菜单按钮为 32 × 32px。浏览器启动前注入了 180px 的本地列宽缓存和列偏好（宽度 180px、顺序 99、`fixed: false`），渲染宽度仍为组件统一的 48px，且操作列保持最右侧。

当前表格工作区宽 795px、表格内容宽 1046px，横向溢出由表格内部滚动承载；页面宽度与视口相同（1440px），没有页面级横向滚动。浏览器控制台与页面异常均为 0。

## 下游限制

MES 生产领料页面仍为 `UNVERIFIED`：mes-admin 工作树当前将 sunxu-web 锁定到 `f7429613c981e0e695dc82897b3436912b01dcd6`，依赖已包含统一操作列实现；但本任务未在已登录的 MES 真实路由完成渲染验收。目录截图证明共享组件的宽度、固定位置和旧偏好覆盖行为，不能替代下游业务页面的视觉验收。
