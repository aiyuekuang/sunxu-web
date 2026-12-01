# List title visibility verification

## Scope

- Component catalog route: open `/`, then select **页面容器**.
- The catalog example passes `titleVisuallyHidden={undefined}` in the initial state, so the compact state verifies the `ListScreenContainer` default. Turning off **读屏标题** passes `false` and verifies the visible-title override.
- Viewports: desktop `1440 × 900`; narrow screen `390 × 844`.
- Browser: Chromium via Playwright.

## DOM and geometry

| State | Viewport | Title/header | Toolbar | Results | Horizontal overflow |
|---|---:|---|---|---|---|
| Default hidden | 1440 × 900 | Semantic `H2`, `1 × 1` px, `position:absolute`, `clip-path:inset(50%)`; no visible page header | `(x=297, y=244.28)`, `1070 × 36` | `(x=297, y=288.28)`, `1070 × 285` | `1440 / 1440` |
| Explicit visible (`false`) | 1440 × 900 | Header `1070 × 24`; heading `72 × 24` | — | — | — |
| Default hidden | 390 × 844 | No visible page header | `(x=49, y=272.28)`, `292 × 124` | `(x=49, y=404.28)`, `292 × 285` | `390 / 390` |

## Screenshots

- Default hidden, desktop: [`compact-desktop.png`](./compact-desktop.png)
- Explicit visible, desktop: [`visible-desktop.png`](./visible-desktop.png)
- Default hidden, narrow screen: [`compact-mobile.png`](./compact-mobile.png)

The MES Admin `/production/work-orders` route was attempted at `http://127.0.0.1:8001/production/work-orders`. It redirected to login, and its configured API backend at `127.0.0.1:6033` was unavailable, so the business page remains `UNVERIFIED`. This evidence verifies the shared component in the runnable catalog.
