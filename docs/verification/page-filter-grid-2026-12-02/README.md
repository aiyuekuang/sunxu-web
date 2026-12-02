# PageFilterBar grid layout verification

## Scope

Verified the Catalog route `页面级筛选` after converting `PageFilterBar` to a responsive grid with an action cell (展开/收起、重置、查询) and a `submit` apply mode. Covers the change-mode demo (2 fields) and the grid submit-mode demo (6 fields) at four viewport widths, plus expand / apply / reset interactions.

## Evidence

Screenshots and DOM measurements captured from `http://127.0.0.1:4173/` via playwright-core (headless chromium 1217):

- `page-filter-desktop-1600.png`: 1600×1000. Change bar renders 3 grid columns (container 1278px, below the 1280px 4-column breakpoint); submit bar collapses to 2 fields + right-aligned action cell (展开 / 重置 / 查询).
- `page-filter-desktop-1600-expanded.png`: after clicking 展开, all 6 fields render in 2 rows × 3 columns, action cell moves to the third row; toggle text becomes 收起.
- `page-filter-desktop-1600-reset.png`: after fill + 查询 commit and 重置 fallback-clear.
- `page-filter-laptop-1100.png`: 1100×800, content 784px → 2 grid columns; collapsed submit bar shows 1 field + action cell.
- `page-filter-tablet-768.png` and `page-filter-mobile-390.png`: container below 576px → single column; all fields stack vertically with no collapse toggle; action cell keeps 重置/查询 right-aligned.
- `geometry.json`: per-viewport `--sxw-page-filter-columns`, grid/action rects, field rects, expanded field counts, apply/reset text, console errors.

## Findings

- Grid columns follow the container (1 / 2 / 3 / 4); `display: grid` with `repeat(var(--sxw-page-filter-columns), minmax(0, 1fr))` confirmed at every viewport; `docScrollWidth === docClientWidth` (no horizontal overflow) at 390 / 1100 / 1600.
- Submit-mode chain verified: fill keyword → 查询 commits draft via `onChange` → applied-value card shows `keyword: 工单A01`; 重置 without `onReset` clears all fields and emits the cleared value.
- Collapse only appears when the container has ≥2 columns and fields exceed one row; single-column stacking always shows every field (fixed after first run hid the second change-bar field on mobile).
- No console or page errors on any viewport or interaction.

## Limits

- MES Admin production route consuming `PageFilterBar` remains `UNVERIFIED` until the host repository pins the new library commit.
- Dark theme, screen-reader flow, and other data combinations remain `UNVERIFIED`.
