import type { CSSProperties, ReactNode } from 'react';
import { theme as antdTheme } from 'antd';
import { PageHeader, type PageHeaderProps } from './PageHeader';
import { useWorkspaceFrame } from '../theme/WorkspaceFrame';

/** Who owns the workspace frame around a page. `inherit` follows the provider default. */
export type ScreenFrame = 'inherit' | 'page' | 'none';

export type ScreenContainerProps = {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Use `section` when the application shell already provides the main landmark. */
  as?: 'main' | 'section';
  /** `page` owns the workspace gutter; `none` assumes the host shell owns it. */
  frame?: ScreenFrame;
  /** Fill the parent height so descendants can consume the remaining space. */
  fill?: boolean;
};

const resolveFrame = (
  frame: ScreenFrame,
  providerFrame: 'container' | 'host',
): Exclude<ScreenFrame, 'inherit'> => {
  if (frame !== 'inherit') return frame;
  return providerFrame === 'host' ? 'none' : 'page';
};

export function ScreenContainer({
  children,
  className,
  style,
  as = 'main',
  frame = 'inherit',
  fill = false,
}: ScreenContainerProps) {
  const providerFrame = useWorkspaceFrame();
  const resolvedFrame = resolveFrame(frame, providerFrame);
  const Element = as;
  return (
    <Element
      className={[
        'sxw-screen',
        resolvedFrame === 'none' ? 'sxw-screen--frame-none' : null,
        fill ? 'sxw-screen--fill' : null,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={style}
    >
      {children}
    </Element>
  );
}

export type ListScreenContainerProps = Omit<ScreenContainerProps, 'children'> & {
  /** Use the standard horizontal inset inside the list surface. Defaults to true. */
  inlineInset?: boolean;
  title?: string;
  headingLevel?: PageHeaderProps['headingLevel'];
  /** Hide the visual title but preserve its semantic heading. Defaults to true for list pages. */
  titleVisuallyHidden?: boolean;
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumbs?: PageHeaderProps['breadcrumbs'];
  /** Route-level controls shown after the page header and before the list toolbar. */
  pageToolbar?: ReactNode;
  /** Route-level notices or summary content shown before the list toolbar. */
  pageContentBefore?: ReactNode;
  toolbar?: ReactNode;
  children: ReactNode;
};

export function ListScreenContainer({
  title,
  headingLevel,
  titleVisuallyHidden = true,
  description,
  actions,
  breadcrumbs,
  pageToolbar,
  pageContentBefore,
  toolbar,
  children,
  className,
  as,
  frame,
  fill,
  inlineInset = true,
  style,
}: ListScreenContainerProps) {
  const { token } = antdTheme.useToken();

  return (
    <ScreenContainer
      as={as}
      frame={frame}
      fill={fill}
      style={{ backgroundColor: token.colorBgContainer, ...style }}
      className={[
        'sxw-list-screen',
        inlineInset ? 'sxw-list-screen--inline-inset' : null,
        className,
      ].filter(Boolean).join(' ')}
    >
      {title || description || breadcrumbs?.length || actions ? (
        <PageHeader
          title={title}
          headingLevel={headingLevel}
          titleVisuallyHidden={titleVisuallyHidden}
          description={description}
          actions={actions}
          breadcrumbs={breadcrumbs}
        />
      ) : null}
      {pageToolbar ? (
        <div
          className="sxw-list-screen__toolbar sxw-list-screen__toolbar--page"
          style={{ minWidth: 0, flexWrap: 'wrap', gap: 8 }}
        >
          {pageToolbar}
        </div>
      ) : null}
      {pageContentBefore ? (
        <div className="sxw-list-screen__content-before">
          {pageContentBefore}
        </div>
      ) : null}
      {toolbar ? (
        <div
          className="sxw-list-screen__toolbar"
          style={{ minWidth: 0, flexWrap: 'wrap', gap: 8 }}
        >
          {toolbar}
        </div>
      ) : null}
      <section
        className={[
          'sxw-list-screen__results',
          fill ? 'sxw-list-screen__results--fill' : null,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {children}
      </section>
    </ScreenContainer>
  );
}

export type StickyActionBarProps = {
  children: ReactNode;
  className?: string;
};

export function StickyActionBar({ children, className }: StickyActionBarProps) {
  return (
    <footer className={['sxw-sticky-action-bar', className].filter(Boolean).join(' ')}>
      {children}
    </footer>
  );
}

export type FormScreenContainerProps = {
  title?: string;
  headingLevel?: PageHeaderProps['headingLevel'];
  description?: ReactNode;
  breadcrumbs?: PageHeaderProps['breadcrumbs'];
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  as?: 'main' | 'section';
  frame?: ScreenFrame;
  fill?: boolean;
};

export function FormScreenContainer({
  title,
  headingLevel,
  description,
  breadcrumbs,
  children,
  footer,
  className,
  as,
  frame,
  fill,
}: FormScreenContainerProps) {
  return (
    <ScreenContainer
      as={as}
      frame={frame}
      fill={fill}
      className={['sxw-form-screen', className].filter(Boolean).join(' ')}
    >
      {title ? <PageHeader title={title} headingLevel={headingLevel} description={description} breadcrumbs={breadcrumbs} /> : null}
      <div className="sxw-form-screen__scroll">{children}</div>
      {footer ? <StickyActionBar>{footer}</StickyActionBar> : null}
    </ScreenContainer>
  );
}

export type DetailScreenContainerProps = {
  title?: string;
  headingLevel?: PageHeaderProps['headingLevel'];
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumbs?: PageHeaderProps['breadcrumbs'];
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  as?: 'main' | 'section';
  frame?: ScreenFrame;
  fill?: boolean;
};

export function DetailScreenContainer({
  title,
  headingLevel,
  description,
  actions,
  breadcrumbs,
  children,
  footer,
  className,
  as,
  frame,
  fill,
}: DetailScreenContainerProps) {
  return (
    <ScreenContainer
      as={as}
      frame={frame}
      fill={fill}
      className={['sxw-detail-screen', className].filter(Boolean).join(' ')}
    >
      {title ? (
        <PageHeader
          title={title}
          headingLevel={headingLevel}
          description={description}
          actions={actions}
          breadcrumbs={breadcrumbs}
        />
      ) : null}
      <div className="sxw-detail-screen__scroll">{children}</div>
      {footer ? <StickyActionBar>{footer}</StickyActionBar> : null}
    </ScreenContainer>
  );
}
