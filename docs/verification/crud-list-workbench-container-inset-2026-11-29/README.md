# CRUD list container inset verification

Captured from the `CRUD 列表工作台` route in the local Sunxu Web catalog at `http://127.0.0.1:5177/`, using the default light theme and normal product-list state.

- Desktop: 1440 × 1000. Screenshot: `desktop-1440x1000.png`.
- Narrow viewport: 390 × 844. Screenshot: `narrow-390x844.png`.
- The gray host frame has a 12px desktop / 8px narrow-screen inset around the white content surface.
- The white surface has a 24px desktop / 16px narrow-screen content inset. The embedded `ProTableSun` root is transparent with zero padding, so the host owns the surface and the component content starts evenly inside it.
- `documentElement.scrollWidth` and `body.scrollWidth` equal the viewport width in both captures; the table container also fits its results region.
- DOM measurements and computed styles are in `geometry.json`.
- `npm run typecheck` and `git diff --check` passed. No test suite was run.
