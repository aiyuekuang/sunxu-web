# ProTableSun 宿主切换控件位于新增之前

## 目标

所有通过 `ProTableSun.toolbarLeadingContent` 注入的视图或模式控件，先于 schema 主操作渲染；单据列表中的“单据/明细”切换因此位于“新增”按钮之前。次要动作仍位于主操作之后。

## 覆盖范围

- MES Admin 共有 23 个 `toolbarLeadingContent` 调用点：22 个注入视图或业务模式切换，1 个生产工单页显示“当前筛选”标签。
- 采购、销售、仓储、生产及业务发票列表均复用 `ProTableSun` 插槽顺序，没有逐页复制新增按钮。
- 销售出库列表已在其自有插槽中组合切换和新增；顺序保持为切换在前、新增在后。

## 验证

- `npm run typecheck` — PASS。
- `npm run build` — PASS；Vite 报告已有的大 chunk 提示。
- Sunxu Web 组件目录 `http://127.0.0.1:4173/` → “CRUD 列表工作台”，1280×720，默认列表状态 — PASS。
- DOM 顺序：列表/树形切换容器（x=782–886）→“新增”（x=892–974）→“分类与单位字典”（x=980–1110）。相邻空隙各 6px；工具栏 scrollWidth 与 clientWidth 均为 412px，没有横向溢出。
- 截图由 `mcp__cua_repl` 在本轮渲染后捕获并显示在任务工具结果中；没有复制登录页或认证相关内容。
- `python3 /Users/suconnect/.codex/skills/ui-ux-pro-max/scripts/validate_spacing_audit.py docs/verification/list-toolbar-leading-order-2026-12-01/geometry.json` — PASS，退出码 0，2 个间距 seam。

## 限制

MES Admin 的 `/sales/deliveries` 路由在前一轮访问时重定向到 `/user/login`。按浏览器访问门禁，本轮不重试受保护业务路由。MES Admin 实际业务页的渲染证据为 `BLOCKED`；不能把共享目录页的验证等同于所有业务路由已视觉验收。

此外，MES Admin 锁定的 Sunxu Web 依赖仍指向既有远端提交 `4aae0e7a07445356d5e5e905bfdd89d53fc23bff`。本地共享组件改动尚未发布并回填该锁定 SHA，因此宿主模块需要在共享包集成后再做实际路由验收。
