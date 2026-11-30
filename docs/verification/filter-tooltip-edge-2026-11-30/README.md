# Filter tooltip edge fix

Date: 2026-11-30

## Observed issue and fix

The shared filter button's default tooltip placement put the `全部筛选` label at y=16.5–52.5 while the sticky Catalog header occupied y=0–56. The tooltip covered the header's search control (72×36 CSS px, 2,592 px²).

The shared `ProTableSun` now places the tooltip below its trigger and enables Ant Design overflow adjustment. At the bottom of a short viewport, the tooltip flips above the trigger. When the component is narrower than 576px, the visual tooltip is suppressed because it covered status shortcuts on narrow layouts. The filter button keeps its accessible name and active-filter badge.

## Rendered route and state

Catalog route `/` → **CRUD 列表工作台** → **复杂视图** → saved view **待补规格** (one active drawer filter). This is the shared component's runnable route. Screenshots and full DOM geometry are in this folder.

- [Before: tooltip covers the sticky header](./before-desktop-overlap.png)
- [Desktop top: tooltip is below the header](./desktop-top-hover.png)
- [Short desktop bottom: tooltip flips above its trigger](./desktop-bottom-hover.png)
- [900px view: no tooltip overlay](./tablet-900-hover.png)
- [390px view: status shortcuts stay clear](./narrow-390-hover.png)
- [Desktop full-page surface frame](./frame-desktop-full.png)
- [Narrow full-page surface frame](./frame-mobile-full.png)
- [DOM geometry, seam ledger, and validator evidence](./geometry.json)

## Measured result

| Viewport/state | Filter trigger top | Tooltip | Result |
| --- | ---: | ---: | --- |
| 1440×960, top hover | 63.92px | y=111.5–147.5px | 55.5px below sticky header; no control overlap |
| 1440×520, lower trigger | 453.42px | y=406–442px | Flips above trigger with 11.42px clear gap |
| 900×900 | 63.92px | Hidden | Accessible name and badge remain; no overlap |
| 390×844 | 63.92px | Hidden | Status shortcuts remain visible; no horizontal overflow |

The 900px and 390px states both retained `aria-label="全部筛选，已应用 1 项"` and badge count `1`. Browser console and page errors were empty. Document/body scroll width matched viewport width in all four viewports.

## Verification

- `npm run typecheck` in an isolated worktree: exit 0.
- `npm run build:lib` in the same worktree: exit 0.
- Playwright command: `cd /Users/suconnect/.codex/skills/playwright-skill && TARGET_URL=http://127.0.0.1:4175/ node run.js /tmp/playwright-sunxu-tooltip-after2.js` — exit 0, four viewport states captured.
- Seam validator: `python3 /Users/suconnect/.codex/skills/ui-ux-pro-max/scripts/validate_spacing_audit.py ./docs/verification/filter-tooltip-edge-2026-11-30/geometry.json` — `PASS`, 2 seams.

## Scope limit

The shared component Catalog route is verified. The MES Admin host route `/sales/orders` remains **UNVERIFIED**. Its dev server returned HTTP 200, but the page stayed blank with zero filter triggers because Umi/MFSU failed to load `/mf-va_remoteEntry.js` (404) while loading `strip-ansi/index.js`. The same dev run also logged `ECONNREFUSED` for the configured API at `127.0.0.1:6033`. The captured host result is [here](./mes-admin-host-unverified.png). The Catalog result does not claim a host-route pass.
