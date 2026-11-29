import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const component = readFileSync('src/components/listSchema/ProTableSun.tsx', 'utf8');

function sourceBlock(start, end) {
  const startIndex = component.indexOf(start);
  assert.notEqual(startIndex, -1, `missing source marker: ${start}`);
  const endIndex = component.indexOf(end, startIndex);
  assert.notEqual(endIndex, -1, `missing source end marker: ${end}`);
  return component.slice(startIndex, endIndex + end.length);
}

test('quick filter expansion is labeled separately and only expands inline quick fields', () => {
  const filterBar = sourceBlock('<FilterBar ariaLabel={schema.query.ariaLabel}', '</FilterBar>');
  const quickButton = sourceBlock(
    '<Button ref={quickExpandButtonRef}',
    '</Button>',
  );

  assert.match(filterBar, /quickExpandButtonRef/);
  assert.match(filterBar, /FilterOutlined/);
  assert.match(quickButton, /展开快捷筛选/);
  assert.match(quickButton, /setQuickExpanded\(true\)/);
  assert.match(component, /collapsedQuickFields\.map\(\(field\) => getFilterElement\(field, 'quick'\)\)/);
});

test('the drawer entry names its scope and opens the filter drawer', () => {
  const drawerButton = sourceBlock(
    '<Button\n                  icon={<FilterOutlined',
    '</Button>',
  );
  const drawer = sourceBlock('<Drawer\n          title={<Space>', '</Drawer>');

  assert.match(component, /const filterDrawerActionLabel = useFilterSearch \? '全部筛选' : '高级筛选';/);
  assert.match(drawerButton, /\{filterDrawerActionLabel\}/);
  assert.match(drawerButton, /aria-label=\{`\$\{filterDrawerActionLabel\}/);
  assert.match(drawerButton, /setFilterOpen\(true\)/);
  assert.match(drawer, /<span>\{filterDrawerActionLabel\}<\/span>/);
  assert.match(drawer, /advancedGroupedFields\.map/);
});
