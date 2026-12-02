# ProTableSun normalized filter bar verification

- Rendered page: component catalog, `CRUD 列表工作台` → `筛选栅格` scene.
- Scenario: six or more candidate filters; keyword remains in its configured fixed position, immediately before the filter bar in this scene.
- Filter layout: one compact filter presentation with a responsive grid, capped at two rows. Overflow fields are available from the filter drawer. No applied-condition summary row is rendered outside the filter controls.
- Viewports inspected: 1440×960, 900×900, and 390×844.
- Results: grid was 3 columns × 2 rows at 1440, 2 columns × 2 rows at 900, and 1 column × 2 rows at 390. Filter bar heights were 78px, 78px, and 74px. Document `scrollWidth` equaled `clientWidth` at each viewport; no browser page errors were recorded.
- The mobile catalog leaves a 274px-wide list container beside its navigation layout; the filter grid itself stayed within that container.

Screenshots: `1440px.png`, `900px.png`, `390px.png`. DOM geometry and overflow measurements: `geometry.json`.
