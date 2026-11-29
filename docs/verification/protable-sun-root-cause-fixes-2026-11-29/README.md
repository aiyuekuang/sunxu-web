# ProTableSun 根因修复验收记录

日期：2026-11-29。验收页面为 `http://127.0.0.1:4173/` 中的“CRUD 列表工作台”。

## 本次覆盖

- 上一次请求成功返回 0 行后，提交不同关键词并让请求失败。错误提示保留“当前保留的是上一次成功加载的结果”；示例将宿主刷新动作设为不可见，确认组件不会错误回退为通用重试。
- 自定义 renderer 操作列声明宽度 180px。实测列宽为 48px、`position: sticky`、`right: 0px`；列设置抽屉没有“操作”项。
- 在 390×844 移动视口检查页面级横向溢出：文档宽和视口宽均为 390px。

## 验证结果

- `npm run typecheck`：通过。
- `npm run build`：通过；Vite 有既存的大 chunk 提示，不影响构建。
- Playwright 页面检查：无页面异常；截图、DOM 几何和状态检查结果见本目录的 PNG 与 `geometry.json`。
- 未新增正式测试文件。本次 Playwright 运行用于按项目 UI 交付门禁验证真实渲染页面。

## 截图

- `custom-action-column.png`：桌面端操作列实际宽度与列表。
- `custom-action-column-settings.png`：列设置抽屉不暴露操作列。
- `empty-stale-error.png`：空结果后的查询失败与过期结果提示。
- `empty-stale-error-mobile.png`：390×844 移动视口及页面宽度检查。
