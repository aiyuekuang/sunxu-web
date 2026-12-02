import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8');

test('actionColumn exposes schema-driven create action column backed by RowActions', async () => {
  const source = await read('src/business/table/actionColumn.tsx');

  assert.match(source, /export const TABLE_ROW_ACTION_COLUMN_WIDTH = 48/);
  assert.match(source, /export interface TableActionDef</);
  assert.match(source, /export function createActionColumn</);
  assert.match(source, /export function resolveTableRowEditAction/);
  // 权限结果统一来自宿主注入的 BusinessUiProvider，不再依赖宿主 useAccess。
  assert.match(source, /useHostPermissionChecker/);
  assert.doesNotMatch(source, /useAccess/);
  // 动作列渲染统一三点菜单。
  assert.match(source, /<RowActions actions=\{actions\} \/>/);
  // 列宽固定、固定右侧、不参与搜索与排序。
  assert.match(source, /width,\s*\n\s*minConstraints: width/);
  assert.match(source, /valueType: 'option'/);
  assert.match(source, /search: false/);
  // 元数据符号必须可枚举，列包装后紧凑模式才不会二次套菜单。
  assert.match(source, /enumerable: true/);
});

test('DetailTable supports declarative rowActions schema', async () => {
  const source = await read('src/business/domains/documents/DetailTable.tsx');

  assert.match(source, /rowActions\?: \(record: T\) => TableActionDef<T>\[\]/);
  assert.match(source, /import \{\s*\n?\s*createActionColumn,/);
  assert.match(
    source,
    /rowActions\s*\n\s*\?\s*\[\s*\n?\s*\.\.\.\(baseColumns \?\? \[\]\),\s*\n?\s*createActionColumn<T>\(rowActions\),/,
  );
});

test('TabsPanel forwards rowActions to DetailTable', async () => {
  const source = await read('src/business/domains/shared/TabsPanel.tsx');

  assert.match(source, /rowActions\?: \(record: T\) => TableActionDef<T>\[\]/);
  assert.match(source, /rowActions=\{/);
});

test('business entry exposes the action column module', async () => {
  const root = await read('src/business/index.ts');
  assert.match(root, /export \* from '\.\/table\/actionColumn'/);
});
