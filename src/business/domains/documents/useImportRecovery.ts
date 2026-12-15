import { useEffect, useRef, useState } from 'react';
import type {
  ImportWorkbenchCapabilities,
  ImportWorkbenchRecent,
  ImportWorkbenchScope,
  ImportWorkbenchResult,
} from './import-workbench-types';

/** 只重查同一任务。页面关闭、换仓或换单会取消旧查询，任何恢复动作均不重放提交。 */
export function useImportRecovery(
  read: ImportWorkbenchCapabilities['requestRecent'],
  { targetType, context, mode }: ImportWorkbenchScope,
  idle: boolean,
  onRecovered: (result: ImportWorkbenchResult) => void,
) {
  const [tracking, setTracking] = useState<string>();
  const [recent, setRecent] = useState<ImportWorkbenchRecent>();
  const [unreachable, setUnreachable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(onRecovered);
  latest.current = onRecovered;
  const orderId = context?.orderId;
  const warehouseId = context?.warehouseId;
  useEffect(() => {
    if (
      !mode ||
      !read ||
      (!idle && !tracking) ||
      (mode === 'fill' && !warehouseId)
    )
      return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let jobId = tracking;
    let failures = 0;
    const refresh = async () => {
      try {
        const job = await read(
          { targetType, context: { orderId, warehouseId }, jobId },
          signal,
        );
        if (signal.aborted) return;
        if (jobId && job?.id !== jobId) {
          setUnreachable(true);
          return;
        }
        failures = 0;
        setUnreachable(false);
        setRecent(job);
        if (job?.processing) {
          jobId = job.id;
          timer = setTimeout(refresh, 2000);
          return;
        }
        if (tracking) {
          setTracking(undefined);
          if (job?.result) latest.current(job.result);
        }
      } catch {
        if (signal.aborted) return;
        if (++failures < 3) timer = setTimeout(refresh, 2000 * failures);
        else setUnreachable(true);
      }
    };
    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [targetType, mode, orderId, warehouseId, tracking, read, idle, attempt]);
  return {
    recent,
    unreachable,
    checking: !!tracking || !!recent?.processing,
    retry: () => {
      setUnreachable(false);
      setAttempt((n) => n + 1);
    },
    track: (id: string) => {
      setRecent(undefined);
      setUnreachable(false);
      setTracking(id);
    },
    clear: () => {
      setTracking(undefined);
      setRecent(undefined);
      setUnreachable(false);
    },
  };
}
