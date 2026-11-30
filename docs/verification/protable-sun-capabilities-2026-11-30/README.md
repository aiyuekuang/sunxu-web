# ProTableSun capability and layout evidence

- Date: 2026-11-30
- Catalog route: root page → “CRUD 列表工作台” → “复杂视图” → “正常列表”.
- The demo toolbar action toggles the mock server response capability, then calls `ref.refresh()`.
- Browser console and page errors: none.

## Desktop: 1440 × 1000

With price capability enabled, the result surface measured x=285, y=388.4, width=1094, height=725.3 px. The table viewport was x=558, width=796 px. Its actual horizontal scroll node (`.ant-table-body`) had clientWidth=796, scrollWidth=1027, and `overflow-x: auto`. The document clientWidth and scrollWidth were both 1440 px. The price column and current/result summaries were present.

After toggling the capability off, the price column and all price summary values disappeared together. The table scroll width recalculated from 1027 to 939 px. The result surface height reduced to 655.3 px; document width stayed 1440 px.

## Mobile: 390 × 844

With the capability restored, the result surface measured x=41, width=308 px; the table viewport measured x=58, width=274 px. `.ant-table-body` had clientWidth=274, scrollWidth=1027, `overflow-x: auto`. The document clientWidth and scrollWidth were both 390 px, so horizontal scrolling stays inside the table. The responsive toolbar wraps; all controls remain in the result toolbar.

## Screenshots

- `desktop-capability-visible.png` — price column and summaries visible.
- `desktop-capability-hidden.png` — price column and summaries removed after the response.
- `mobile-capability-visible.png` — narrow viewport with table-local horizontal scrolling.

These screenshots verify the Catalog mock and shared component rendering. Production host authorization, real API responses, and MES integration remain outside this browser run.
