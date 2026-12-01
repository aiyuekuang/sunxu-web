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

test('quick filters use the responsive field set without expansion controls', () => {
  const filterBar = sourceBlock('<ListFilterBar', 'keyword={keywordPlacement');
  const lightFilterBar = sourceBlock('const lightQueryBar =', 'const shouldRenderFilterBar =');

  assert.match(filterBar, /fields=\{quickFields\}/);
  assert.match(filterBar, /getFilterElement\(field, 'quick'\)/);
  assert.match(lightFilterBar, /<ListQuickFilterBar/);
  assert.match(lightFilterBar, /quickFields\.map\(\(field\) => getLightFilterElement\(field\)\)/);
  assert.match(lightFilterBar, /\{filterButton\}/);
  assert.doesNotMatch(component, /quickExpandButtonRef|collapsedQuickFields/);
});

test('the drawer entry is accessible and follows the saved-view or query toolbar', () => {
  const filterButton = sourceBlock('const filterButton = shouldShowDrawer ?', 'const filteredDrawerFields =');
  const drawer = sourceBlock('<Drawer\n          title={<Space>', '</Drawer>');

  assert.match(component, /const filterDrawerActionLabel = lightFilterPresentation \? '筛选条件' : useFilterSearch \? '全部筛选' : '高级筛选';/);
  assert.match(filterButton, /title=\{!lightFilterPresentation && viewportWidth >= 576 \? filterDrawerActionLabel : undefined\}/);
  assert.match(filterButton, /aria-label=\{`\$\{lightFilterPresentation \? '筛选' : filterDrawerActionLabel\}/);
  assert.match(filterButton, /setFilterOpen\(true\)/);
  assert.match(component, /!hasSavedViews \? filterButton : null/);
  assert.match(drawer, /<span>\{filterDrawerActionLabel\}<\/span>/);
  assert.match(drawer, /advancedGroupedFields\.map/);
});
