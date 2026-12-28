import { ConfigProvider, theme, Tree, Typography } from 'antd';
import type { DataNode } from 'antd/es/tree';
import { useMemo } from 'react';
import { SunxuWebTokens } from '../../theme/tokens';
import { ListKeywordSearch } from '../ListKeywordSearch';
import type { FacetNode, FacetSchema } from '../listSchema.types';

type FlatFacetItem = {
  key: string;
  value: unknown;
  label: string;
};

type ListFacetTreeProps = {
  facet: FacetSchema;
  flatItems: readonly FlatFacetItem[];
  value: unknown;
  searchText: string;
  onSearchTextChange: (value: string) => void;
  onChange: (value: unknown) => void;
};

/**
 * Internal list-scoped hierarchy filter renderer.
 * ProTableSun owns the applied query and placement; this component owns tree
 * presentation, optional search, and mapping selected node keys back to values.
 */
export function ListFacetTree({
  facet,
  flatItems,
  value,
  searchText,
  onSearchTextChange,
  onChange,
}: ListFacetTreeProps) {
  const { token } = theme.useToken();
  const treeTheme = useMemo(() => ({
    components: {
      Tree: {
        indentSize: SunxuWebTokens.spacing.md,
        switcherSize: SunxuWebTokens.spacing.lg,
        nodeHoverBg: token.colorBgTextHover,
        nodeHoverColor: token.colorText,
        nodeSelectedBg: token.colorPrimaryBg,
        nodeSelectedColor: token.colorPrimary,
      },
    },
  }), [token]);
  const treeData = useMemo(
    () => filterFacetTreeData(facet.items, facet.searchable ? searchText : ''),
    [facet.items, facet.searchable, searchText],
  );
  const selectedKeys = facet.selection === 'multiple'
    ? flatItems
      .filter((item) => Array.isArray(value) && value.some((selectedValue) => Object.is(selectedValue, item.value)))
      .map((item) => item.key)
    : flatItems.filter((item) => Object.is(item.value, value)).map((item) => item.key);

  return (
    <div className="sxw-list-schema-workbench__facet-content">
      {facet.searchable ? (
        <ListKeywordSearch
          ariaLabel={`搜索${facet.ariaLabel}`}
          placeholder={`搜索${facet.label}`}
          size="small"
          value={searchText}
          onChange={(event) => onSearchTextChange(event.target.value)}
          onSearch={onSearchTextChange}
        />
      ) : null}
      <ConfigProvider theme={treeTheme}>
        <Tree
          aria-label={facet.ariaLabel}
          blockNode
          checkable={facet.selection === 'multiple'}
          className="sxw-list-schema-workbench__facet-tree"
          defaultExpandedKeys={[...(facet.defaultExpandedKeys ?? [])]}
          selectedKeys={facet.selection === 'multiple' ? undefined : selectedKeys}
          checkedKeys={facet.selection === 'multiple' ? selectedKeys : undefined}
          treeData={treeData}
          onSelect={(keys) => {
            if (facet.selection === 'multiple') return;
            const selected = flatItems.find((item) => item.key === keys[0]);
            onChange(selected?.value);
          }}
          onCheck={(keys) => {
            if (facet.selection !== 'multiple') return;
            const selectedKeys = Array.isArray(keys) ? keys : keys.checked;
            const values = flatItems
              .filter((item) => selectedKeys.includes(item.key))
              .map((item) => item.value);
            onChange(values);
          }}
        />
      </ConfigProvider>
    </div>
  );
}

function toFacetTreeData(items: readonly FacetNode[]): DataNode[] {
  return items.map((item) => ({
    key: item.key,
    title: toFacetTitle(item),
    disabled: item.disabled,
    children: item.children?.length ? toFacetTreeData(item.children) : undefined,
  }));
}

function filterFacetTreeData(items: readonly FacetNode[], searchText: string): DataNode[] {
  const normalizedSearch = searchText.trim().toLocaleLowerCase();
  if (!normalizedSearch) return toFacetTreeData(items);

  return items.flatMap((item) => {
    const matches = item.label.toLocaleLowerCase().includes(normalizedSearch);
    const children = matches
      ? toFacetTreeData(item.children ?? [])
      : filterFacetTreeData(item.children ?? [], normalizedSearch);
    if (!matches && !children.length) return [];
    return [{
      key: item.key,
      title: toFacetTitle(item),
      disabled: item.disabled,
      children: children.length ? children : undefined,
    }];
  });
}

function toFacetTitle(item: FacetNode) {
  return (
    <span className="sxw-list-schema-workbench__facet-title">
      <span className="sxw-list-schema-workbench__facet-label">{item.label}</span>
      {item.count !== undefined ? (
        <Typography.Text className="sxw-list-schema-workbench__facet-count" type="secondary">
          {item.count}
        </Typography.Text>
      ) : null}
    </span>
  );
}
