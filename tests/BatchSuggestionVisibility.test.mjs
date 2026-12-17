import assert from 'node:assert/strict';
import test from 'node:test';
import { isBatchSuggestionVisible } from '../src/business/domains/inventory/batch-suggestion-visibility.ts';

const today = '2026-12-17';

test('count retains quarantined and expired batches while outbound excludes them', () => {
  for (const batch of [
    { batchNo: 'LOT-Q', status: 'quarantine' },
    { batchNo: 'LOT-E', status: 'available', expiryDate: '2025-01-01' },
    { batchNo: 'LOT-E2', status: 'expired' },
  ]) {
    assert.equal(isBatchSuggestionVisible(batch, 'count', today), true);
    assert.equal(isBatchSuggestionVisible(batch, 'outbound', today), false);
  }
});

test('inbound and outbound retain their existing visibility rules', () => {
  const available = { batchNo: 'LOT-A', status: 'available', expiryDate: today };
  const consumed = { batchNo: 'LOT-C', status: 'consumed' };
  assert.equal(isBatchSuggestionVisible(available, 'outbound', today), true);
  assert.equal(isBatchSuggestionVisible(consumed, 'inbound', today), false);
  assert.equal(isBatchSuggestionVisible({ batchNo: '' }, 'count', today), false);
});
