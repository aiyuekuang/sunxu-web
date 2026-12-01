# Light filter toolbar verification

Route: `CRUD 列表工作台` → `轻量列表` on the `sunxu-web` catalog, at 1280 × 720.

| State | Result toolbar | Keyword | Inline filters | Popup |
| --- | ---: | ---: | --- | --- |
| Wide, 6+ filters | 884 px | 212 px | Unit, nested category | Yes |
| Narrow, 6+ filters | 510 px | 231 px | Unit | Yes |
| Wide, 1 filter | 884 px | 212 px | Unit | No |
| Wide, 0 filters | 884 px | 212 px | None | No |

At narrow width, the visible filter ends 77 px before the action group; the next 72 px filter plus its 6 px gap does not fit. At wide width, two filters fit and the remaining gap is 65.8 px. The document has no horizontal overflow in either state.

The narrow popup contains all six non-visible conditions in one drawer: nested category, nested unit, nested specification keyword, retained nested value, product code, and specification completeness. It has no nested filter button. The content area scrolls by 66 px; at the bottom, the final field ends at y=583 and the fixed footer begins at y=667.

The hidden measurement row is 0 px high and `visibility: hidden`; its width contributes to the query bar's `scrollWidth`, but it does not create document-level horizontal overflow. See [geometry.json](./geometry.json) for the measured rectangles and scroll values.

Screenshots:

- [Narrow toolbar](./light-filter-narrow-toolbar.png)
- [Narrow popup, top](./light-filter-narrow-popup.png)
- [Narrow popup, scrolled to the final condition](./light-filter-narrow-popup-bottom.png)
- [Wide toolbar](./light-filter-wide-toolbar.png)
- [Zero filters](./light-filter-zero-toolbar.png)
- [One filter](./light-filter-one-toolbar.png)
