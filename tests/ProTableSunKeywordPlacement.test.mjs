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

const placementSource = sourceBlock(componentSource, 'const keywordSchema =', 'const listToolbar = (');
const toolbarSource = sourceBlock(componentSource, 'const listToolbar = (', 'const resultSummary =');
const filterBarSource = sourceBlock(toolbarSource, '{schema.query && shouldRenderFilterBar ?', '</FilterBar>');
const resultHeadingSource = sourceBlock(toolbarSource, '<div className="sxw-list-schema-workbench__result-heading">', '</div>');

test('keyword placement defaults to the existing query row and retains its configured mode', () => {
  assert.match(schemaTypeSource, /placement\?: 'query' \| 'toolbar'/);
  assert.match(placementSource, /keywordSchema\?\.placement \?\? 'query'/);
  assert.match(placementSource, /keywordPlacement === 'toolbar' \? 'expanded' : keywordSchema\.mode \?\? 'expanded'/);
  assert.match(filterBarSource, /\{keywordPlacement === 'query' \? keywordSearch : null\}/);
  assert.doesNotMatch(filterBarSource, /keywordPlacement === 'toolbar' \? keywordSearch/);
});

test('toolbar placement shows the same single keyword control at the result-heading start', () => {
  assert.equal((componentSource.match(/<ListKeywordSearch/g) ?? []).length, 1);
  assert.match(resultHeadingSource, /\{keywordPlacement === 'toolbar' \? keywordSearch : null\}/);
  assert.ok(resultHeadingSource.indexOf('keywordSearch') < resultHeadingSource.indexOf('schema.title'));
  assert.match(placementSource, /ariaLabel=\{keywordSchema\.ariaLabel\}/);
  assert.match(placementSource, /className=\{\[[\s\S]*?sxw-list-schema-workbench__keyword--toolbar/);
});

test('toolbar-only keyword hides the empty query row, while structured filters keep their row', () => {
  assert.match(placementSource, /schema\.query && \(keywordPlacement !== 'toolbar' \|\| schema\.query\.fields\.length > 0\)/);
  assert.match(toolbarSource, /schema\.query && shouldRenderFilterBar/);
  assert.match(filterBarSource, /landmark=\{keywordPlacement === 'toolbar' \|\| !schema\.query\.keyword\}/);
});

test('keyword still uses the shared enter, clear, and IME-safe submit path', () => {
  assert.equal((componentSource.match(/<ListKeywordSearch/g) ?? []).length, 1);
  assert.match(componentSource, /onSearch=\{\(value, event\) => \{[\s\S]*?isComposing[\s\S]*?submitKeyword\(value\)/);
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
