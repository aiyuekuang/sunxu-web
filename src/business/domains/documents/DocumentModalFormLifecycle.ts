type DocumentModalFormLeaveGuard = {
  isBusy: () => boolean;
  isDirty: () => boolean;
  confirmDiscard: () => Promise<boolean>;
  discard: () => void;
};

type RegisteredLeaveGuard = DocumentModalFormLeaveGuard & {
  id: symbol;
  routePath: string;
};

const leaveGuards = new Map<symbol, RegisteredLeaveGuard>();
const listeners = new Set<() => void>();
let registryVersion = 0;

function normalizeRoutePath(path: string): string {
  const normalized = path.toLowerCase().replace(/\/+$/, '');
  return normalized || '/';
}

export function notifyDocumentModalFormStateChange(): void {
  registryVersion += 1;
  listeners.forEach((listener) => listener());
}

export function registerDocumentModalFormLeaveGuard(
  routePath: string,
  guard: DocumentModalFormLeaveGuard,
): () => void {
  const id = Symbol('document-modal-form');
  leaveGuards.set(id, {
    ...guard,
    id,
    routePath: normalizeRoutePath(routePath),
  });
  notifyDocumentModalFormStateChange();

  return () => {
    if (!leaveGuards.delete(id)) return;
    notifyDocumentModalFormStateChange();
  };
}

export function subscribeDocumentModalFormRegistry(
  listener: () => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDocumentModalFormRegistryVersion(): number {
  return registryVersion;
}

export function hasDirtyDocumentModalForms(
  routePaths: readonly string[],
): boolean {
  const normalizedPaths = new Set(routePaths.map(normalizeRoutePath));
  return [...leaveGuards.values()].some(
    (guard) => normalizedPaths.has(guard.routePath) && guard.isDirty(),
  );
}

/**
 * Confirm once for all dirty document forms on the routes being removed.
 * The host should only remove those routes when this resolves to true.
 */
export async function confirmDocumentModalFormsCanLeave(
  routePaths: readonly string[],
): Promise<boolean> {
  const normalizedPaths = new Set(routePaths.map(normalizeRoutePath));
  const dirtyGuards = [...leaveGuards.values()].filter(
    (guard) => normalizedPaths.has(guard.routePath) && guard.isDirty(),
  );
  if (dirtyGuards.length === 0) return true;
  if (dirtyGuards.some((guard) => guard.isBusy())) return false;

  const confirmed = await dirtyGuards[0].confirmDiscard();
  if (!confirmed) return false;

  dirtyGuards.forEach((guard) => {
    if (guard.isDirty()) guard.discard();
  });
  return true;
}
