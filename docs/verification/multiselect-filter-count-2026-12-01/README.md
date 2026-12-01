# Multi-select filter count and spacing verification

Route: `CRUD 列表工作台 → 轻量列表` in the shared component catalog at `http://127.0.0.1:5173/`.

The applied multi-select trigger displays only its label and a count badge. At 1440 × 1000, the selected Unit trigger measured 91 × 36 CSS pixels, with an 18 × 18 count badge and 11 pixels from the arrow to the trigger edge. The query bar measured 1044 pixels wide with no horizontal page overflow. The count remains available to assistive technology as `单位，已选 1 项`; selected values do not appear in the trigger.

The blank area came from a 32-pixel desktop end-padding that reserved space for a clear button already overlaid on the arrow. The desktop reservation is removed. Touch input keeps its 44-pixel clear target and its dedicated space, while the trigger remains capped at 220 pixels.

`after-spacing-feedback.json` records the post-feedback DOM geometry. The browser screenshot was visually reviewed during this task; `wide-1440.png` and `narrow-560.png` retain the earlier count-two baseline captures. Those baseline captures predate the spacing refinement.

The MES Admin route `/warehouse/material-issue` remains `UNVERIFIED`: its local dev page stayed blank after MFSU failed to generate `mf-va_remoteEntry.js` (`index.cjs` is unsupported by its dependency parser). The same dev run reported a syntax error in the unrelated, locally modified `src/pages/sales/deliveries/sale-delivery-list-schema.tsx:176`; that business file was left untouched.
