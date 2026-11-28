type MutablePathContainer = Record<string, unknown> | unknown[];

export function normalizeFilterValues(value: unknown): unknown {
  if (value === null || value === undefined || value === '') return undefined;
  if (Array.isArray(value)) {
    if (value.length === 0) return undefined;
    const normalized = value.map((item) => normalizeFilterValues(item));
    return normalized.some((item) => item !== undefined) ? normalized : undefined;
  }
  if (typeof value !== 'object') return value;
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    const normalized = normalizeFilterValues(item);
    if (normalized !== undefined) output[key] = normalized;
  }
  return Object.keys(output).length ? output : undefined;
}

function isArrayIndex(value: string | number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function readPathPart(container: MutablePathContainer, part: string | number) {
  return (container as unknown as Record<string | number, unknown>)[part];
}

function writePathPart(container: MutablePathContainer, part: string | number, value: unknown) {
  (container as unknown as Record<string | number, unknown>)[part] = value;
}

/** Returns a new values root and never mutates a nested object from the previous query. */
export function withoutFilterValue(
  values: Readonly<Record<string, unknown>>,
  path: readonly (string | number)[],
): Record<string, unknown> {
  if (!path.length) return { ...values };
  function remove(container: MutablePathContainer, index: number): MutablePathContainer {
    const copy = Array.isArray(container) ? container.slice() : { ...container };
    const part = path[index];
    if (index === path.length - 1) writePathPart(copy, part, undefined);
    else {
      const child = readPathPart(container, part);
      if (child !== null && typeof child === 'object') {
        writePathPart(copy, part, remove(child as MutablePathContainer, index + 1));
      }
    }
    return copy;
  }
  return (normalizeFilterValues(remove(values as Record<string, unknown>, 0)) ?? {}) as Record<string, unknown>;
}

export function resetPagination<Pagination extends { mode: string }>(pagination: Pagination): Pagination {
  if (pagination.mode === 'offset') return { ...pagination, current: 1 } as Pagination;
  if (pagination.mode === 'cursor') {
    return {
      mode: 'cursor',
      pageSize: (pagination as Pagination & { pageSize: number }).pageSize,
    } as unknown as Pagination;
  }
  return pagination;
}

type QueryForScopeTransition = {
  applied: {
    values: Readonly<object>;
    scopes: Readonly<Record<string, unknown>>;
  };
  pagination: { mode: string };
};

export type ScopeTransition<Query extends QueryForScopeTransition = QueryForScopeTransition> = {
  query: Query;
  clearFilterKeys: readonly string[];
  clearFilterPaths: readonly (readonly (string | number)[])[];
};

/** Builds one query update for a scope change and any filters declared by primaryTabs. */
export function buildScopeTransition<Query extends QueryForScopeTransition>(
  current: Query,
  scopeKey: string,
  value: unknown,
  primaryTabs: { key: string; clearFilterKeys?: readonly string[] } | undefined,
  currentPrimaryTabValue: unknown,
  filterPaths: ReadonlyMap<string, readonly (string | number)[]>,
): ScopeTransition<Query> | undefined {
  const isPrimaryTabChange = primaryTabs?.key === scopeKey;
  if (isPrimaryTabChange && Object.is(currentPrimaryTabValue, value)) return undefined;

  const clearFilterKeys: string[] = [];
  const clearFilterPaths: (readonly (string | number)[])[] = [];
  let values = current.applied.values as Readonly<Record<string, unknown>>;
  if (isPrimaryTabChange) {
    for (const key of primaryTabs?.clearFilterKeys ?? []) {
      const path = filterPaths.get(key);
      if (!path || clearFilterKeys.includes(key)) continue;
      clearFilterKeys.push(key);
      clearFilterPaths.push(path);
      values = withoutFilterValue(values, path);
    }
  }

  const query = {
    ...current,
    applied: {
      ...current.applied,
      values,
      scopes: { ...current.applied.scopes, [scopeKey]: value },
    },
    pagination: resetPagination(current.pagination),
  } as unknown as Query;

  return { query, clearFilterKeys, clearFilterPaths };
}
