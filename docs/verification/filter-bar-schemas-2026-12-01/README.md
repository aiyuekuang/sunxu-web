# Filter bar schema layout verification

## Scope

Verified the Catalog routes `页面级筛选` and `CRUD 列表工作台` against the independent page and list query schemas. The page filter remains above its Tabs with no border. In ProTableSun's form scene, category and status scopes render as labelled Select fields before the query fields; the scene contains no segmented scope control. The light list scene keeps status in its compact query row.

## Evidence

Screenshots and DOM measurements were captured from `http://127.0.0.1:4173/`:

- `page-filter-desktop.png` and `page-filter-mobile.png`: page schema at 1440×1000 and 390×844.
- `protable-query-form.png` and `protable-query-form-mobile.png`: ProTableSun form scene at 1440×1000 and 390×844.
- `protable-query-light.png`: ProTableSun light scene at 1440×1000.
- `geometry.json`: viewport, field, action, scope, result toolbar, scroll, and console error measurements.

## Findings

- The page filter fields and labels share a desktop row; on mobile they stack. Its Tabs follow the filter without an enclosing border, and the document has no horizontal overflow at either viewport.
- At 1440×1000, the ProTableSun form query region is 1044×192 px. Category and status are labelled 240 px Select fields at the top, with no segmented control. The expanded keyword field and three filter controls share a four-column row; all controls align at y=521 with 36 px height. Query/reset actions align to the right at y=569.
- At 390×844, scope Selects and query controls stack into one column; actions remain visible in the full-page capture. The document width is 390 px with no horizontal overflow.
- The ProTableSun light query root remains a 718×36 px compact row. Its `scrollWidth` includes the intentionally hidden, absolutely positioned measurement content; the document itself has no horizontal overflow.
- Playwright reported no page or console errors during these route and viewport checks.

## Limits

- The MES Admin production route that consumes `PageFilterBar` remains `UNVERIFIED`; it is protected by authentication, and no user-confirmed authenticated session was available for visual inspection.
- Screen-reader behavior, dark theme, and other viewport/data combinations remain `UNVERIFIED`.
