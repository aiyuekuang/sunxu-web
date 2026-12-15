import { CloseOutlined, MinusOutlined } from '@ant-design/icons';
import { ModalForm, type ModalFormProps } from '@ant-design/pro-components';
import { App, type FormInstance, type ModalProps } from 'antd';
import React from 'react';
import {
  mergeDocumentModalPanelStyle,
  mergeDocumentModalStyles,
} from '../../documentModalStyles';
import {
  registerDocumentModalFormLeaveGuard,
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

type DocumentSection = {
  id: string;
  label: string;
  element: HTMLElement;
};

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

  const dirtyRef = React.useRef(false);
  const submittingRef = React.useRef(false);
  const promptRef = React.useRef<'close' | 'switch' | null>(null);
  const closeAcceptedRef = React.useRef(false);
  const pendingModalCancelRef = React.useRef<(() => void) | null>(null);
  const draftValuesRef = React.useRef<Partial<T> | null>(null);
  const pendingExternalValuesRef = React.useRef<Partial<T> | null>(null);
  const preserveExternalValuesTimerRef = React.useRef<number | null>(null);
  const previousRequestedOpenRef = React.useRef(open ?? internalOpen);
  const formMainRef = React.useRef<HTMLDivElement>(null);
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
    const form = rest.form ?? rest.formRef?.current;
    return form as FormInstance<T> | undefined;
  }, [rest.form, rest.formRef]);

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
    setDirtyState(true);
    onValuesChange?.(...args);
    const form = getExternalForm();
    if (form) draftValuesRef.current = form.getFieldsValue(true) as Partial<T>;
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

  const formChildren =
    isFullScreen && typeof displayedSession.children !== 'function' ? (
      <div className="sxw-document-modal__form-content document-form-content">
        <nav
          className="sxw-document-modal__section-navigation"
          aria-label="表单分组导航"
          hidden={!showSectionNavigation}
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
                  12;
                const behavior = window.matchMedia(
                  '(prefers-reduced-motion: reduce)',
                ).matches
                  ? 'auto'
                  : 'smooth';
                body.scrollTo({ top, behavior });
                setActiveSectionId(section.id);
              }}
            >
              {section.label}
            </button>
          ))}
        </nav>
        <div className="sxw-document-modal__form-main" ref={formMainRef}>
          {displayedSession.children}
        </div>
      </div>
    ) : (
      displayedSession.children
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

    refreshSections();
    const mutationObserver = new MutationObserver(refreshSections);
    mutationObserver.observe(main, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'],
    });
    const resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(refreshSections);
    resizeObserver?.observe(body);
    resizeObserver?.observe(main);

    return () => {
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
    if (!main || !body || sections.length === 0) return;

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          const visibleSections = entries
            .filter((entry) => entry.isIntersecting)
            .sort(
              (left, right) =>
                left.boundingClientRect.top - right.boundingClientRect.top,
            );
          const id = visibleSections[0]?.target.id;
          if (id) setActiveSectionId(id);
        },
        {
          root: body,
          rootMargin: '-12% 0px -76% 0px',
          threshold: 0,
        },
      );

      sections.forEach((section) => observer.observe(section.element));
      return () => observer.disconnect();
    }

    const updateActiveSection = () => {
      const bodyTop = body.getBoundingClientRect().top;
      const current = [...sections]
        .reverse()
        .find(
          (section) =>
            section.element.getBoundingClientRect().top <= bodyTop + 48,
        );
      if (current) setActiveSectionId(current.id);
    };
    body.addEventListener('scroll', updateActiveSection, { passive: true });
    updateActiveSection();
    return () => body.removeEventListener('scroll', updateActiveSection);
  }, [sections]);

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
        initialValues={displayedSession.initialValues}
        params={displayedSession.params}
        request={displayedSession.request}
        onValuesChange={handleValuesChange}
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
