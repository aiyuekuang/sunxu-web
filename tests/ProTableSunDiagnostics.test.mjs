import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const component = readFileSync('src/components/listSchema/ProTableSun.tsx', 'utf8');
const types = readFileSync('src/components/listSchema.types.ts', 'utf8');

test('an explicitly hidden primary action is not reported as missing visibility', () => {
  assert.match(
    component,
    /actionAvailability\?\.\[schema\.toolbar\.primary\.actionKey\]\?\.visible == null/,
  );
});

test('saved views always use the shared scroll bar', () => {
  const schema = types.match(/export type SavedViewsSchema = \{([\s\S]*?)\n\};/);
  assert.ok(schema);
  assert.doesNotMatch(schema[1], /overflow|maxVisible/);
  assert.match(component, /<SavedViewBar/);

  const bar = readFileSync('src/components/SavedViewBar.tsx', 'utf8');
  assert.match(bar, /className="sxw-saved-view-bar__scroll-tabs"/);
  assert.match(bar, /onKeyDown=\{handleScrollTabsKeyDown\}/);
  assert.match(bar, /views\.map\(\(view\) =>/);
});
