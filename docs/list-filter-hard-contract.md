# Standard list-filter hard contract

## Rule

Every query filter rendered by a `ProTableSun` list must be declared through `ListSchema.fields[].filter` and included in `ListSchema.query.fields`. Page-owned query controls are forbidden in `toolbarLeadingContent`. The slot may contain list actions and non-query view switches.

Use built-in schema controls for common fields. Use the library's registered filter renderers or `optionSources` when a field needs domain-specific presentation or remote candidates. Request mapping and business rules remain in the host.

`ListSchema.query.applyMode` has been removed. Delete both `'submit'` and `'change'` settings. Inline filters apply automatically after a 300 ms debounce. The advanced drawer keeps edits pending until the user applies them. The list toolbar has no generic query button, even without a keyword field. The separate `PageFilterBar` API for filters shared by multiple results is unaffected.

## Enforcement

The component-owned `check-list-custom-filters` command is shipped in the `sunxu-web` package. It inspects consumer TypeScript/JavaScript ASTs, follows local toolbar content values and components, and exits nonzero when it finds a query control in the prohibited slot. Consumers must run it from both their lint and production-build commands.

The same command rejects `applyMode` on a list query identified through `ProTableSun` props or explicit list schema types. It follows local variables, object spreads, conditional expressions and local function or `useMemo` returns within the file. It cannot infer arbitrary runtime keys or follow imported values across files.

There is no page-level suppression comment. If the component library cannot express a real query control, add the smallest public schema capability to this library and expose it through the standard field contract.

## Why the check runs in consumer repositories

The component can standardize its own controls, but it cannot observe a consumer page that bypasses it. The library therefore owns and ships the rule, while each consuming repository runs that same executable against its source before lint and build succeed.
