import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const component = readFileSync('src/components/listSchema/ProTableSun.tsx', 'utf8');
const schemaTypes = readFileSync('src/components/listSchema.types.ts', 'utf8');

function sourceBlock(source, start, end) {
  const startIndex = source.indexOf(start);
  assert.notEqual(startIndex, -1, `missing source marker: ${start}`);
  const endIndex = source.indexOf(end, startIndex);
  assert.notEqual(endIndex, -1, `missing source end marker: ${end}`);
  return source.slice(startIndex, endIndex + end.length);
}

test('high-priority quick fields render inline with responsive fitting', () => {
  const heading = sourceBlock(component, '<div ref={headingRef} className="sxw-list-schema-workbench__result-heading">', '</div>');

  assert.match(component, /const quickCandidates = queryFields\.filter\(\(field\) => \(field\.filter\?\.surface \?\? 'quick'\) !== 'advanced'\)/);
  assert.match(component, /frequencyRank\[left\.filter\?\.frequency \?\? 'medium'\]/);
  assert.match(component, /const quickFields = lightQuickCandidates\.filter\(\(field\) => stableVisibleLightKeys\.has\(field\.key\)\)/);
  assert.match(heading, /\{quickFields\.map\(\(field\) => getFilterElement\(field, 'quick'\)\)\}/);
  assert.match(component, /const advancedFields = queryFields\.filter\(\(field\) => !selectedQuickKeys\.has\(field\.key\)\)/);
});

test('quick field fitting greedily fills the remaining toolbar width by real control size', () => {
  assert.match(component, /const fitQuickFields = \(force = false\) => \{/);
  assert.match(component, /const rowWidth = row\.getBoundingClientRect\(\)\.width/);
  assert.match(component, /toolbarActionsRef\.current\?\.getBoundingClientRect\(\)\.width/);
  assert.match(component, /const controlWidth = field\.filter\?\.control === 'dateRange' \? 240 : 220;/);
  assert.match(component, /if \(used \+ controlWidth > available\) break;/);
  assert.match(component, /new ResizeObserver\(scheduleFit\)/);
  assert.match(component, /toolbarRowRef/);
});

test('rendered wrapping feeds back into the fit so the row never shows orphan fields', () => {
  assert.match(component, /const headingRef = useRef<HTMLDivElement>\(null\);/);
  assert.match(component, /heading\.getBoundingClientRect\(\)\.height > 48/);
  assert.match(component, /fitShrinkBiasRef\.current \+= 240;/);
  assert.match(component, /const layout = `\$\{rowWidth\}\|\$\{statusWidth\}`;/);
  assert.match(component, /if \(layout !== lastFitLayoutRef\.current\) \{[\s\S]*?fitShrinkBiasRef\.current = 0;/);
  assert.match(component, /selectionState\.selectedRowKeys\.length === 0/);
  assert.match(component, /visibleLightFilterKeys,$/m);
});

test('fit work is throttled to one pass per frame and skips when inputs are unchanged', () => {
  assert.match(component, /const scheduleFit = \(\) => \{/);
  assert.match(component, /frame = window\.requestAnimationFrame\(\(\) => \{/);
  assert.match(component, /if \(frame\) window\.cancelAnimationFrame\(frame\);/);
  assert.match(component, /const fitSignature = \[lightCandidateSignature, layout, keywordWidth/);
  assert.match(component, /observer\?\.observe\(statusTabsControl\)/);
  assert.match(component, /else if \(!force && fitSignature === lastFitSignatureRef\.current\) \{/);
  assert.match(component, /current\.join\('\\u0000'\) === fitted\.join\('\\u0000'\) \? current : fitted/);
});

test('the drawer entry and reset sit in their own right-aligned query-actions group', () => {
  const filterButton = sourceBlock(component, 'const filterButton = shouldShowDrawer ?', 'const filteredDrawerFields =');
  const actionsGroup = sourceBlock(component, 'className="sxw-list-schema-workbench__query-actions"', 'sxw-list-schema-workbench__toolbar-actions');

  assert.match(component, /const filterDrawerActionLabel = '筛选条件';/);
  assert.match(filterButton, /aria-label=\{`筛选\$\{activeDrawerFilterCount/);
  assert.match(filterButton, /已应用 \$\{activeDrawerFilterCount\} 项/);
  assert.match(filterButton, /onClick=\{openFilterDrawer\}/);
  assert.match(component, /const openFilterDrawer = useCallback\([\s\S]*?setFilterOpen\(true\)/);
  assert.match(filterButton, /ref=\{filterActionRef\}/);
  assert.match(actionsGroup, /\{filterButton\}/);
  assert.doesNotMatch(actionsGroup, /lightApplyButton|查询/);
  assert.match(actionsGroup, /\{lightResetButton\}/);
  assert.doesNotMatch(component, /showLightApplyButton|查询筛选条件/);
  assert.doesNotMatch(schemaTypes, /\bapplyMode\b/);
});

test('status scope stays directly accessible in the toolbar', () => {
  assert.doesNotMatch(component, /statusScopeInDrawer|drawer-status-scope/);
  assert.match(component, /const statusTabs = statusScope \? \(/);
  assert.match(component, /\{statusTabs\}/);
});

test('quick fields render accessible controls and submit their edits automatically', () => {
  const control = sourceBlock(component, 'const getFilterElement =', 'const advancedGroupedFields =');
  const change = sourceBlock(component, 'const onFilterValuesChange =', 'const scopeTransitionFor =');

  assert.match(control, /ariaLabel=\{placement === 'quick' \? label : undefined\}/);
  assert.match(change, /changedQuickField && queryInteractionsEnabled && !filterOpen/);
  assert.match(change, /submitQuickFilterValuesRef\.current\(\);\s*}, 300\)/);
});

test('drawer edits remain pending until applied and are discarded on dismissal', () => {
  const close = sourceBlock(component, 'const closeFilterDrawer =', 'const getDependentFilterPaths =');
  const drawer = sourceBlock(component, 'className="sxw-list-schema-workbench__filter-drawer"', '</Drawer>');
  assert.match(close, /restoreFilterValues\(queryRef\.current\.applied\.values\)/);
  assert.match(drawer, /onClose=\{closeFilterDrawer\}/);
  assert.match(drawer, /onClick=\{closeFilterDrawer\}/);
  assert.match(drawer, /resetQuery\(undefined, 'draft'\)/);
  assert.match(drawer, /submitFilterValues\(undefined, 'advanced'\)/);
});
