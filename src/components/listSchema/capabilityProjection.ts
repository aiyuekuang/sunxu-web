type SortDirection = 'ascend' | 'descend';

export type CapabilitySort = {
  fieldKey: string;
  sortKey?: string;
  direction: SortDirection;
  priority?: number;
};

type CapabilityColumnState = {
  fieldKey: string;
  visible?: boolean;
  order?: number;
  width?: number;
  fixed?: 'start' | 'end' | false;
};

type CapabilityField<Capabilities extends object> = {
  key: string;
  table?: {
    sortable?: false | 'local' | 'remote';
    visibleWhen?: (context: { capabilities?: Readonly<Capabilities> }) => boolean;
  };
};

export type CapabilitySchema<Capabilities extends object> = {
  fields: readonly CapabilityField<Capabilities>[];
  dynamicFieldSets?: readonly {
    fields: readonly CapabilityField<Capabilities>[];
  }[];
  table: {
    defaultSort?: readonly CapabilitySort[];
    sortMode?: 'single' | 'multiple';
  };
};

type CapabilitySnapshot = {
  schemaVersion: string | number;
  sort?: readonly CapabilitySort[];
  columns?: readonly CapabilityColumnState[];
};

export function isCapabilityVisible<Capabilities extends object>(
  visibleWhen: NonNullable<CapabilityField<Capabilities>['table']>['visibleWhen'],
  capabilities?: Readonly<Capabilities>,
): boolean {
  return visibleWhen === undefined || visibleWhen({ capabilities }) === true;
}

function normalizeSingleSort(
  sort: readonly CapabilitySort[],
  mode?: 'single' | 'multiple',
): readonly CapabilitySort[] {
  if (mode !== 'single' || sort.length === 0) return sort;
  const selected = sort.reduce((current, candidate) =>
    (candidate.priority ?? Number.NEGATIVE_INFINITY) >
    (current.priority ?? Number.NEGATIVE_INFINITY)
      ? candidate
      : current,
  );
  if (sort.length === 1 && selected.priority === undefined) return sort;
  return [{
    fieldKey: selected.fieldKey,
    ...(selected.sortKey ? { sortKey: selected.sortKey } : {}),
    direction: selected.direction,
  }];
}

function allFields<Capabilities extends object>(
  schema: CapabilitySchema<Capabilities>,
): readonly CapabilityField<Capabilities>[] {
  return [
    ...schema.fields,
    ...(schema.dynamicFieldSets ?? []).flatMap((set) => set.fields),
  ];
}

function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map((key) =>
      `${JSON.stringify(key)}:${stableSerialize(record[key])}`,
    ).join(',')}}`;
  }
  return JSON.stringify(value);
}

export function projectCapabilitySort<Capabilities extends object>(
  schema: CapabilitySchema<Capabilities>,
  sort: readonly CapabilitySort[],
  capabilities?: Readonly<Capabilities>,
): readonly CapabilitySort[] {
  const fields = allFields(schema);
  const byKey = new Map(fields.map((field) => [field.key, field]));
  const isAllowed = (item: CapabilitySort) => {
    const field = byKey.get(item.fieldKey);
    return Boolean(
      field?.table &&
      (field.table.sortable === 'local' || field.table.sortable === 'remote') &&
      isCapabilityVisible(field.table.visibleWhen, capabilities),
    );
  };
  const allowed = sort.filter(isAllowed);
  const next = allowed.length > 0 || sort.length === 0
    ? allowed
    : (schema.table.defaultSort ?? []).filter(isAllowed);
  return normalizeSingleSort(next, schema.table.sortMode);
}

export function resolveCapabilitySort<Capabilities extends object>(
  schema: CapabilitySchema<Capabilities>,
  requestedSort: readonly CapabilitySort[],
  capabilitiesKnown: boolean,
  capabilities?: Readonly<Capabilities>,
): {
  sort: readonly CapabilitySort[];
  pendingSort?: readonly CapabilitySort[];
} {
  if (capabilitiesKnown) {
    return { sort: projectCapabilitySort(schema, requestedSort, capabilities) };
  }

  const normalizedRequested = normalizeSingleSort(
    requestedSort,
    schema.table.sortMode,
  );
  const safeSort = projectCapabilitySort(schema, normalizedRequested);
  return {
    sort: safeSort,
    ...(stableSerialize(safeSort) !== stableSerialize(normalizedRequested)
      ? { pendingSort: normalizedRequested }
      : {}),
  };
}

function visibleFieldKeys<Capabilities extends object>(
  schema: CapabilitySchema<Capabilities>,
  capabilities?: Readonly<Capabilities>,
): Set<string> {
  return new Set(
    allFields(schema)
      .filter((field) =>
        field.table &&
        isCapabilityVisible(field.table.visibleWhen, capabilities),
      )
      .map((field) => field.key),
  );
}

export function projectCapabilitySnapshot<
  Snapshot extends CapabilitySnapshot,
  Capabilities extends object,
>(
  schema: CapabilitySchema<Capabilities>,
  snapshot: Snapshot,
  capabilities?: Readonly<Capabilities>,
): Snapshot {
  const projected = { ...snapshot };
  if (snapshot.columns) {
    const allowedKeys = visibleFieldKeys(schema, capabilities);
    projected.columns = snapshot.columns.filter((column) =>
      allowedKeys.has(column.fieldKey),
    ) as Snapshot['columns'];
  }
  if (snapshot.sort) {
    projected.sort = projectCapabilitySort(
      schema,
      snapshot.sort,
      capabilities,
    ) as Snapshot['sort'];
  }
  return projected;
}

export function capabilityProjectedColumnsEqual<
  Capabilities extends object,
>(
  schema: CapabilitySchema<Capabilities>,
  current: readonly CapabilityColumnState[],
  saved: readonly CapabilityColumnState[],
  capabilities?: Readonly<Capabilities>,
): boolean {
  const project = (columns: readonly CapabilityColumnState[]) =>
    projectCapabilitySnapshot(
      schema,
      { schemaVersion: 'projection', columns },
      capabilities,
    ).columns;
  return stableSerialize(project(current)) === stableSerialize(project(saved));
}
