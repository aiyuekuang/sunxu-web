import type {
  BatchSuggestionMode,
  BatchSuggestionRecord,
} from '../manufacturing/batch-suggest-types';

export function isBatchSuggestionVisible(
  batch: BatchSuggestionRecord,
  mode: BatchSuggestionMode,
  today: string,
): boolean {
  if (!batch.batchNo) return false;
  if (mode === 'count') return true;
  if (mode === 'inbound') return batch.status !== 'consumed';
  return batch.status === 'available' &&
    (!batch.expiryDate || batch.expiryDate >= today);
}
