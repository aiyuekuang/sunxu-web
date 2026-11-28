# RowActions in ResizableProTable

## Scope

- Route: Sunxu Web catalog → “扩展表格组件” → “ResizableProTable：完整列表行为”
- Data: deterministic local catalog rows
- Browser: Chromium, light theme
- States: table closed/open; viewport widths 1440×900 and 390×844
- Consumer route: Tel Admin `/customers`, loaded from `yarn dev:crm-fixture` with synthetic in-memory records and the locally synced `sunxu-web@0.5.9` package. The fixture enforces `connect-src 'none'`; no production backend or customer data was used.

## Desktop: 1440×900

- The table result region is at `(290, 337.4)`, size `1084×431.4`.
- The first action cell is at `(1238, 438.8)`, size `120×47`; it contains exactly one 32×32 button trigger.
- The table body has `1052px` visible width and `1592px` content width; horizontal scrolling is contained by the table body (`overflow-x: auto`). The document width remains `1440px`.
- The opened menu is at `(1218, 481)`, size `60×79.9`; it contains “编辑” and “查看”, with zero nested “更多操作” buttons.
- No page-level JavaScript errors were observed. Console warnings were limited to the existing resizable-header width advisory and Ant Design `Form.Item labelAlign` deprecation.

![ResizableProTable with one RowActions trigger](./desktop-table.png)

![Opened RowActions menu with only edit and view](./desktop-open-menu.png)

## Narrow viewport: 390×844

- The document width remains `390px`; the table region is at `(50, 513.4)`, size `290×391.4`.
- The table body contains horizontal overflow (`258px` visible, `1592px` content, `overflow-x: auto`); the page itself does not overflow horizontally.
- The menu is closed and each rendered row has one action trigger. The action column is reachable by horizontally scrolling the table.

![ResizableProTable at 390px](./narrow-table.png)

## Tel Admin consumer route: 1600×1000

- Route: `/customers` in the local CRM fixture. The first synthetic customer has the `update` action so the real page renderer produces `RowActions`.
- The first action cell is at `(1496, 324)`, size `48×39`, and contains exactly one 32×32 trigger. The rendered menu contains “编辑” and zero nested “更多操作” buttons.
- The opened menu is at `(1476, 363)`, size `60×43.9`.
- The document is exactly `1600px` wide. The table body has `1020px` visible width and `1425px` content width, with horizontal overflow contained inside the table (`overflow-x: auto`).
- No requests left localhost, and no page-level JavaScript errors occurred. Existing console warnings were Ant Design `Alert.message` and `Space.direction` deprecations plus the resizable-header width advisory.
- The authenticated production route was not opened; local fixture evidence verifies the actual `/customers` page code without using production data.

![Tel Admin customers route with one action trigger](./tel-customers-desktop.png)

![Tel Admin customer menu open with a single edit action](./tel-customers-open-menu.png)
