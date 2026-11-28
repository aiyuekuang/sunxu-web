# ListSchema 目录页浏览器验收

## 范围

- 页面：Catalog 根路由 `http://127.0.0.1:5173/`，打开“CRUD 列表工作台”。示例数据为本地确定性数据。
- 桌面视口：1440 × 900；手机视口：390 × 844。
- 检查状态：默认分类/状态筛选、快捷筛选、高级筛选抽屉、复杂视图、Facet、列设置、横向表格滚动和 `height: 'fill'`。
- 脚本通过目录真实 DOM 读取工作区、工具栏、表格体、分页与 Drawer 的矩形和 scroll/client 尺寸，并保存页面截图和 `evidence.json`。

## 结果

| 场景 | DOM 几何与行为 |
|---|---|
| 桌面标准列表 | 工作台 1094 × 501；结果工具栏高 52；表格区高 327；分页高 42；页面无横向溢出 |
| 桌面 `fill` | 工作台高 360；表格区高 320；表体可见高 213、内容高 238；分页仍可见，表体内部滚动 |
| 桌面复杂视图 | Facet 展示后表格区宽 846；表体 `scrollWidth` 1102；横向滚动留在表格体内，页面无横向溢出；初始默认视图没有“未保存”状态 |
| 桌面高级筛选/列设置 | 筛选 Drawer 720 × 900；列设置 Drawer 520 × 900；两者布局稳定 |
| 手机标准列表 | 页面宽 390、工作台宽 308；表体 `clientWidth` 308、`scrollWidth` 1102；页面无横向溢出 |
| 手机高级筛选/Facet | 高级筛选 Drawer 390 × 844；Facet Drawer 300 × 844；页面无横向溢出 |

所有捕获状态的 schema 错误数均为 0；控制台错误和告警为 0。`evidence.json` 保存所有视口与容器几何读数。

## 截图

- [桌面标准列表](./desktop-1440x900.png)
- [桌面高级筛选](./desktop-advanced-filter.png)
- [桌面复杂视图和 Facet](./complex-views-1440x900.png)
- [桌面列设置](./complex-column-settings.png)
- [手机复杂列表](./mobile-390x844.png)
- [手机高级筛选](./mobile-advanced-filter.png)
- [手机 Facet 抽屉](./mobile-facet-drawer.png)

## API 修复复验（2026-11-28）

复核目录路由 `http://127.0.0.1:4173/` 的“CRUD 列表工作台”，使用桌面 1440 × 900 和手机 390 × 844 视口。桌面工作台为 1094 × 501，结果工具栏高 52，表格区高 327，分页高 42；页面宽度仍为 1440。手机工作台为 308 × 661，页面宽度为 390；表体 clientWidth 为 308、scrollWidth 为 1040，横向滚动保持在表格内部。状态 valueMap 标签的 DOM 含有复制控件。

请求错误场景以 `role="alert"` 显示错误摘要与“重试”按钮，并保留当前 5 行结果；点击重试后请求成功并清除错误。目录捕获的 schema 诊断、浏览器 console error 和页面异常均为 0。完整视口几何和状态结果记录在 [`api-fixes-evidence.json`](./api-fixes-evidence.json)。

- [桌面 API 修复与可复制状态标签](./desktop-api-fixes.png)
- [请求失败和重试入口](./request-error-api-fixes.png)
- [手机列表与表格内部横向滚动](./mobile-api-fixes.png)

## ProTableSun API 补丁复验（2026-11-29）

在 Catalog 根路由的真实“CRUD 列表工作台”入口，复验嵌套筛选、受控草稿、固定上下文、权限和键盘行操作、跨页选择导出、无分页全量导出，以及游标失败后重试。桌面使用 1365 × 900，手机使用 390 × 844；各场景 schema 诊断、浏览器异常和控制台错误均为 0。

- 嵌套 `criteria` 初值正确合并；远程选项更新所选标签；依赖变化递归清空单位和规格，并保留 `clearOnDependencyChange: false` 的值；被取消的候选请求没有覆盖当前状态。
- 宿主重建等值的受控查询对象后，未提交草稿保持不变。切换 `fixedContext` 后，列表从第 2 页回到第 1 页，已提交编码筛选仍在，转换原因是 `refresh`。
- 无权限时新增/删除动作隐藏；导出、编辑、行点击提供禁用原因；Enter/Space 不执行被禁用的行操作。启用权限后，Enter 可执行显式行操作。
- 跨两页选择两行后导出 CSV，文件包含所选两行；`mode: 'none'` 不显示分页，导出结果包含全部 9 行。对应 Catalog 状态同时切换到“全部产品”，移除 `pageSize` 视图快照项。
- 游标请求失败后页码和原 5 行保持；重试同一游标请求后只前进到第 2 页一次。

桌面列表工作台为 1019 px 宽，表格与分页间距为 0，文档没有横向溢出。手机列表宽 308 px，页面宽 390 px，横向滚动留在表格内部。完整状态和几何数据见 [`protable-api-catalog/evidence.json`](./protable-api-catalog/evidence.json)。

- [桌面嵌套筛选契约](./protable-api-catalog/filter-contract-desktop-1365x900.png)
- [桌面无分页全量导出](./protable-api-catalog/no-pagination-export-desktop-1365x900.png)
- [手机无分页列表](./protable-api-catalog/no-pagination-export-mobile-390x844.png)
- [游标失败后重试](./protable-api-catalog/cursor-same-request-retry-1365x900.png)

## 未验收边界

本记录验证的是组件目录的确定性示例，不代表 MES 真实路由、服务/API、权限、业务副作用或宿主持久化已经接线。读屏器完整流程、深色主题、其他视口，以及虚拟化、列分组与树/展开行的交叉组合仍为 `UNVERIFIED`。键盘行操作已覆盖 Enter 和权限阻止 Enter/Space。
