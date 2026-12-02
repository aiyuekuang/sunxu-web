import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const componentSource = readFileSync('src/components/listSchema/ProTableSun.tsx', 'utf8');
const schemaTypeSource = readFileSync('src/components/listSchema.types.ts', 'utf8');
const keywordSource = readFileSync('src/components/ListKeywordSearch.tsx', 'utf8');
const styleSource = readFileSync('src/styles.css', 'utf8');

function sourceBlock(source, start, end) {
  const startIndex = source.indexOf(start);
  assert.notEqual(startIndex, -1, `missing source marker: ${start}`);
  const endIndex = source.indexOf(end, startIndex);
  assert.notEqual(endIndex, -1, `missing source end marker: ${end}`);
  return source.slice(startIndex, endIndex + end.length);
}

const placementSource = sourceBlock(componentSource, 'const keywordSchema =', 'const lightApplyButton =');
const queryControlsSource = sourceBlock(componentSource, '<div className="sxw-list-schema-workbench__query-controls">', '</div>');
const appliedSummarySource = sourceBlock(componentSource, 'const appliedFiltersSummary =', 'const listToolbar = (');
const toolbarSource = sourceBlock(componentSource, 'const listToolbar = (', 'const resultSummary =');
const resultHeadingSource = sourceBlock(toolbarSource, '<div className="sxw-list-schema-workbench__result-heading">', '</div>');
const drawerContentSource = sourceBlock(componentSource, '<div className="sxw-list-schema-workbench__drawer-content">', '</Drawer>');

test('keyword placement defaults to the existing query row and retains its configured mode', () => {
  assert.match(schemaTypeSource, /placement\?: 'query' \| 'toolbar'/);
  assert.match(placementSource, /keywordSchema\?\.placement \?\? 'query'/);
  assert.match(queryControlsSource, /\{keywordPlacement === 'query' \? keywordSearch : null\}/);
  assert.match(resultHeadingSource, /\{keywordPlacement === 'toolbar' \? keywordSearch : null\}/);
});

test('advanced filters keep the applied summary at the top of the drawer instead of the list toolbar', () => {
  // summary 只定义一次，也只在抽屉顶部渲染一次（工具栏不再重复挂载）
  assert.equal((componentSource.match(/appliedFiltersSummary/g) ?? []).length, 2);
  assert.match(drawerContentSource, /drawer-content">\s*\{appliedFiltersSummary\}/);
});

test('toolbar placement shows the single keyword control without a list title', () => {
  assert.equal((placementSource.match(/<ListKeywordSearch/g) ?? []).length, 1);
  assert.match(resultHeadingSource, /\{keywordPlacement === 'toolbar' \? keywordSearch : null\}/);
  assert.doesNotMatch(resultHeadingSource, /schema\.title|Typography\.Title/);
  assert.match(placementSource, /ariaLabel=\{keywordSchema\.ariaLabel\}/);
  assert.match(placementSource, /sxw-list-schema-workbench__keyword--toolbar/);
});

test('toolbar-only keyword hides the empty query row, while structured filters keep their row', () => {
  // query 行仅在有关键词或有筛选条时渲染，toolbar 模式不产生空行
  assert.match(toolbarSource, /\(keywordPlacement === 'query' && keywordSearch\) \|\| shouldRenderFilterBar/);
  assert.match(queryControlsSource, /\{shouldRenderFilterBar \? lightQueryBar : null\}/);
});

test('keyword still uses the shared enter, clear, and IME-safe submit path', () => {
  assert.equal((placementSource.match(/<ListKeywordSearch/g) ?? []).length, 1);
  assert.match(placementSource, /onSearch=\{\(value, event\) => \{[\s\S]*?isComposing[\s\S]*?submitLightQuery\(value\)[\s\S]*?submitKeyword\(value\)/);
  assert.match(keywordSource, /allowClear/);
  assert.match(keywordSource, /enterButton=/);
  assert.match(keywordSource, /onSearch=\{onSearch\}/);
});

test('the toolbar keyword reuses the existing narrow-container full-width rule', () => {
  const containerRuleStart = styleSource.lastIndexOf('@container sxw-crud-list (max-width: 767px)');
  assert.notEqual(containerRuleStart, -1);
  const containerRuleEnd = styleSource.indexOf('\n}', containerRuleStart);
  const narrowRule = styleSource.slice(containerRuleStart, containerRuleEnd);

  assert.match(narrowRule, /\.sxw-list-schema-workbench__keyword\s*\{[^}]*width:\s*100%;[^}]*min-width:\s*0;[^}]*flex:\s*1 1 100%;/s);
  assert.match(narrowRule, /\.sxw-list-schema-workbench__result-toolbar\s*\{[^}]*align-items:\s*flex-start;/s);
});

test('toolbar placement keeps a single naturally sized summary in the drawer and uses a toolbar fallback only without one', () => {
  assert.equal((componentSource.match(/className="sxw-list-schema-workbench__applied"/g) ?? []).length, 1);
  assert.match(appliedSummarySource, /activeFilters\.length \|\| query\.applied\.keyword/);
  assert.match(appliedSummarySource, /移除关键词：[\s\S]*?submitKeyword\(''\)/);
  assert.match(appliedSummarySource, /清空全部/);
  assert.match(drawerContentSource, /drawer-content">\s*\{appliedFiltersSummary\}/);

  const appliedStyle = sourceBlock(styleSource, '.sxw-list-schema-workbench__applied {', '}');
  assert.doesNotMatch(appliedStyle, /^\s*(?:height|min-height|max-height|position)\s*:/m);
});
