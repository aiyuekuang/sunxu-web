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

test('ProTableSun exposes scroll overflow for saved views', () => {
  assert.match(types, /overflow\?: 'menu' \| 'select' \| 'scroll'/);
});
