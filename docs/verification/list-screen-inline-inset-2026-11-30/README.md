# ListScreenContainer inline inset verification

Captured from the local Sunxu Web catalog's **页面容器** route after selecting the desktop and narrow viewport states. The component catalog runs at `http://127.0.0.1:5173/` in the default light theme.

- Desktop: 1440 × 960. Screenshot: `desktop-1440x960.png`. Computed left/right inset: 24px.
- Narrow: 390 × 844. Screenshot: `narrow-390x844.png`. Computed left/right inset: 16px.
- The list surface keeps a visible inner gutter; the results table remains within the surface at both sizes.
- `documentElement.scrollWidth` equals the viewport width and the table container does not overflow at either size. No browser page errors were observed.
- DOM rectangles, computed insets, overflow values, route, and screenshot paths are recorded in `geometry.json`.
- `npm run typecheck` and `npm run build` passed. The catalog build reports the existing large Three.js chunk warning (>500 kB); no test suite was run.
- This verifies the shared catalog component. The MES `/sales/quotations` host route still lacks an authenticated local session and remains `UNVERIFIED`.
