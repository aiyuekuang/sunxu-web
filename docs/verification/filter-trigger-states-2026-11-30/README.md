# Filter trigger state verification

Rendered route: **Sunxu Web catalog → CRUD 列表工作台 → 高级筛选** at `http://127.0.0.1:5173/`.

Viewport: 1440 × 960. The filter trigger is 36 × 36 CSS pixels with a transparent background and no box shadow. Hover changes its color from `rgb(26, 26, 26)` to `rgb(22, 138, 66)`. At 80 ms after pointer down, the active color is transitioning toward the darker primary (`rgb(19, 121, 59)`); the button remains transparent and shadowless. Keyboard focus shows a 2 px solid primary outline with 2 px offset. No page errors were observed.

## Screenshots

- [Default](./desktop-default-1440x960.png)
- [Hover](./desktop-hover-1440x960.png)
- [Pressed](./desktop-pressed-1440x960.png)
- [Keyboard focus](./desktop-focus-1440x960.png)

Detailed DOM state measurements are in [geometry.json](./geometry.json).
- [Narrow viewport with filter drawer open](./narrow-default-390x844.png) (390 × 844).
