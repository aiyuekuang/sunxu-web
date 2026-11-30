# Filter badge and saved view actions

Date: 2026-11-30

## Rendered route and state

Catalog route: **CRUD 列表工作台**. The badge screenshot uses **复杂视图** with the **待补规格** saved view selected (one active drawer filter). The save button screenshot uses the personal **成品核对** view, where **保存** is disabled and **另存为** is available.

The filter button has a transparent border and no shadow. The badge is 14×14 CSS px and its white 1px halo stays inside the saved-view row. Keyboard focus retains Ant Design's 3px visible outline. Save and save-as buttons are 28px tall and sit 4px below the row top and 5px above its bottom edge at the 1440px viewport.

## Evidence

- [Filter badge, full desktop view](./filter-badge-desktop.png)
- [Filter badge close crop](./filter-badge-crop.png)
- [Save actions, full desktop view](./save-actions-desktop.png)
- [Save actions close crop](./save-actions-crop.png)
- [900px responsive view](./responsive-900.png)
- [390px responsive view](./responsive-390.png)
- [DOM geometry](./geometry.json)

At 900px and 390px the actions wrap below the saved-view tabs; the filter badge sits 3px inside the action row. Document scroll width matches each viewport. Playwright recorded no console or page errors.

## Scope limit

This verifies the shared component in its runnable Catalog route. The MES host route remains **UNVERIFIED**: local MES Admin rendering was unavailable because the local Umi/MFSU dev build failed on an unsupported index.cjs module and its configured backend at 127.0.0.1:6033 was not running.
