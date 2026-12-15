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
  assert.match(heading, /\{quickFields\.map\(\(field\) => getLightFilterElement\(field\)\)\}/);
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
  const toolbar = sourceBlock(component, '<div ref={toolbarRowRef} className="sxw-list-schema-workbench__result-toolbar">', '</div>\n');
  const actionsGroup = sourceBlock(component, 'className="sxw-list-schema-workbench__query-actions"', 'sxw-list-schema-workbench__toolbar-actions');

  assert.match(component, /const filterDrawerActionLabel = '筛选条件';/);
  assert.match(filterButton, /aria-label=\{`筛选\$\{activeDrawerFilterCount/);
  assert.match(filterButton, /已应用 \$\{activeDrawerFilterCount\} 项/);
  assert.match(filterButton, /onClick=\{openFilterDrawer\}/);
  assert.match(component, /const openFilterDrawer = useCallback\([\s\S]*?setFilterOpen\(true\)/);
  assert.match(filterButton, /ref=\{filterActionRef\}/);
  assert.match(actionsGroup, /\{filterButton\}/);
  assert.doesNotMatch(actionsGroup, /lightApplyButton/);
  assert.match(actionsGroup, /\{lightResetButton\}/);
  assert.doesNotMatch(component, /showLightApplyButton|查询筛选条件/);
  assert.doesNotMatch(schemaTypes, /applyMode\?: 'submit' \| 'change'/);
});

test('status scope stays directly accessible in the toolbar', () => {
  assert.doesNotMatch(component, /statusScopeInDrawer|drawer-status-scope/);
  assert.match(component, /const statusTabs = statusScope \? \(/);
  assert.match(component, /\{statusTabs\}/);
});

test('the light popover panel keeps its applied-value chip, dirty flag and quick submit path', () => {
  const lightElement = sourceBlock(component, 'const getLightFilterElement =', 'const getFilterElement =');

  assert.match(lightElement, /aria-label=\{`筛选\$\{label\}`\}/);
  assert.match(lightElement, /data-active=\{hasAppliedValue \? 'true' : undefined\}/);
  assert.match(lightElement, /data-dirty=\{dirty \? 'true' : undefined\}/);
  assert.match(lightElement, /submitFilterValues\(undefined, 'quick'\)/);
});

test('discarding unapplied values on quick popover dismissal is opt-in', () => {
  const lightElement = sourceBlock(component, 'const getLightFilterElement =', 'const getFilterElement =');
  const cancel = sourceBlock(lightElement, 'const cancel =', 'const apply =');
  const keyboard = sourceBlock(lightElement, 'onKeyDown={(event) => {', '}}');
  const visibility = sourceBlock(lightElement, 'onOpenChange={(nextOpen) => {', '}}');

  assert.match(schemaTypes, /quickFilterDismissal\?: 'preserve' \| 'discard'/);
  assert.match(lightElement, /const discardOnDismiss = schema\.query\?\.quickFilterDismissal === 'discard'/);
  assert.match(lightElement, /const discardDraft = \(\) => restoreFilterValues\(queryRef\.current\.applied\.values\)/);
  assert.match(cancel, /discardDraft\(\);\s*closeAndReturnFocus\(\);/);
  assert.match(keyboard, /if \(event\.key !== 'Escape'\) return;[\s\S]*?if \(discardOnDismiss\) discardDraft\(\);\s*closeAndReturnFocus\(\);/);
  assert.match(visibility, /else \{\s*if \(open && discardOnDismiss\) discardDraft\(\);\s*setOpenLightFilterKey/);
  assert.doesNotMatch(visibility, /closeAndReturnFocus|cancel\(\)/);
});
