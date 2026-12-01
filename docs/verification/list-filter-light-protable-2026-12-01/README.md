# ProTable-style light-filter verification

Route: `CRUD 列表工作台` → `轻量列表` in the local `sunxu-web` catalog at `http://localhost:4174/`.

The inline filter fields now follow ProTable LightFilter's field-label pattern: field name, applied value when present, dropdown affordance, and a clear control for an applied value. Opening a field still renders its schema-selected control. The popup keeps the field label once.

| Viewport | Query bar | Inline fields | Document overflow |
| --- | ---: | --- | --- |
| 1920 × 1080 | 1198 × 36 px | Unit, nested category, product code, completeness, nested unit, nested specification keyword | None; document width 1920 px |
| 390 × 844 | 274 × 36 px | None; all filters remain behind the single filter entry | None; document width 390 px |

The text popover rendered a labeled text input; the unit popover rendered a Select. Applying `单位 = 台` updated the result rows and trigger label; the field clear control removed that condition. The 390 px viewport kept the page within the viewport while the table used its own horizontal scroll.

Screenshots:

- [Desktop light-filter toolbar](./desktop-light-filter-toolbar.png)
- [Active filter and clear affordance](./active-light-filter.png)
- [Text filter popover](./text-filter-popover.png)
- [Select filter popover](./select-filter-popover.png)
- [390 px narrow toolbar](./narrow-light-filter-toolbar.png)
- [DOM geometry](./geometry.json)

Checks: `npm run typecheck` passed; `git diff --check` passed; browser page errors: 0. This verifies the shared component catalog route, not authenticated MES customer routes.
