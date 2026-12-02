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

const keywordBlockSource = sourceBlock(componentSource, 'const keywordSchema =', 'const statusTabsRow =');
const appliedSummarySource = sourceBlock(componentSource, 'const appliedFiltersSummary =', 'const listToolbar = (');
const toolbarSource = sourceBlock(componentSource, '<div ref={toolbarRowRef} className="sxw-list-schema-workbench__result-toolbar">', 'const resultSummary =');
const headingSource = sourceBlock(toolbarSource, '<div ref={headingRef} className="sxw-list-schema-workbench__result-heading">', '</div>');
const drawerContentSource = sourceBlock(componentSource, '<div className="sxw-list-schema-workbench__drawer-content">', '</Drawer>');

test('keyword placement API is removed: there is exactly one list layout', () => {
  assert.doesNotMatch(schemaTypeSource, /placement\?: 'query' \| 'toolbar'/);
  assert.doesNotMatch(componentSource, /keywordPlacement/);
  assert.doesNotMatch(componentSource, /__query-controls/);
});

test('keyword always leads the toolbar row, with quick filters and drawer actions beside it', () => {
  assert.match(headingSource, /\{keywordSearch\}/);
  assert.match(headingSource, /\{quickFields\.map\(\(field\) => getLightFilterElement\(field\)\)\}/);
  assert.doesNotMatch(headingSource, /\{filterButton\}|\{lightResetButton\}/);
  assert.match(toolbarSource, /sxw-list-schema-workbench__query-actions/);
  assert.match(toolbarSource, /sxw-list-schema-workbench__toolbar-actions/);
  assert.equal((keywordBlockSource.match(/<ListKeywordSearch/g) ?? []).length, 1);
  assert.match(keywordBlockSource, /sxw-list-schema-workbench__keyword--toolbar/);
  assert.doesNotMatch(headingSource, /schema\.title|Typography\.Title/);
  assert.match(keywordBlockSource, /ariaLabel=\{keywordSchema\.ariaLabel\}/);
});

test('status tabs keep their own row directly above the single toolbar row', () => {
  assert.match(componentSource, /const statusTabsRow = statusScope \? \(/);
  assert.match(componentSource, /\{statusTabsRow\}/);
  assert.match(componentSource, /<div ref=\{toolbarRowRef\} className="sxw-list-schema-workbench__result-toolbar">/);
});

test('advanced filters keep the applied summary at the top of the drawer instead of the list toolbar', () => {
  assert.equal((componentSource.match(/appliedFiltersSummary/g) ?? []).length, 2);
  assert.match(drawerContentSource, /drawer-content">\s*\{appliedFiltersSummary\}/);
});

test('keyword still uses the shared enter, clear, and IME-safe submit path', () => {
  assert.equal((keywordBlockSource.match(/<ListKeywordSearch/g) ?? []).length, 1);
  assert.match(keywordBlockSource, /onSearch=\{\(value, event\) => \{[\s\S]*?isComposing[\s\S]*?submitLightQuery\(value\)/);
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
