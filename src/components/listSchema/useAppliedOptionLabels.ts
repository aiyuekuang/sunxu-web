import { useEffect, useMemo, useState } from 'react';
import type { ListOption, ListOptionLabelResolver, ListOptionSource, ListQueryScalar } from '../listSchema.types';
import { stableSerialize } from './utils';

type AppliedOptionField = {
  field: { key: string; filter?: { optionSourceKey?: string } };
  value: unknown;
};

type LabelResult<Values extends object> = {
  signature: string;
  source?: ListOptionSource<Values>;
  resolver?: ListOptionLabelResolver<Values>;
  status: 'success' | 'error';
  options: readonly ListOption[];
};

export type AppliedOptionLabelState = {
  status: 'loading' | 'success' | 'error' | 'unavailable';
  options: readonly ListOption[];
};

export function findListOption(options: readonly ListOption[], value: unknown): ListOption | undefined {
  for (const option of options) {
    if (Object.is(option.value, value)) return option;
    const child = findListOption(option.children ?? [], value);
    if (child) return child;
  }
  return undefined;
}

function isScalar(value: unknown): value is ListQueryScalar {
  return typeof value === 'string' || typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value));
}

async function loadSelectedOptions<Values extends object>(
  source: ListOptionSource<Values>,
  context: Parameters<ListOptionSource<Values>>[0],
  selectedValues: readonly ListQueryScalar[],
): Promise<readonly ListOption[]> {
  const found: ListOption[] = [];
  const cursors = new Set<string>();
  let cursor: string | undefined;
  do {
    if (context.signal.aborted) return [];
    const page = await source({ ...context, cursor });
    for (const value of selectedValues) {
      if (findListOption(found, value)) continue;
      const option = findListOption(page.items, value);
      if (option) found.push({ ...option, children: undefined });
    }
    if (selectedValues.every((value) => findListOption(found, value))) break;
    cursor = page.nextCursor;
    if (cursor && cursors.has(cursor)) throw new Error('候选项分页游标重复');
    if (cursor) cursors.add(cursor);
  } while (cursor);
  return found;
}

/** Resolve applied values even when their filter control is hidden or has never been opened. */
export function useAppliedOptionLabels<Values extends object>(
  fields: readonly AppliedOptionField[],
  values: Readonly<Values>,
  fixedContext: Readonly<Record<string, unknown>>,
  sources: Readonly<Record<string, ListOptionSource<Values>>> | undefined,
  resolvers: Readonly<Record<string, ListOptionLabelResolver<Values>>> | undefined,
) {
  const [results, setResults] = useState<Map<string, LabelResult<Values>>>(() => new Map());
  const [attempt, setAttempt] = useState(0);
  const requests = useMemo(() => fields.flatMap(({ field, value }) => {
    const sourceKey = field.filter?.optionSourceKey;
    if (!sourceKey) return [];
    const selectedValues = (Array.isArray(value) ? value : [value]).filter(isScalar);
    return [{
      fieldKey: field.key,
      selectedValues,
      source: sources?.[sourceKey],
      resolver: resolvers?.[sourceKey],
      signature: stableSerialize([sourceKey, value, values, fixedContext]),
    }];
  }), [fields, values, fixedContext, sources, resolvers]);

  useEffect(() => {
    const controller = new AbortController();
    for (const request of requests) {
      const { fieldKey, selectedValues, source, resolver, signature } = request;
      if (!selectedValues.length || (!source && !resolver)) continue;
      const context = { fieldKey, values, fixedContext, signal: controller.signal };
      void Promise.resolve().then(async () => {
        if (controller.signal.aborted) return;
        const loaded = resolver
          ? await resolver({ ...context, selectedValues })
          : await loadSelectedOptions(source!, context, selectedValues);
        const options = selectedValues.flatMap((value) => {
          const option = findListOption(loaded, value);
          return option ? [{ ...option, children: undefined }] : [];
        });
        if (controller.signal.aborted) return;
        setResults((current) => new Map(current).set(fieldKey, {
          signature, source, resolver, status: 'success', options,
        }));
      }).catch(() => {
        if (controller.signal.aborted) return;
        setResults((current) => new Map(current).set(fieldKey, {
          signature, source, resolver, status: 'error', options: [],
        }));
      });
    }
    return () => controller.abort();
  }, [requests, values, fixedContext, attempt]);

  const byField = new Map<string, AppliedOptionLabelState>();
  for (const { fieldKey, signature, source, resolver } of requests) {
    const result = results.get(fieldKey);
    if (!source && !resolver) byField.set(fieldKey, { status: 'unavailable', options: [] });
    else if (result?.signature === signature && result.source === source && result.resolver === resolver) {
      byField.set(fieldKey, result);
    } else byField.set(fieldKey, { status: 'loading', options: [] });
  }
  return { byField, retry: () => setAttempt((current) => current + 1) };
}
