# eslint-plugin-sunxu-web

ESLint rules for enforcing Sunxu Web page-container, component-usage, and business-scope contracts. This development-tool package stays separate from the `sunxu-web` runtime package.

## Rules

- `sunxu-web/list-view-integration`: standard list views use `schema.views` and `viewController`. It reports manually rendered view bars in `ProTableSun` toolbar slots.

- `sunxu-web/component-classification`: exported components in configured directories declare `@sunxu-layer atomic`, `composite`, or `business`. Business components also need `@sunxu-domain` and `@sunxu-reason`.
- `sunxu-web/page-container`: exported screens must declare `@sunxu-page` and return the matching Sunxu Web page container as their outer root. A standard CRUD list returns `ProTableSun` directly; wrapping it in `ListScreenContainer` is reported because `ProTableSun` already owns that container.
- `sunxu-web/required-components`: each declared `@sunxu-use` feature must be backed by the matching Sunxu Web or Ant Design component in the component's JSX.

The [component catalog](./component-catalog.json) supplies both the component finder and the page and feature contracts. See `docs/component-usage-policy.md` for the responsibilities and composition rules behind each scene.

## Flat config

The consuming app supplies its own file globs:

```js
import sunxuWeb from 'eslint-plugin-sunxu-web';

export default [
  {
    ...sunxuWeb.configs['components/recommended'],
    files: ['src/components/**/*.{ts,tsx}'],
  },
  {
    ...sunxuWeb.configs['screens/recommended'],
    files: ['src/pages/**/*.{ts,tsx}'],
  },
];
```

Configure the actual component and route paths. The component package does not enforce rules in a consuming app unless the app installs and loads this ESLint plugin. Enable the rules as errors in local lint and CI.

Consumers can also run `check-list-view-integration src` in their lint or CI command. The check follows local variables and named import aliases. Custom wrappers and dynamically generated JSX require review.

## Component markers

```tsx
/**
 * @sunxu-layer business
 * @sunxu-domain inventory-traceability
 * @sunxu-reason Presents lot traceability and record actions consistently; the host supplies records, authorization, and callbacks.
 */
export function InventoryBatchCard() {
  return <SectionCard title="Batch">...</SectionCard>;
}

/**
 * @sunxu-page list
 * @sunxu-layer business
 * @sunxu-domain inventory
 * @sunxu-reason Reuses the standard list for inventory queries and results.
 * @sunxu-use standard-list
 * @sunxu-use list-query
 */
export function InventoryListPage() {
  return <ProTableSun schema={inventoryListSchema} request={loadInventoryRows} />;
}
```

Use `page-filters` for conditions shared by several result areas, such as a `PageFilterBar`. Use `schema-form` for a record form composed with `SchemaForm`. The owning component declares each feature. A list route returns `ProTableSun` directly and passes its page title/actions through `pageHeader`; a former route-container toolbar goes through `pageToolbar`, while list-toolbar controls use `toolbarLeadingContent`. The shared component owns `ListScreenContainer`. `page-container` checks direct JSX roots and rejects duplicate list containers, while `required-components` checks component imports and JSX, including nested JSX callbacks.
