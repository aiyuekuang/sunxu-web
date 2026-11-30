import type { ReactNode } from 'react';
import { RowActions } from '../../../components/RowActions';
import { useHostPermissionChecker } from '../../providers/BusinessUiProvider';
import { resolveDocumentActionIcon } from './document-action-icons';

export interface DocumentActionState {
  id: string;
  availableActions?: string[];
}

export interface DocumentActionDefinition<T extends DocumentActionState> {
  key: string;
  label: string | ((document: T) => string);
  /** Explicit icon override; otherwise the shared action-key registry is used. */
  icon?: ReactNode;
  permission?: string;
  /** Additional required permissions for combined actions such as preview plus submit. */
  requiredPermissions?: readonly string[];
  requiredAvailableAction?: string;
  danger?: boolean;
  dividerBefore?: boolean;
  visible?: (document: T) => boolean;
}

/** Apply the server action projection, host permissions, and page visibility together. */
export function getAvailableDocumentActions<T extends DocumentActionState>(
  actions: readonly DocumentActionDefinition<T>[],
  document: T,
  hasPermission: (permission: string) => boolean,
): DocumentActionDefinition<T>[] {
  const availableActions = document.availableActions ?? [];

  return actions.filter(
    (action) =>
      (!action.permission || hasPermission(action.permission)) &&
      (!action.requiredPermissions ||
        action.requiredPermissions.every((permission) =>
          hasPermission(permission),
        )) &&
      (!action.requiredAvailableAction ||
        availableActions.includes(action.requiredAvailableAction)) &&
      (action.visible?.(document) ?? true),
  );
}

export interface DocumentActionsDropdownProps<
  T extends DocumentActionState,
> {
  documentId: string;
  documentNo?: string | null;
  loadDocument?: (id: string, signal: AbortSignal) => Promise<T | null | undefined>;
  /** A safe list projection used when the host must not request full detail. */
  fallbackDocument?: T | null;
  actions: readonly DocumentActionDefinition<T>[];
  onAction: (key: string, document: T) => void | Promise<void>;
}

/**
 * @sunxu-reason Preserves host document action filtering while receiving permissions and detail loading from the host.
 * The server's availableActions remain authoritative for each document.
 */
/**
 * @sunxu-layer business
 * @sunxu-domain documents
 * @sunxu-reason Presents reusable document actions dropdown behavior consistently while the host supplies data, access decisions, and business side effects.
 */
export function DocumentActionsDropdown<T extends DocumentActionState>({
  documentId,
  documentNo,
  loadDocument,
  fallbackDocument,
  actions,
  onAction,
}: DocumentActionsDropdownProps<T>) {
  const hasPermission = useHostPermissionChecker();
  const hasPermittedAction = actions.some(
    (action) =>
      (!action.permission || hasPermission(action.permission)) &&
      (!action.requiredPermissions ||
        action.requiredPermissions.every((permission) => hasPermission(permission))),
  );
  if (!hasPermittedAction) return null;

  const loadActions = async (signal: AbortSignal) => {
    const document = loadDocument ? await loadDocument(documentId, signal) : fallbackDocument;
    if (!document) return null;

    return getAvailableDocumentActions(actions, document, hasPermission).map(
      (action) => ({
        key: action.key,
        label: typeof action.label === 'function' ? action.label(document) : action.label,
        icon: resolveDocumentActionIcon(action.key, action.icon),
        danger: action.danger,
        dividerBefore: action.dividerBefore,
        onClick: () => onAction(action.key, document),
      }),
    );
  };

  return (
    <RowActions
      ariaLabel={documentNo ? `更多操作 ${documentNo}` : '更多操作'}
      loadActions={loadActions}
      loadKey={documentId}
      missingLabel="未找到单据"
    />
  );
}
