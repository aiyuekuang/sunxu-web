# Saved view filter badge and actions

Date: 2026-12-01

## First-screen task and layout contract

- **User task:** choose a saved list view, adjust sorting or filters, then update that view or save a copy.
- **Control jobs:** saved-view tabs identify the active query; sort and filter change the result; the count badge reports applied filters; Save appears for a changed personal view; Save As creates another view.
- **Space budget:** tabs use the flexible column. The action group keeps 6px item gaps; an active badge adds a 10px inline-end reserve for its paint overflow. Actions wrap when their available row width is too small. The badge remains a state attached to the filter button, not an extra row.
- **Frame contract:** the saved-view row remains joined to its list workbench, with the row divider as its boundary. This change does not alter the owning page surface or its frame; post-change rendered frame evidence is included in the same `UNVERIFIED` gate below.

## Scope and cause

This follow-up covers the `ProTableSun` filter count beside the saved-view `保存` and `另存为` actions. The supplied screenshot shows the count badge touching the save control's border.

Ant Design positions `.ant-badge-count` at the badge wrapper's inline end and applies `transform: translate(50%, -50%)`. The filter badge therefore paints beyond the wrapper without adding that width to layout. The saved-view action group had a 6px gap, so the badge's painted area could enter the neighboring action. The new filter slot reserves 10px after an active count; the action group can wrap when its available width is smaller than its contents.

The previous `2026-11-30/geometry.json` combines badge coordinates from the “待补规格” screenshot with save-action coordinates from the separate “成品核对” screenshot. Its `-1px` comparison is not a same-state measurement and is not used as proof here.

## Verification status

**UNVERIFIED after the change.** Type checking and the library/catalog build pass, but this turn has no post-change screenshot or DOM geometry for the target state.

| Surface | State | Viewports | Status |
| --- | --- | --- | --- |
| Catalog > CRUD 列表工作台 | Complex view; personal view “成品核对”; one applied filter; Save disabled; Save As available | 1440×900, 900×900, 700×900, 390×844 | UNVERIFIED after the change |
| MES host route | Same saved-view/filter state | Exact CSS viewport unavailable from the supplied 700×186 crop | UNVERIFIED after the change |

The local Catalog route at `http://127.0.0.1:4173/` loaded without an authentication surface. The first automation attempt waited for the saved-view row before switching the example from its default “分类与状态” mode to “复杂视图”; the row is conditional on that mode. A corrected run produced no screenshot or geometry artifact. No further browser attempts were made. The MES host route was not opened because no user-confirmed test session was available.

## Commands

- `npm run typecheck` — PASS
- `npm run build` — PASS; Vite reported the existing large-chunk advisory during the catalog build.

The 2026-11-30 screenshots remain pre-change evidence only. Confirming the rendered gap after this change requires a fresh render of the state and viewport matrix above, followed by DOM rectangle and overflow capture.
