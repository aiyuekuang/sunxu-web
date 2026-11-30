# ProTableSun 嵌入式列表横向内距

## 根因与统一契约

`ProTableSun` 在 `schema.layout="embedded"` 时原本只把 `frame` 设为 `none`，但没有关闭 `ListScreenContainer` 默认开启的 `inlineInset`。`ListScreenContainer` 因此仍为嵌入式列表增加一层横向 padding；父级已有内容内距时，列表内容就会再向内缩进。

现在根组件把 `inlineInset` 与布局绑定：页面布局保留标准横向内距；嵌入布局自动关闭内部横向内距，由外层容器成为唯一内距所有者。公开规则同步记录在 [组件契约](../../component-contracts.md) 和 [组件清单](../../component-inventory.md)。

## 渲染结果

在组件目录 `/` 路由的“CRUD 列表工作台”场景，以填充数据的嵌入式列表检查了两个视口：

| 视口 | 父级内容内距 | 嵌入列表自身 padding | 列表布局相对父级内容框 | 页面横向溢出 |
| --- | ---: | ---: | ---: | --- |
| 桌面 1440 × 960 | 24px | 0px | 左 0px / 右 0px | 无 |
| 窄屏 390 × 844 | 16px | 0px | 左 0px / 右 0px | 无 |

修复前同一路由测得列表自身仍有 24px / 16px padding；修复后只剩父级的 24px / 16px。桌面截图可见表格内容从父级内容边缘开始，窄屏下页面宽度仍为 390px，没有横向滚动条。

- 修复前：[桌面](./before-desktop.png)、[窄屏](./before-narrow.png)
- 修复后：[桌面](./desktop.png)、[窄屏](./narrow.png)
- DOM rect、computed padding、视口溢出和截图 SHA-256：[geometry.json](./geometry.json)
- 完整 spacing-seam 审计：[spacing-audit.json](./spacing-audit.json)

## 验证

浏览器命令：

```text
node /Users/suconnect/.codex/skills/playwright-skill/run.js /tmp/protable-sun-inset-evidence.js
```

Spacing 审计命令：

```text
python3 /Users/suconnect/.codex/skills/ui-ux-pro-max/scripts/validate_spacing_audit.py docs/verification/protable-embedded-inset-2026-11-30/spacing-audit.json
```

结果：`PASS`，4 条左右侧 seam 记录通过；surface frame gate 的桌面与窄屏记录均通过。

静态校验：`npm run typecheck` 通过，`npm run build` 通过。构建保留 Vite 对大于 500 kB chunk 的既有体积提醒；此次变更未增加测试。

本次渲染验证覆盖 Sunxu Web 组件目录示例。MES 销售订单的宿主业务路由未在本次浏览器会话中渲染，故该宿主路由状态仍为 `UNVERIFIED`；组件库本身的 `ProTableSun` 嵌入式布局已通过目录页面的桌面和窄屏渲染验证。
