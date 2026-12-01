import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const component = readFileSync('src/components/listSchema/ProTableSun.tsx', 'utf8');
const types = readFileSync('src/components/listSchema.types.ts', 'utf8');

function sourceBlock(source, start, end) {
  const startIndex = source.indexOf(start);
  assert.notEqual(startIndex, -1, `missing source marker: ${start}`);
  const endIndex = source.indexOf(end, startIndex);
  assert.notEqual(endIndex, -1, `missing source end marker: ${end}`);
  return source.slice(startIndex, endIndex + end.length);
}

test('clear-all keeps required query context in the query and visible summary', () => {
  const resetQuery = sourceBlock(component, 'const resetQuery = useCallback', 'const handleRefresh =');
  const summary = sourceBlock(component, 'const appliedFiltersSummary =', 'const listToolbar = (');

  assert.match(types, /clearable\?: boolean/);
  assert.match(resetQuery, /field\.filter\?\.clearable !== false/);
  assert.match(resetQuery, /getPathValue\(current\.applied\.values, path\) \?\? getPathValue\(initialValues, path\)/);
  assert.match(summary, /closable=\{clearable \?/);
  assert.match(summary, /清空其他筛选/);
  assert.match(summary, /activeFilters\.some\(\(\{ field \}\) => field\.filter\?\.clearable !== false\)/);
});
