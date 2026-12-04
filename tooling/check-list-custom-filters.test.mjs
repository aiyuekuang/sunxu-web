import assert from 'node:assert/strict';
import test from 'node:test';
import { findListCustomFilterViolations } from './check-list-custom-filters.mjs';

const check = (source) => findListCustomFilterViolations('fixture.tsx', source);

test('reports legacy list filters declared inline, as reusable fragments, and as overrides', () => {
  const findings = check([
    `// 中文注释`,
    `const filterField = { filter: { ['control']: ('custom' as const), rendererKey: 'date' } };`,
    'const shared = { control: `custom`, rendererKey: "department" } satisfies ListFieldFilterSchema<Filters>;',
    `const overridden = { filter: { ...registeredFilter, rendererProps: {} } };`,
  ].join('\n'));

  assert.deepEqual(findings.map(({ line }) => line), [2, 3, 4]);
  assert.ok(findings.every(({ message }) => message.includes('createListCustomFilter')));
});

test('reports legacy list renderer registries passed through a JSX prop or annotated variable', () => {
  const findings = check([
    `import { ProTableSun as Table } from 'sunxu-web';`,
    `const legacy = { filters: { date: renderDate } };`,
    `const selection = { important: true, ...legacy };`,
    `const view = <Table renderers={selection} />;`,
    `const typed = { filters: {} } satisfies ListRendererRegistry<Row, Values>;`,
    `const oldFilters: NonNullable<ListRendererRegistry<Row, Values>['filters']> = {};`,
    `const props = { renderers: { filters: anotherMap } };`,
    `const alternate = <Table {...props} />;`,
  ].join('\n'));

  assert.deepEqual(findings.map(({ line }) => line), [2, 5, 6, 7]);
});

test('allows typed bound filters, form fields, unrelated filter payloads, and other renderer sections', () => {
  assert.deepEqual(check(`
    const filter = createListCustomFilter(registry, { rendererKey: 'date', rendererProps: { label: '时间' } });
    const form = { fields: [{ name: 'signature', control: 'custom', rendererKey: 'signaturePad' }] };
    const formField = { control: 'custom', rendererKey: 'filters' } satisfies Omit<FormSchemaCustomField<Values>, 'name'>;
    const formProps = { schema: form, renderers: { filters: renderFormField } };
    const request = { filters: { active: true } };
    const renderers: ListRendererRegistry<Row, Values> = { cells: { status: renderStatus } };
    const view = <><SchemaForm {...formProps}/><ProTableSun schema={list} renderers={renderers} /></>;
  `), []);
});

test('reports syntax errors instead of silently skipping files', () => {
  assert.match(check('const = <')[0].message, /无法解析/);
});
