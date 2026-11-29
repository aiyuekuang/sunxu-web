# Status filter layout verification

Captured from the `CRUD 列表工作台` route in the Sunxu Web component catalog at `http://127.0.0.1:5177`.

- Desktop: 1440 × 1000
- Narrow viewport: 390 × 844
- In both viewports the status row follows the query/filter row with an 8px gap, the removed spacer node count is 0, and the document has no horizontal overflow.
- The catalog browser reported no page errors. The MES Admin route is UNVERIFIED: its dev server returned HTTP 200, but `/mf-va_remoteEntry.js` returned 404, leaving the page body empty with no workbench DOM.
