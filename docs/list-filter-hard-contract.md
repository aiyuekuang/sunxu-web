# Standard list-filter hard contract

## Rule

Every query filter rendered by a `ProTableSun` list must be declared through `ListSchema.fields[].filter` and included in `ListSchema.query.fields`. Page-owned query controls are forbidden in `toolbarLeadingContent`. The slot may contain list actions and non-query view switches.

Use built-in schema controls for common fields. Use the library's registered filter renderers or `optionSources` when a field needs domain-specific presentation or remote candidates. Request mapping and business rules remain in the host.

## Enforcement

The component-owned `check-list-custom-filters` command is shipped in the `sunxu-web` package. It inspects consumer TypeScript/JavaScript ASTs, follows local toolbar content values and components, and exits nonzero when it finds a query control in the prohibited slot. Consumers must run it from both their lint and production-build commands.

There is no page-level suppression comment. If the component library cannot express a real query control, add the smallest public schema capability to this library and expose it through the standard field contract.

## Why the check runs in consumer repositories

The component can standardize its own controls, but it cannot observe a consumer page that bypasses it. The library therefore owns and ships the rule, while each consuming repository runs that same executable against its source before lint and build succeed.
