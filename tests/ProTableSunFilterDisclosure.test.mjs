import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const component = readFileSync('src/components/listSchema/ProTableSun.tsx', 'utf8');

function sourceBlock(source, start, end) {
  const startIndex = source.indexOf(start);
  assert.notEqual(startIndex, -1, `missing source marker: ${start}`);
  const endIndex = source.indexOf(end, startIndex);
  assert.notEqual(endIndex, -1, `missing source end marker: ${end}`);
  return source.slice(startIndex, endIndex + end.length);
}

test('quick filters use the responsive field set without expansion controls', () => {
  const lightQueryBar = sourceBlock(component, 'const lightQueryBar =', 'const shouldRenderFilterBar =');
  const filters = sourceBlock(lightQueryBar, 'filters={(', 'actions={(');

  assert.match(lightQueryBar, /<ListFilterBar/);
  // 快筛字段来自响应式 quickFields（状态域 tabs 优先），不再注册展开/收起控件
  assert.match(filters, /quickFields\.map\(\(field\) => getLightFilterElement\(field\)\)/);
  assert.doesNotMatch(component, /quickExpandButtonRef|collapsedQuickFields/);
  // 筛选条挂载跟随 schema.query，与工具栏渲染共用同一开关
  assert.match(component, /const shouldRenderFilterBar = Boolean\(schema\.query\)/);
});

test('the drawer entry is accessible and follows the saved-view or query toolbar', () => {
  const filterButton = sourceBlock(component, 'const filterButton = shouldShowDrawer ?', 'const filteredDrawerFields =');
  const drawer = sourceBlock(component, '<Drawer\n          title={<Space>', '</Drawer>');

  assert.match(component, /const filterDrawerActionLabel = '筛选条件';/);
  // 入口按钮带徽标计数与可读 aria-label，点击打开筛选抽屉
  assert.match(filterButton, /aria-label=\{`筛选\$\{activeDrawerFilterCount/);
  assert.match(filterButton, /已应用 \$\{activeDrawerFilterCount\} 项/);
  assert.match(filterButton, /setFilterOpen\(true\)/);
  assert.match(drawer, /<span>\{filterDrawerActionLabel\}<\/span>/);
  assert.match(drawer, /\{appliedFiltersSummary\}/);
  assert.match(drawer, /advancedGroupedFields\.length \? advancedGroupedFields\.map/);
});
