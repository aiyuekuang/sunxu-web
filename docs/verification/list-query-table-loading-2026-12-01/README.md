# List query loading verification

Route: `CRUD 列表工作台` in the local `sunxu-web` catalog at `http://127.0.0.1:4174/`.

After the initial rows loaded in the catalog's slow-request scenario, switching the status scope triggered another delayed request. During that request the previous rows remained under Ant Design Table's built-in loading treatment. No separate stale-result notice or info Alert rendered.

| Viewport | Table loading | Separate stale notice | Horizontal overflow |
| --- | ---: | ---: | ---: |
| 1440 × 900 | 1 spinner | 0 | No; document width 1440 px |
| 390 × 844 | 1 spinner | 0 | No; document width 390 px |

Screenshots:

- [Desktop loading state](./desktop-loading-1440x900.png)
- [Narrow loading state](./narrow-loading-390x844.png)
- [DOM geometry](./geometry.json)

Page errors: 0. No test suite was run. This verifies the shared component catalog, not the authenticated MES operation-task route; that consumer route remains `UNVERIFIED`.
