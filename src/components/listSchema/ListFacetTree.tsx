import { ConfigProvider, theme, Tooltip, Tree, Typography } from 'antd';
import type { DataNode } from 'antd/es/tree';
import { useEffect, useMemo, useState } from 'react';
import type { Key } from 'react';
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
        switcherSize: SunxuWebTokens.spacing.base,
        paddingXS: SunxuWebTokens.spacing.xs,
        nodeHoverBg: token.colorBgTextHover,
        nodeHoverColor: token.colorText,
        nodeSelectedBg: token.colorPrimaryBg,
        nodeSelectedColor: token.colorPrimary,
      },
    },
  }), [token]);
  const normalizedSearch = facet.searchable ? searchText.trim().toLocaleLowerCase() : '';
  const treeData = useMemo(
    () => filterFacetTreeData(facet.items, normalizedSearch),
    [facet.items, normalizedSearch],
  );
  const [expansionOverrides, setExpansionOverrides] = useState<Map<Key, boolean>>(() => new Map());
  const expandedKeys = useMemo(() => {
    const keys = new Set(getInitialExpandedKeys(facet.items, facet.defaultExpandedKeys ?? []));
    for (const [key, expanded] of expansionOverrides) {
      if (expanded) keys.add(key);
      else keys.delete(key);
    }
    return [...keys];
  }, [facet.items, facet.defaultExpandedKeys, expansionOverrides]);
  const [searchExpansion, setSearchExpansion] = useState<{ search: string; keys: Key[] } | null>(null);
  useEffect(() => setSearchExpansion(null), [normalizedSearch]);
  const matchingExpandedKeys = useMemo(() => getExpandableKeys(treeData), [treeData]);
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
          autoExpandParent={false}
          checkable={facet.selection === 'multiple'}
          className="sxw-list-schema-workbench__facet-tree"
          expandedKeys={normalizedSearch
            ? searchExpansion?.search === normalizedSearch ? searchExpansion.keys : matchingExpandedKeys
            : expandedKeys}
          selectedKeys={facet.selection === 'multiple' ? undefined : selectedKeys}
          checkedKeys={facet.selection === 'multiple' ? selectedKeys : undefined}
          treeData={treeData}
          onExpand={(keys) => {
            if (normalizedSearch) {
              setSearchExpansion({ search: normalizedSearch, keys });
            } else {
              const previous = new Set(expandedKeys);
              const next = new Set(keys);
              setExpansionOverrides((overrides) => {
                const updated = new Map(overrides);
                for (const key of previous) {
                  if (!next.has(key)) updated.set(key, false);
                }
                for (const key of next) {
                  if (!previous.has(key)) updated.set(key, true);
                }
                return updated;
              });
            }
          }}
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
    'aria-label': item.description ? `${item.label}，${item.description}` : undefined,
    disabled: item.disabled,
    selectable: item.selectable,
    children: item.children?.length ? toFacetTreeData(item.children) : undefined,
  }));
}

function filterFacetTreeData(items: readonly FacetNode[], searchText: string): DataNode[] {
  const normalizedSearch = searchText.trim().toLocaleLowerCase();
  if (!normalizedSearch) return toFacetTreeData(items);

  return items.flatMap((item) => {
    const matches = item.label.toLocaleLowerCase().includes(normalizedSearch)
      || Boolean(item.searchText?.toLocaleLowerCase().includes(normalizedSearch));
    const children = matches
      ? toFacetTreeData(item.children ?? [])
      : filterFacetTreeData(item.children ?? [], normalizedSearch);
    if (!matches && !children.length) return [];
    return [{
      key: item.key,
      title: toFacetTitle(item),
      'aria-label': item.description ? `${item.label}，${item.description}` : undefined,
      disabled: item.disabled,
      selectable: item.selectable,
      children: children.length ? children : undefined,
    }];
  });
}

function toFacetTitle(item: FacetNode) {
  const title = (
    <span className="sxw-list-schema-workbench__facet-title">
      <span className="sxw-list-schema-workbench__facet-label">{item.label}</span>
      {item.count !== undefined ? (
        <Typography.Text className="sxw-list-schema-workbench__facet-count" type="secondary">
          {item.count}
        </Typography.Text>
      ) : null}
    </span>
  );
  return item.description
    ? <Tooltip title={item.description} trigger="hover">{title}</Tooltip>
    : title;
}

function getExpandableKeys(items: DataNode[]): Key[] {
  return items.flatMap((item) => item.children?.length
    ? [item.key, ...getExpandableKeys(item.children)]
    : []);
}

function getInitialExpandedKeys(items: readonly FacetNode[], keys: readonly string[]): Key[] {
  const expanded = new Set<Key>(keys);
  function visit(nodes: readonly FacetNode[]): boolean {
    let hasExpandedNode = false;
    for (const node of nodes) {
      const childExpanded = visit(node.children ?? []);
      if (childExpanded) expanded.add(node.key);
      if (childExpanded || expanded.has(node.key)) hasExpandedNode = true;
    }
    return hasExpandedNode;
  }
  visit(items);
  return [...expanded];
}
