import { useEffect, useRef, useState } from 'react';
import {
  buildOrderItemAmountPreviewRequest,
  buildOrderItemAmountPreviewSignature,
  normalizeOrderItemAmountPreview,
  type OrderItemAmountInput,
  type OrderItemAmountPolicyContext,
} from './order-item-editor-amounts';
import type {
  OrderItemCommercialAmountPreviewRequest,
  OrderItemCommercialAmountPreviewResult,
  OrderItemCommercialLineAmounts,
} from './order-item-editor-types';

type Preview = { signature: string; result: OrderItemCommercialLineAmounts };
type PreviewRequest = (request: OrderItemCommercialAmountPreviewRequest) => Promise<OrderItemCommercialAmountPreviewResult>;

/** Reuse authoritative results for unchanged rows and isolate failures per row. */
export function useOrderItemAmountPreviews(
  items: readonly (OrderItemAmountInput & { _key: string; materialId: string })[],
  context: OrderItemAmountPolicyContext | undefined,
  request: PreviewRequest | undefined,
) {
  const [previews, setPreviews] = useState<Record<string, Preview>>({});
  const [hasErrors, setHasErrors] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const cache = useRef(new Map<string, OrderItemCommercialLineAmounts>());
  const inFlight = useRef(new Map<string, Promise<OrderItemCommercialLineAmounts>>());
  const owner = useRef(request);
  const entries = context
    ? items.filter((item) => item.materialId && item.unitPrice != null).map((item) => ({
        key: item._key,
        signature: buildOrderItemAmountPreviewSignature(item, context),
        request: buildOrderItemAmountPreviewRequest(item, context),
      }))
    : [];
  const signature = JSON.stringify(entries.map(({ key, signature: value }) => [key, value]));
  const latestEntries = useRef(entries);
  latestEntries.current = entries;

  useEffect(() => {
    if (owner.current !== request) {
      owner.current = request;
      cache.current = new Map();
      inFlight.current = new Map();
      setPreviews({});
      setHasErrors(false);
    }
    const current = latestEntries.current;
    if (!current.length || !request) {
      setPreviews({});
      setHasErrors(current.length > 0 && !request);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const localCache = cache.current;
      const pending = inFlight.current;
      const results: Record<string, Preview> = {};
      let failures = 0;
      let index = 0;
      // Bound concurrent requests when opening a large document.
      const worker = async () => {
        while (!cancelled && index < current.length) {
          const entry = current[index++];
          try {
            let result = localCache.get(entry.signature);
            if (!result) {
              let promise = pending.get(entry.signature);
              if (!promise) {
                promise = request(entry.request).then(normalizeOrderItemAmountPreview);
                pending.set(entry.signature, promise);
                void promise.then(
                  (value) => { localCache.set(entry.signature, value); pending.delete(entry.signature); },
                  () => { pending.delete(entry.signature); },
                );
              }
              result = await promise;
            }
            results[entry.key] = { signature: entry.signature, result };
            if (!cancelled) setPreviews((previous) => ({ ...previous, [entry.key]: results[entry.key] }));
          } catch {
            failures += 1;
          }
        }
      };
      void Promise.all(Array.from({ length: Math.min(6, current.length) }, worker)).then(() => {
        if (cancelled) return;
        setPreviews(results);
        setHasErrors(failures > 0);
        const active = new Set(current.map((entry) => entry.signature));
        for (const key of localCache.keys()) if (!active.has(key)) localCache.delete(key);
      });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [signature, request, attempt]);

  return { previews, hasErrors, retry: () => setAttempt((value) => value + 1) };
}
