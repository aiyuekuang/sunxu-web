import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { buildScopeTransition } = await import('../src/components/listSchema/queryTransitions.ts');
const component = readFileSync('src/components/listSchema/ProTableSun.tsx', 'utf8');

const categoryPaths = new Map([
  ['categoryId', ['categoryId']],
  ['nestedCategory', ['criteria', 'category']],
]);

function currentQuery(pagination = { mode: 'offset', current: 4, pageSize: 20 }) {
  return {
    applied: {
      values: {
        categoryId: 'leaf-7',
        status: 'enabled',
        criteria: { category: 'raw', material: '304' },
      },
      keyword: 'bearing',
      fixedContext: { tenantId: 'tenant-a' },
      scopes: { baseType: 'raw', statusScope: 'enabled' },
      sort: [{ fieldKey: 'updatedAt', direction: 'descend' }],
    },
    pagination,
  };
}

test('toolbar primary tabs lead the actions and are omitted from the default scope row', () => {
  const actions = component.slice(component.indexOf('const toolbarActions = ('), component.indexOf('const facet = schema.scopes?.facet;', component.indexOf('const toolbarActions = (')));
  const toolbar = component.slice(component.indexOf('const listToolbar = ('), component.indexOf('const resultSummary ='));

  assert.match(component, /const primaryTabsInToolbar = primaryScope\?\.placement === 'toolbar';/);
  assert.match(component, /const primaryTabs = primaryScope \? \(\s*<StatusTabs/);
  assert.match(actions, /\{primaryTabsInToolbar \? \([\s\S]*?\{primaryTabs\}[\s\S]*?\{props\.toolbarLeadingContent[\s\S]*?renderToolbarAction\(schema\.toolbar\.primary[\s\S]*?renderExportAction\(\)/);
  assert.match(toolbar, /primaryTabs && !primaryTabsInToolbar/);
  assert.match(toolbar, /__scope-row">\s*\{primaryTabsInToolbar \? null : primaryTabs\}/);
});

test('primary tab change clears its configured field in the same query and resets offset pagination', () => {
  const previous = currentQuery();
  const transition = buildScopeTransition(
    previous,
    'baseType',
    'finished',
    { key: 'baseType', clearFilterKeys: ['categoryId'] },
    'raw',
    categoryPaths,
  );

  assert.ok(transition);
  assert.deepEqual(transition.query.applied.values, {
    status: 'enabled',
    criteria: { category: 'raw', material: '304' },
  });
  assert.deepEqual(transition.query.applied.scopes, { baseType: 'finished', statusScope: 'enabled' });
  assert.deepEqual(transition.query.pagination, { mode: 'offset', current: 1, pageSize: 20 });
  assert.equal(transition.query.applied.keyword, 'bearing');
  assert.deepEqual(transition.query.applied.fixedContext, { tenantId: 'tenant-a' });
  assert.deepEqual(transition.query.applied.sort, [{ fieldKey: 'updatedAt', direction: 'descend' }]);
  assert.deepEqual(transition.clearFilterKeys, ['categoryId']);
  assert.deepEqual(transition.clearFilterPaths, [['categoryId']]);
  assert.equal(previous.applied.values.categoryId, 'leaf-7', 'the source query must remain immutable');
});

test('nested configured filter removal preserves sibling values under the same path', () => {
  const transition = buildScopeTransition(
    currentQuery(),
    'baseType',
    'semi',
    { key: 'baseType', clearFilterKeys: ['nestedCategory'] },
    'raw',
    categoryPaths,
  );

  assert.ok(transition);
  assert.deepEqual(transition.query.applied.values.criteria, { material: '304' });
  assert.equal(transition.query.applied.values.categoryId, 'leaf-7');
});

test('re-clicking the active primary tab is a no-op, including its configured default', () => {
  const previous = currentQuery();
  const explicit = buildScopeTransition(
    previous,
    'baseType',
    'raw',
    { key: 'baseType', clearFilterKeys: ['categoryId'] },
    'raw',
    categoryPaths,
  );
  const defaulted = buildScopeTransition(
    { ...previous, applied: { ...previous.applied, scopes: { statusScope: 'enabled' } } },
    'baseType',
    'all',
    { key: 'baseType', clearFilterKeys: ['categoryId'] },
    'all',
    categoryPaths,
  );

  assert.equal(explicit, undefined);
  assert.equal(defaulted, undefined);
});

test('status scope changes do not clear primary-tab fields and cursor reset preserves page size', () => {
  const transition = buildScopeTransition(
    currentQuery({ mode: 'cursor', cursor: 'cursor-4', direction: 'next', pageSize: 50 }),
    'statusScope',
    'disabled',
    { key: 'baseType', clearFilterKeys: ['categoryId'] },
    'raw',
    categoryPaths,
  );

  assert.ok(transition);
  assert.equal(transition.query.applied.values.categoryId, 'leaf-7');
  assert.deepEqual(transition.query.pagination, { mode: 'cursor', pageSize: 50 });
  assert.deepEqual(transition.clearFilterPaths, []);
});

test('scope click dispatches one query commit and form cleanup is carried through cursor success', () => {
  const handler = component.slice(
    component.indexOf('const onScopeChange = useCallback'),
    component.indexOf('const submitKeyword =', component.indexOf('const onScopeChange = useCallback')),
  );
  const commit = component.slice(
    component.indexOf('const commitQuery = useCallback'),
    component.indexOf('useEffect(() => {', component.indexOf('const commitQuery = useCallback')),
  );

  assert.equal((handler.match(/commitQuery\(/g) ?? []).length, 1);
  assert.doesNotMatch(handler, /onQueryChange/);
  assert.match(handler, /scopeTransitionFor\(current, key, value\)/);
  assert.match(handler, /submitQuickFilterValues\(undefined, \{ key, value \}\);\s*return;/);
  assert.match(handler, /commitQuery\(transition\.query, 'scope', .*transition\)/);
  assert.match(commit, /viewSignal,\s*transitionEffects,/);
  assert.match(commit, /form\.setFieldValue\(path as any, undefined\)/);
  assert.ok(
    commit.indexOf('if (outcome.status !== \'success\') return false;') < commit.indexOf('form.setFieldValue(path as any, undefined)'),
    'cursor request failure must return before clearing the filter draft',
  );
  assert.equal((commit.match(/onQueryChange\?\.\(next, source\)/g) ?? []).length, 1);
  assert.equal((component.match(/buildScopeTransition\(/g) ?? []).length, 1);
  assert.doesNotMatch(component.slice(component.indexOf('function resolveInitialQuery'), component.indexOf('function resolveColumnPreferences')), /buildScopeTransition|clearFilterKeys/);
});
