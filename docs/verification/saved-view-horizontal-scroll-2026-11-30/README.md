# SavedViewBar 单行横向滚动验收

- **页面**：Sunxu Web Catalog →「CRUD 列表工作台」→「复杂视图」→「正常列表」。
- **浏览器视口**：桌面 `1440 × 1000`；窄工作区 `900 × 900`。
- **状态**：组件 Catalog 可视验收通过；MES 宿主路由本次未启动，宿主视口验收为 `UNVERIFIED`。
- **截图**：[`desktop.png`](./desktop.png)、[`narrow-start.png`](./narrow-start.png)、[`narrow-end.png`](./narrow-end.png)。
- **DOM 几何**：完整测量见 [`dom-geometry.json`](./dom-geometry.json)。

窄工作区下视图条自身 `clientWidth=544px`、`scrollWidth=842px`、`overflow-x=auto`，8 个视图按钮均保留在同一行；将其滚动到末端后 `scrollLeft=298px`，最后一个视图的边界为 `700–800px`，落在滚动条边界 `282–826px` 内。整个页面 `scrollWidth=900px`，没有页面级横向溢出。组件中不存在“更多视图”菜单或溢出选择框入口。浏览器 console/page error 为空。

此前 `work-order-saved-view-layout-2026-11-29` 留存的是旧版菜单布局，作为历史截图保留；当前组件契约以本记录为准。
