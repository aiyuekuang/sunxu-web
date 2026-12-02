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

test('all filter fields live in the drawer: quick fields never render inline', () => {
  // 单一形态：没有外显 quick 字段，没有 ListFilterBar 自适应外显系统
  assert.doesNotMatch(component, /quickFields|getLightFilterElement|visibleLightFilterKeys|ListFilterBar/);
  assert.match(component, /const advancedFields = queryFields;/);
  assert.match(component, /const drawerFields = advancedFields;/);
  assert.match(component, /const shouldShowDrawer = drawerFields\.length > 0;/);
});

test('the drawer entry is accessible and sits in the single toolbar row', () => {
  const filterButton = sourceBlock(component, 'const filterButton = shouldShowDrawer ?', 'const filteredDrawerFields =');
  const resultHeading = sourceBlock(component, '<div className="sxw-list-schema-workbench__result-heading">', '</div>');
  const drawer = sourceBlock(component, '<Drawer\n          title={<Space>', '</Drawer>');

  assert.match(component, /const filterDrawerActionLabel = '筛选条件';/);
  // 入口按钮带徽标计数与可读 aria-label，点击打开筛选抽屉
  assert.match(filterButton, /aria-label=\{`筛选\$\{activeDrawerFilterCount/);
  assert.match(filterButton, /已应用 \$\{activeDrawerFilterCount\} 项/);
  assert.match(filterButton, /setFilterOpen\(true\)/);
  // 漏斗入口与重置都固定在工具行
  assert.match(resultHeading, /\{filterButton\}/);
  assert.match(resultHeading, /\{lightResetButton\}/);
  assert.match(drawer, /<span>\{filterDrawerActionLabel\}<\/span>/);
  assert.match(drawer, /\{appliedFiltersSummary\}/);
  assert.match(drawer, /advancedGroupedFields\.length \? advancedGroupedFields\.map/);
});

test('status scope always renders as its own row and never hides inside the drawer', () => {
  assert.doesNotMatch(component, /statusScopeInDrawer|drawer-status-scope/);
  assert.match(component, /const statusTabsRow = statusScope \? \(/);
  assert.match(component, /\{statusTabsRow\}/);
});

test('fit measurement system is fully removed along with the inline quick row', () => {
  assert.doesNotMatch(component, /lightFilterBarRef|lightFilterMeasureRef|lightOverflowMeasureRef|lightResetMeasureRef|lightApplyMeasureRef|lightTriggerRefs/);
  assert.doesNotMatch(component, /visibleLightStatusScope|setVisibleLightStatusScope|syncVisibleFields|fitCandidates|visibleLightFilterKeys/);
});
