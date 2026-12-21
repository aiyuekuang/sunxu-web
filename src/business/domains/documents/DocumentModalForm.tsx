import { CloseOutlined, MinusOutlined } from '@ant-design/icons';
import {
  ModalForm,
  type ModalFormProps,
  type ProFormRef,
} from '@ant-design/pro-components';
import { App, Form, type FormInstance, type ModalProps } from 'antd';
import React from 'react';
import {
  mergeDocumentModalPanelStyle,
  mergeDocumentModalStyles,
} from '../../documentModalStyles';
import {
  registerDocumentModalFormLeaveGuard,
  registerDocumentModalFormDirtyMarker,
  notifyDocumentModalFormStateChange,
} from './DocumentModalFormLifecycle';

type DocumentFormSession<T, U> = {
  title: ModalFormProps<T, U>['title'];
  initialValues: ModalFormProps<T, U>['initialValues'];
  params: ModalFormProps<T, U>['params'];
  request: ModalFormProps<T, U>['request'];
  children: ModalFormProps<T, U>['children'];
  onFinish: ModalFormProps<T, U>['onFinish'];
};

type DocumentFormChildrenRenderer<T, U> = Extract<
  NonNullable<ModalFormProps<T, U>['children']>,
  (...args: never[]) => unknown
>;

type DocumentSection = {
  id: string;
  label: string;
  element: HTMLElement;
};

function DocumentModalFormDirtyBridge<T>({
  onFormInstance,
}: {
  onFormInstance: (form: FormInstance<T>) => () => void;
}) {
  const form = Form.useFormInstance<T>();
  React.useEffect(() => onFormInstance(form), [form, onFormInstance]);
  return null;
}

function cloneFormSnapshot(value: unknown, seen = new WeakMap<object, unknown>()): unknown {
  if (value === null || typeof value !== 'object') return value;
  const existing = seen.get(value);
  if (existing !== undefined) return existing;

  if (Array.isArray(value)) {
    const copy: unknown[] = [];
    seen.set(value, copy);
    value.forEach((item) => copy.push(cloneFormSnapshot(item, seen)));
    return copy;
  }

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;

  const copy: Record<string, unknown> = Object.create(prototype);
  seen.set(value, copy);
  for (const key of Object.keys(value)) {
    const item = (value as Record<string, unknown>)[key];
    if (item !== undefined) copy[key] = cloneFormSnapshot(item, seen);
  }
  return copy;
}

function areFormSnapshotsEqual(
  left: unknown,
  right: unknown,
  seen = new WeakMap<object, object>(),
): boolean {
  if (Object.is(left, right)) return true;
  if (
    left === null ||
    right === null ||
    typeof left !== 'object' ||
    typeof right !== 'object'
  ) {
    return false;
  }

  const previous = seen.get(left);
  if (previous) return previous === right;
  seen.set(left, right);

  if (left instanceof Date || right instanceof Date) {
    return (
      left instanceof Date &&
      right instanceof Date &&
      left.getTime() === right.getTime()
    );
  }

  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) =>
        areFormSnapshotsEqual(value, right[index], seen),
      )
    );
  }

  const leftValue = (left as { valueOf?: () => unknown }).valueOf?.();
  const rightValue = (right as { valueOf?: () => unknown }).valueOf?.();
  if (leftValue !== left || rightValue !== right) {
    return Object.is(leftValue, rightValue);
  }

  const leftPrototype = Object.getPrototypeOf(left);
  const rightPrototype = Object.getPrototypeOf(right);
  if (
    leftPrototype !== rightPrototype ||
    (leftPrototype !== Object.prototype && leftPrototype !== null)
  ) {
    return false;
  }

  const leftRecord = left as Record<string, unknown>;
  const rightRecord = right as Record<string, unknown>;
  const leftKeys = Object.keys(leftRecord).filter(
    (key) => leftRecord[key] !== undefined,
  );
  const rightKeys = Object.keys(rightRecord).filter(
    (key) => rightRecord[key] !== undefined,
  );
  return (
    leftKeys.length === rightKeys.length &&
    leftKeys.every(
      (key) =>
        Object.hasOwn(rightRecord, key) &&
        areFormSnapshotsEqual(leftRecord[key], rightRecord[key], seen),
    )
  );
}

function resolveDocumentIdentity<T>(
  documentKey: React.Key | null | undefined,
  initialValues: T | undefined,
): string | null {
  if (documentKey !== undefined && documentKey !== null) {
    return `explicit:${typeof documentKey}:${String(documentKey)}`;
  }

  if (!initialValues || typeof initialValues !== 'object') return null;

  const values = initialValues as Record<string, unknown>;
  for (const key of ['documentId', 'recordId', 'id']) {
    const value = values[key];
    if (
      (typeof value === 'string' && value.length > 0) ||
      (typeof value === 'number' && Number.isFinite(value))
    ) {
      return `record:${key}:${typeof value}:${String(value)}`;
    }
  }

  return null;
}

function resolveDocumentMask(
  mask: ModalProps['mask'],
  minimized: boolean,
): ModalProps['mask'] {
  if (minimized || mask === false) return false;

  if (typeof mask === 'boolean' || mask === undefined) {
    return { enabled: mask ?? true, closable: false };
  }

  return { closable: false, ...mask };
}

export type DocumentModalFormProps<T, U> = Omit<
  ModalFormProps<T, U>,
  'modalProps'
> & {
  /** Stable record identity; changing it while editing prompts before switching. */
  documentKey?: React.Key | null;
  /** Let this editor fill the browser viewport instead of its current tab panel. */
  viewportFullscreen?: boolean;
  modalProps?: Omit<
    NonNullable<ModalFormProps<T, U>['modalProps']>,
    'maskClosable'
  >;
};

/**
 * Host document editor modal with workspace fullscreen, long-form section
 * navigation, minimize/restore, and guarded draft-preserving behavior.
 */
/**
 * @sunxu-layer business
 * @sunxu-domain documents
 * @sunxu-reason Presents reusable document modal form behavior consistently while the host supplies data, access decisions, and business side effects.
 */
export function DocumentModalForm<
  // Keep the same defaults as Pro Components so existing ModalForm call sites
  // can migrate without changing the inferred onFinish values type.
  // biome-ignore lint/suspicious/noExplicitAny: Keep ModalForm's published defaults.
  T = Record<string, any>,
  // biome-ignore lint/suspicious/noExplicitAny: Keep ModalForm's published defaults.
  U = Record<string, any>,
>({
  title,
  open,
  onOpenChange,
  modalProps,
  children,
  initialValues,
  params,
  request,
  onFinish,
  onValuesChange,
  documentKey,
  viewportFullscreen = false,
  ...rest
}: DocumentModalFormProps<T, U>) {
  const { modal } = App.useApp();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const [externalCloseVeto, setExternalCloseVeto] = React.useState(false);
  const [minimized, setMinimized] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [sessionEpoch, setSessionEpoch] = React.useState(0);
  const [sections, setSections] = React.useState<DocumentSection[]>([]);
  const [showSectionNavigation, setShowSectionNavigation] =
    React.useState(false);
  const [activeSectionId, setActiveSectionId] = React.useState('');
  const [navigationEdges, setNavigationEdges] = React.useState({
    start: false,
    end: false,
  });

  const dirtyRef = React.useRef(false);
  const submittingRef = React.useRef(false);
  const promptRef = React.useRef<'close' | 'switch' | null>(null);
  const closeAcceptedRef = React.useRef(false);
  const pendingModalCancelRef = React.useRef<(() => void) | null>(null);
  const draftValuesRef = React.useRef<Partial<T> | null>(null);
  const initialFormValuesRef = React.useRef<unknown>(undefined);
  const hasInitialFormValuesRef = React.useRef(false);
  const currentFormInstanceRef = React.useRef<FormInstance<T> | undefined>(
    undefined,
  );
  const internalFormRef = React.useRef<ProFormRef<T> | undefined>(undefined);
  const activeFormRef = rest.formRef ?? internalFormRef;
  const pendingExternalValuesRef = React.useRef<Partial<T> | null>(null);
  const preserveExternalValuesTimerRef = React.useRef<number | null>(null);
  const previousRequestedOpenRef = React.useRef(open ?? internalOpen);
  const formMainRef = React.useRef<HTMLDivElement>(null);
  const sectionNavigationRef = React.useRef<HTMLElement>(null);
  const navigationScrollRef = React.useRef<HTMLDivElement>(null);
  const navigationTargetRef = React.useRef<{ id: string; top: number } | null>(null);
  const sectionNavId = React.useId().replaceAll(':', '');

  const incomingSession: DocumentFormSession<T, U> = {
    title,
    initialValues,
    params,
    request,
    children,
    onFinish,
  };
  const incomingIdentity = resolveDocumentIdentity(documentKey, initialValues);
  const incomingSessionRef = React.useRef(incomingSession);
  incomingSessionRef.current = incomingSession;
  const incomingIdentityRef = React.useRef(incomingIdentity);
  incomingIdentityRef.current = incomingIdentity;

  const [activeSession, setActiveSession] = React.useState(incomingSession);
  const activeIdentityRef = React.useRef(incomingIdentity);

  const acceptIncomingSession = React.useCallback((identity: string | null) => {
    activeIdentityRef.current = identity;
    setActiveSession(incomingSessionRef.current);
    setSessionEpoch((current) => current + 1);
    dirtyRef.current = false;
    setDirty(false);
    setMinimized(false);
  }, []);

  React.useEffect(
    () => () => {
      if (preserveExternalValuesTimerRef.current !== null) {
        window.clearTimeout(preserveExternalValuesTimerRef.current);
      }
    },
    [],
  );

  const setDirtyState = React.useCallback((nextDirty: boolean) => {
    const changed = dirtyRef.current !== nextDirty;
    dirtyRef.current = nextDirty;
    setDirty(nextDirty);
    if (!nextDirty) draftValuesRef.current = null;
    if (changed) notifyDocumentModalFormStateChange();
  }, []);

  const confirmLeave = React.useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        if (!dirtyRef.current) {
          resolve(true);
          return;
        }
        if (promptRef.current) {
          resolve(false);
          return;
        }

        promptRef.current = 'close';
        modal.confirm({
          title: '放弃未保存的修改？',
          content: '当前表单有未保存的修改。退出后这些内容将丢失。',
          okText: '放弃修改',
          cancelText: '继续编辑',
          okButtonProps: { danger: true },
          onOk: () => {
            promptRef.current = null;
            resolve(true);
          },
          onCancel: () => {
            promptRef.current = null;
            resolve(false);
          },
        });
      }),
    [modal],
  );

  const discardForLeave = React.useCallback(() => {
    setDirtyState(false);
    setMinimized(false);
    closeAcceptedRef.current = true;
  }, [setDirtyState]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    return registerDocumentModalFormLeaveGuard(window.location.pathname, {
      isBusy: () => promptRef.current !== null,
      isDirty: () => dirtyRef.current,
      confirmDiscard: confirmLeave,
      discard: discardForLeave,
    });
  }, [confirmLeave, discardForLeave]);

  const getExternalForm = React.useCallback(() => {
    const form =
      rest.form ?? currentFormInstanceRef.current ?? activeFormRef.current;
    return form as FormInstance<T> | undefined;
  }, [activeFormRef, rest.form]);

  const captureFormBaseline = React.useCallback(
    (form?: FormInstance<T>, force = false) => {
      if (dirtyRef.current && !force) return;
      const activeForm = form ?? getExternalForm();
      if (!activeForm) return;
      initialFormValuesRef.current = cloneFormSnapshot(
        activeForm.getFieldsValue(true),
      );
      hasInitialFormValuesRef.current = true;
      setDirtyState(false);
    },
    [getExternalForm, setDirtyState],
  );

  const updateDirtyFromForm = React.useCallback(
    (form: FormInstance<T>) => {
      const values = form.getFieldsValue(true);
      if (!hasInitialFormValuesRef.current) {
        setDirtyState(true);
      } else {
        setDirtyState(
          !areFormSnapshotsEqual(values, initialFormValuesRef.current),
        );
      }
      if (dirtyRef.current) draftValuesRef.current = values as Partial<T>;
    },
    [setDirtyState],
  );

  const registerDirtyForm = React.useCallback(
    (form: FormInstance<T>) => {
      currentFormInstanceRef.current = form;
      const unregister = registerDocumentModalFormDirtyMarker(form, () =>
        updateDirtyFromForm(form),
      );
      return () => {
        if (currentFormInstanceRef.current === form) {
          currentFormInstanceRef.current = undefined;
        }
        unregister();
      };
    },
    [updateDirtyFromForm],
  );

  React.useEffect(() => {
    const form = getExternalForm();
    if (!form) return;
    return registerDocumentModalFormDirtyMarker(form, () =>
      updateDirtyFromForm(form),
    );
  }, [getExternalForm, sessionEpoch, updateDirtyFromForm]);

  const preserveExternalDraft = React.useCallback(() => {
    const form = getExternalForm();
    if (!form) return;

    const draftValues =
      draftValuesRef.current ?? (form.getFieldsValue(true) as Partial<T>);
    if (preserveExternalValuesTimerRef.current !== null) {
      window.clearTimeout(preserveExternalValuesTimerRef.current);
    }
    preserveExternalValuesTimerRef.current = window.setTimeout(() => {
      pendingExternalValuesRef.current = form.getFieldsValue(
        true,
      ) as Partial<T>;
      form.setFieldsValue(draftValues);
      preserveExternalValuesTimerRef.current = null;
    }, 0);
  }, [getExternalForm]);

  const completeClose = React.useCallback(() => {
    setDirtyState(false);
    setMinimized(false);
    setExternalCloseVeto(false);
    closeAcceptedRef.current = true;
    if (open === undefined) setInternalOpen(false);
    onOpenChange?.(false);
  }, [onOpenChange, open, setDirtyState]);

  const requestClose = React.useCallback(
    (onAccepted?: () => void, onCanceled?: () => void) => {
      if (submittingRef.current) return;

      if (!dirtyRef.current) {
        completeClose();
        onAccepted?.();
        return;
      }

      if (promptRef.current) return;
      promptRef.current = 'close';
      modal.confirm({
        title: '放弃未保存的修改？',
        content: '当前表单有未保存的修改。退出后这些内容将丢失。',
        okText: '放弃修改',
        cancelText: '继续编辑',
        okButtonProps: { danger: true },
        onOk: () => {
          promptRef.current = null;
          pendingModalCancelRef.current?.();
          pendingModalCancelRef.current = null;
          completeClose();
          onAccepted?.();
        },
        onCancel: () => {
          promptRef.current = null;
          pendingModalCancelRef.current = null;
          onCanceled?.();
        },
      });
    },
    [completeClose, modal],
  );

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        closeAcceptedRef.current = false;
        setMinimized(false);
        if (open === undefined) setInternalOpen(true);
        onOpenChange?.(true);
        return;
      }

      requestClose();
    },
    [onOpenChange, open, requestClose],
  );

  const requestedOpen = open ?? internalOpen;
  const previousRequestedOpen = previousRequestedOpenRef.current;
  const externalCloseAttempt =
    open !== undefined &&
    !requestedOpen &&
    previousRequestedOpen &&
    dirtyRef.current &&
    !closeAcceptedRef.current;
  const resolvedOpen =
    externalCloseVeto || externalCloseAttempt ? true : requestedOpen;

  React.useEffect(() => {
    const wasOpen = previousRequestedOpenRef.current;
    previousRequestedOpenRef.current = requestedOpen;

    if (open !== undefined && wasOpen && !requestedOpen) {
      if (dirtyRef.current && !closeAcceptedRef.current) {
        setExternalCloseVeto(true);
        preserveExternalDraft();
        requestClose(
          () => setExternalCloseVeto(false),
          () => {
            setExternalCloseVeto(true);
            onOpenChange?.(true);
          },
        );
        return;
      }

      setExternalCloseVeto(false);
      setMinimized(false);
      setDirtyState(false);
      closeAcceptedRef.current = false;
      return;
    }

    if (!wasOpen && requestedOpen) {
      closeAcceptedRef.current = false;
      setExternalCloseVeto(false);
      if (!dirtyRef.current) acceptIncomingSession(incomingIdentityRef.current);
      setMinimized(false);
    }
  }, [
    acceptIncomingSession,
    onOpenChange,
    open,
    preserveExternalDraft,
    requestClose,
    requestedOpen,
    setDirtyState,
  ]);

  React.useEffect(() => {
    if (Object.is(incomingIdentity, activeIdentityRef.current)) return;

    if (!dirtyRef.current) {
      acceptIncomingSession(incomingIdentity);
      return;
    }

    if (promptRef.current) return;
    preserveExternalDraft();
    promptRef.current = 'switch';
    modal.confirm({
      title: '放弃未保存的修改并切换记录？',
      content: '当前表单有未保存的修改。切换记录后将丢弃当前内容。',
      okText: '放弃并切换',
      cancelText: '继续编辑',
      okButtonProps: { danger: true },
      onOk: () => {
        promptRef.current = null;
        const form = getExternalForm();
        const incomingValues = pendingExternalValuesRef.current;
        if (form && incomingValues) {
          form.resetFields();
          form.setFieldsValue(incomingValues);
        }
        pendingExternalValuesRef.current = null;
        acceptIncomingSession(incomingIdentityRef.current);
      },
      onCancel: () => {
        promptRef.current = null;
      },
    });
  }, [
    acceptIncomingSession,
    getExternalForm,
    incomingIdentity,
    modal,
    preserveExternalDraft,
  ]);

  const hasUnacceptedIdentity = !Object.is(
    incomingIdentity,
    activeIdentityRef.current,
  );
  const keepActiveSession = hasUnacceptedIdentity && dirty;
  const displayedSession = keepActiveSession ? activeSession : incomingSession;
  const displayedIdentity = keepActiveSession
    ? activeIdentityRef.current
    : incomingIdentity;

  const resolvedWidth = rest.width ?? '100vw';
  const isFullScreen = resolvedWidth === '100vw' || resolvedWidth === '100%';
  const shouldRenderInsideTab =
    isFullScreen && modalProps?.getContainer === undefined;
  const shouldUseViewportFullscreen =
    viewportFullscreen && shouldRenderInsideTab;
  const overlayLayout = shouldRenderInsideTab
    ? shouldUseViewportFullscreen
      ? 'viewport'
      : 'tab'
    : undefined;
  const modalWidth = isFullScreen ? '100%' : resolvedWidth;

  const titleText =
    typeof displayedSession.title === 'string'
      ? displayedSession.title
      : '未完成单据';

  const documentIdentityChanged = React.useCallback(() => {
    if (Object.is(incomingIdentityRef.current, activeIdentityRef.current)) {
      return;
    }
    if (dirtyRef.current || submittingRef.current || promptRef.current) {
      return;
    }
    acceptIncomingSession(incomingIdentityRef.current);
  }, [acceptIncomingSession]);

  const handleValuesChange: NonNullable<
    ModalFormProps<T, U>['onValuesChange']
  > = (...args) => {
    const form = getExternalForm();
    if (form) updateDirtyFromForm(form);
    else setDirtyState(true);
    onValuesChange?.(...args);
  };

  const handleInit: NonNullable<ModalFormProps<T, U>['onInit']> = (
    values,
    form,
  ) => {
    captureFormBaseline(
      rest.form ?? currentFormInstanceRef.current ?? form,
      true,
    );
    rest.onInit?.(values, form);
  };

  const handleFinish: NonNullable<ModalFormProps<T, U>['onFinish']> = async (
    values,
  ) => {
    if (!displayedSession.onFinish) return undefined;

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const result = await displayedSession.onFinish(values);
      if (result) {
        setDirtyState(false);
        closeAcceptedRef.current = true;
      }
      return result;
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
      documentIdentityChanged();
    }
  };

  const handleModalCancel: NonNullable<ModalProps['onCancel']> = (event) => {
    if (submittingRef.current) return;

    if (promptRef.current === 'close') {
      pendingModalCancelRef.current = () => modalProps?.onCancel?.(event);
      return;
    }

    modalProps?.onCancel?.(event);
  };

  const renderFunctionChildren =
    typeof displayedSession.children === 'function'
      ? (displayedSession.children as DocumentFormChildrenRenderer<T, U>)
      : null;
  const staticChildren = renderFunctionChildren
    ? null
    : (displayedSession.children as React.ReactNode);
  const formChildren = renderFunctionChildren ? (
    (...args: Parameters<DocumentFormChildrenRenderer<T, U>>) => (
      <>
        <DocumentModalFormDirtyBridge onFormInstance={registerDirtyForm} />
        {renderFunctionChildren(...args)}
      </>
    )
  ) : (
    <>
      <DocumentModalFormDirtyBridge onFormInstance={registerDirtyForm} />
      {isFullScreen ? (
        <div className="document-form-content">
          <div className="sxw-document-modal__form-content">
            <nav
              ref={sectionNavigationRef}
              className="sxw-document-modal__section-navigation"
              aria-label="表单分组导航"
              hidden={!showSectionNavigation}
              data-overflow-start={navigationEdges.start || undefined}
              data-overflow-end={navigationEdges.end || undefined}
            >
              <div
                className="sxw-document-modal__navigation-scroll"
                ref={navigationScrollRef}
              >
                {sections.map((section) => (
                  <button
                    key={section.id}
                    type="button"
                    className="sxw-document-modal__section-navigation-item"
                    aria-current={
                      activeSectionId === section.id ? 'location' : undefined
                    }
                    onClick={() => {
                      const body = formMainRef.current?.closest(
                        '.ant-modal-body',
                      ) as HTMLElement | null;
                      if (!body || !section.element.isConnected) return;

                      const top =
                        body.scrollTop +
                        section.element.getBoundingClientRect().top -
                        body.getBoundingClientRect().top -
                        (sectionNavigationRef.current?.offsetHeight ?? 0) -
                        12;
                      const behavior = window.matchMedia(
                        '(prefers-reduced-motion: reduce)',
                      ).matches
                        ? 'auto'
                        : 'smooth';
                      const targetTop = Math.max(
                        0,
                        Math.min(top, body.scrollHeight - body.clientHeight),
                      );
                      navigationTargetRef.current =
                        Math.abs(body.scrollTop - targetTop) > 1
                          ? { id: section.id, top: targetTop }
                          : null;
                      body.scrollTo({ top: targetTop, behavior });
                      setActiveSectionId(section.id);
                    }}
                  >
                    {section.label}
                  </button>
                ))}
              </div>
            </nav>
            <div className="sxw-document-modal__form-main" ref={formMainRef}>
              {staticChildren}
            </div>
          </div>
        </div>
      ) : (
        staticChildren
      )}
    </>
  );

  React.useEffect(() => {
    if (!isFullScreen || typeof displayedSession.children === 'function') {
      setSections([]);
      setShowSectionNavigation(false);
      setActiveSectionId('');
      return;
    }

    const main = formMainRef.current;
    const body = main?.closest('.ant-modal-body') as HTMLElement | null;
    if (!main || !body) return;

    const refreshSections = () => {
      const headings = Array.from(
        main.querySelectorAll<HTMLElement>(
          '.document-form-section-title, .ant-divider-inner-text',
        ),
      ).filter((heading) => {
        const hiddenParent = heading.closest('[hidden], [aria-hidden="true"]');
        return (
          !hiddenParent &&
          heading.getClientRects().length > 0 &&
          window.getComputedStyle(heading).display !== 'none' &&
          Boolean(heading.textContent?.trim())
        );
      });

      const nextSections = headings.map((heading, index) => {
        const element = heading.matches('.document-form-section-title')
          ? (heading.closest<HTMLElement>('.document-form-section') ?? heading)
          : (heading.closest<HTMLElement>('.ant-divider') ??
            heading.parentElement ??
            heading);
        const id = element.id || `${sectionNavId}-section-${index + 1}`;
        if (!element.id) element.id = id;
        return {
          id,
          label: heading.textContent?.trim() ?? `分组 ${index + 1}`,
          element,
        };
      });

      setSections((previous) => {
        if (
          previous.length === nextSections.length &&
          previous.every(
            (section, index) =>
              section.id === nextSections[index]?.id &&
              section.label === nextSections[index]?.label &&
              section.element === nextSections[index]?.element,
          )
        ) {
          return previous;
        }
        return nextSections;
      });

      setShowSectionNavigation(
        nextSections.length > 1 && body.scrollHeight > body.clientHeight + 24,
      );
      setActiveSectionId((current) =>
        nextSections.some((section) => section.id === current)
          ? current
          : (nextSections[0]?.id ?? ''),
      );
    };

    let frame: number | undefined;
    const scheduleRefresh = () => {
      if (frame !== undefined) return;
      frame = window.requestAnimationFrame(() => {
        frame = undefined;
        refreshSections();
      });
    };

    refreshSections();
    const mutationObserver = new MutationObserver(scheduleRefresh);
    mutationObserver.observe(main, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'],
    });
    const resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(scheduleRefresh);
    resizeObserver?.observe(body);
    resizeObserver?.observe(main);

    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      mutationObserver.disconnect();
      resizeObserver?.disconnect();
    };
  }, [
    displayedSession.children,
    isFullScreen,
    resolvedOpen,
    sectionNavId,
    sessionEpoch,
  ]);

  React.useEffect(() => {
    const main = formMainRef.current;
    const body = main?.closest('.ant-modal-body') as HTMLElement | null;
    const navigation = sectionNavigationRef.current;
    if (!main || !body || !navigation || !showSectionNavigation || !sections.length) {
      return;
    }

    const previousScrollPadding = body.style.scrollPaddingTop;
    let frame: number | undefined;

    const updateActiveSection = () => {
      frame = undefined;
      const inset = navigation.offsetHeight + 12;
      body.style.scrollPaddingTop = `${inset}px`;
      const target = navigationTargetRef.current;
      if (target) {
        setActiveSectionId(target.id);
        if (Math.abs(body.scrollTop - target.top) <= 1) {
          navigationTargetRef.current = null;
        }
        return;
      }
      const readingLine = body.getBoundingClientRect().top + inset + 1;
      const atEnd = body.scrollTop + body.clientHeight >= body.scrollHeight - 1;
      const current = [...sections]
        .reverse()
        .find(
          (section) =>
            section.element.getBoundingClientRect().top <= readingLine,
        );
      setActiveSectionId(
        (atEnd ? sections[sections.length - 1] : current ?? sections[0]).id,
      );
    };
    const scheduleUpdate = () => {
      if (frame === undefined) {
        frame = window.requestAnimationFrame(updateActiveSection);
      }
    };
    const cancelNavigationTarget = () => {
      navigationTargetRef.current = null;
    };
    body.addEventListener('scroll', scheduleUpdate, { passive: true });
    body.addEventListener('wheel', cancelNavigationTarget, { passive: true });
    body.addEventListener('touchstart', cancelNavigationTarget, { passive: true });
    body.addEventListener('pointerdown', cancelNavigationTarget);
    body.addEventListener('keydown', cancelNavigationTarget);
    const resizeObserver = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(scheduleUpdate);
    resizeObserver?.observe(navigation);
    resizeObserver?.observe(body);
    updateActiveSection();
    return () => {
      body.removeEventListener('scroll', scheduleUpdate);
      body.removeEventListener('wheel', cancelNavigationTarget);
      body.removeEventListener('touchstart', cancelNavigationTarget);
      body.removeEventListener('pointerdown', cancelNavigationTarget);
      body.removeEventListener('keydown', cancelNavigationTarget);
      navigationTargetRef.current = null;
      resizeObserver?.disconnect();
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      body.style.scrollPaddingTop = previousScrollPadding;
    };
  }, [sections, showSectionNavigation]);

  React.useEffect(() => {
    const scroll = navigationScrollRef.current;
    if (!scroll || !showSectionNavigation) return;

    const updateEdges = () => {
      const first = scroll.firstElementChild;
      const last = scroll.lastElementChild;
      if (!first || !last) return;
      const bounds = scroll.getBoundingClientRect();
      const firstBounds = first.getBoundingClientRect();
      const lastBounds = last.getBoundingClientRect();
      const rtl = window.getComputedStyle(scroll).direction === 'rtl';
      const start = rtl
        ? firstBounds.right > bounds.right + 1
        : firstBounds.left < bounds.left - 1;
      const end = rtl
        ? lastBounds.left < bounds.left - 1
        : lastBounds.right > bounds.right + 1;
      setNavigationEdges((previous) =>
        previous.start === start && previous.end === end ? previous : { start, end },
      );
    };
    scroll.addEventListener('scroll', updateEdges, { passive: true });
    const resizeObserver = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(updateEdges);
    resizeObserver?.observe(scroll);
    Array.from(scroll.children).forEach((item) => resizeObserver?.observe(item));
    window.addEventListener('resize', updateEdges);
    updateEdges();
    return () => {
      scroll.removeEventListener('scroll', updateEdges);
      window.removeEventListener('resize', updateEdges);
      resizeObserver?.disconnect();
    };
  }, [sections, showSectionNavigation]);

  React.useEffect(() => {
    const scroll = navigationScrollRef.current;
    const current = scroll?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!scroll || !current || !showSectionNavigation) return;
    const bounds = scroll.getBoundingClientRect();
    const item = current.getBoundingClientRect();
    const rtl = window.getComputedStyle(scroll).direction === 'rtl';
    const leftSibling = rtl ? current.nextElementSibling : current.previousElementSibling;
    const rightSibling = rtl ? current.previousElementSibling : current.nextElementSibling;
    const left = bounds.left + (leftSibling ? 12 : 0);
    const right = bounds.right - (rightSibling ? 12 : 0);
    if (item.left < left) scroll.scrollBy({ left: item.left - left });
    else if (item.right > right) scroll.scrollBy({ left: item.right - right });
  }, [activeSectionId, showSectionNavigation]);

  const formSessionKey = `${displayedIdentity ?? 'new'}:${sessionEpoch}`;
  const titleNode = (
    <div className="sxw-document-modal__title">
      <span className="sxw-document-modal__title-text">
        {displayedSession.title}
      </span>
      <span className="sxw-document-modal__window-controls">
        <button
          type="button"
          className="sxw-document-modal__window-button"
          title="最小化"
          aria-label="最小化单据窗口"
          disabled={submitting}
          onClick={() => setMinimized(true)}
        >
          <MinusOutlined aria-hidden="true" />
        </button>
        <button
          type="button"
          className="sxw-document-modal__window-button sxw-document-modal__window-button--close"
          title="关闭"
          aria-label="关闭单据窗口"
          disabled={submitting}
          onClick={() => handleOpenChange(false)}
        >
          <CloseOutlined aria-hidden="true" />
        </button>
      </span>
    </div>
  );

  return (
    <>
      {minimized && resolvedOpen ? (
        <button
          type="button"
          className="sxw-document-modal__restore"
          title="点击还原"
          aria-label={`还原单据窗口：${titleText}`}
          onClick={() => setMinimized(false)}
        >
          <span className="sxw-document-modal__restore-title">{titleText}</span>
          <span className="sxw-document-modal__restore-hint">点击还原</span>
        </button>
      ) : null}
      <ModalForm<T, U>
        key={formSessionKey}
        {...rest}
        formRef={activeFormRef}
        initialValues={displayedSession.initialValues}
        params={displayedSession.params}
        request={displayedSession.request}
        onValuesChange={handleValuesChange}
        onInit={handleInit}
        onFinish={handleFinish}
        title={titleNode}
        open={resolvedOpen}
        onOpenChange={handleOpenChange}
        width={modalWidth}
        layout={rest.layout ?? 'vertical'}
        modalProps={{
          destroyOnHidden: true,
          centered: false,
          closable: false,
          ...modalProps,
          afterOpenChange: (nextOpen) => {
            modalProps?.afterOpenChange?.(nextOpen);
            if (nextOpen) captureFormBaseline();
          },
          onCancel: handleModalCancel,
          getContainer: shouldRenderInsideTab
            ? false
            : modalProps?.getContainer,
          styles: isFullScreen
            ? mergeDocumentModalStyles(modalProps?.styles, {
                overlay: overlayLayout,
              })
            : modalProps?.styles,
          style: isFullScreen
            ? mergeDocumentModalPanelStyle(modalProps?.style)
            : modalProps?.style,
          rootClassName: [
            shouldUseViewportFullscreen
              ? 'sxw-document-modal-root--viewport'
              : shouldRenderInsideTab
                ? 'sxw-document-modal-root'
                : '',
            modalProps?.rootClassName ?? '',
          ]
            .filter(Boolean)
            .join(' '),
          mask: resolveDocumentMask(modalProps?.mask, minimized),
          className: [
            isFullScreen ? 'sxw-document-modal' : '',
            // Keep the host's established selector hook during migration.
            isFullScreen ? 'document-form-modal' : '',
            modalProps?.className ?? '',
          ]
            .filter(Boolean)
            .join(' '),
          wrapClassName: [
            modalProps?.wrapClassName ?? '',
            minimized ? 'sxw-document-modal--minimized' : '',
          ]
            .filter(Boolean)
            .join(' '),
        }}
      >
        {formChildren}
      </ModalForm>
    </>
  );
}
