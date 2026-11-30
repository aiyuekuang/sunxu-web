# Toolbar icon action verification

Verified the `ProTableSun` price visibility action on the rendered catalog route at `http://127.0.0.1:4173/`.

## Rendered checks

- Desktop Chrome viewport: 1470 × 745 CSS px. The action rendered as an eye icon with no visible label, border, background, or shadow. The tooltip and accessible name changed between “隐藏售价” and “显示售价”.
- Narrow touch viewport: 390 × 844 CSS px. The icon action wrapped cleanly onto the next toolbar row, retained a 44 × 44 CSS px hit area, and the page had no horizontal overflow (`scrollWidth === clientWidth === 390`).
- Desktop hit area: 36 × 36 CSS px. The toolbar action gaps were 6 px on both sides at both viewports.
- Activating with a click hid the prices and summaries; pressing Enter restored them. The button kept a visible keyboard focus ring.
- The browser console reported no errors.

Screenshots were captured inline in the Codex task conversation through CUA: desktop showing the icon-only action and “隐藏售价” tooltip; desktop focused state showing the “隐藏售价” tooltip and focus ring; touch layout at 390 px showing the action in a wrapped toolbar row. The evidence ledger records the capture references and the DOM rectangles measured from those rendered states.

The surrounding workspace/content frame was not changed, so the surface-frame gate is not applicable for this button-only presentation change.

## Build checks

- `npm run typecheck` — passed.
- `npm run build` — passed (the build reported its existing large-chunk advisory).
- Tests were not run.
