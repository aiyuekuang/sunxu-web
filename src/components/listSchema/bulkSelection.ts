import type { BulkSelection, ListBulkRequestSelection } from '../listSchema.types';

/**
 * Convert UI selection to a request without fetching matching rows.
 * The host supplies the applied domain filters, excluding pagination, and
 * validates the selection query key against the current applied query first.
 */
export function toListBulkRequestSelection<Filters, Key>(
  selection: BulkSelection<Key>,
  filters: Filters,
): ListBulkRequestSelection<Filters> {
  return selection.mode === 'explicit'
    ? { mode: 'explicit', ids: [...new Set(selection.keys.map(String))] }
    : { mode: 'all-matching', filters, excludedIds: [...new Set(selection.excludedKeys.map(String))] };
}
