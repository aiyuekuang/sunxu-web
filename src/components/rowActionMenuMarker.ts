const ROW_ACTION_MENU_MARKER = Symbol.for('sunxu-web.complete-row-action-menu');

/** Mark an action trigger component whose output already owns its dropdown menu. */
export function markCompleteRowActionMenu<T extends object>(component: T): T {
  Object.defineProperty(component, ROW_ACTION_MENU_MARKER, { value: true });
  return component;
}

export function isCompleteRowActionMenuComponent(component: unknown): boolean {
  if (!component || (typeof component !== 'function' && typeof component !== 'object')) {
    return false;
  }
  return Boolean(
    (component as Record<PropertyKey, unknown>)[ROW_ACTION_MENU_MARKER],
  );
}
