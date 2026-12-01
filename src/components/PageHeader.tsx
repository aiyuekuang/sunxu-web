import type { CSSProperties, ReactNode } from 'react';
import { Breadcrumb, Typography } from 'antd';
import type { BreadcrumbProps } from 'antd';

export type PageHeaderProps = {
  title?: string;
  headingLevel?: 1 | 2 | 3;
  /** Keep the semantic heading for assistive technology without showing a separate visual page header. */
  titleVisuallyHidden?: boolean;
  description?: ReactNode;
  breadcrumbs?: BreadcrumbProps['items'];
  actions?: ReactNode;
  className?: string;
};

const visuallyHiddenTitleStyle: CSSProperties = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  padding: 0,
  margin: '-1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  border: 0,
};

export function PageHeader({
  title,
  headingLevel = 1,
  titleVisuallyHidden = false,
  description,
  breadcrumbs,
  actions,
  className,
}: PageHeaderProps) {
  const hasVisibleContent =
    (!!title && !titleVisuallyHidden) ||
    !!description ||
    !!breadcrumbs?.length ||
    !!actions;

  if (!hasVisibleContent) {
    return title && titleVisuallyHidden ? (
      <Typography.Title level={headingLevel} style={visuallyHiddenTitleStyle}>
        {title}
      </Typography.Title>
    ) : null;
  }

  return (
    <header className={['sxw-page-header', className].filter(Boolean).join(' ')}>
      {breadcrumbs?.length ? <Breadcrumb items={breadcrumbs} /> : null}
      <div className="sxw-page-header__row">
        <div className="sxw-page-header__copy">
          {title ? (
            <Typography.Title
              level={headingLevel}
              className="sxw-page-header__title"
              style={titleVisuallyHidden ? visuallyHiddenTitleStyle : undefined}
            >
              {title}
            </Typography.Title>
          ) : null}
          {description ? (
            <Typography.Paragraph className="sxw-page-header__description">
              {description}
            </Typography.Paragraph>
          ) : null}
        </div>
        {actions ? <div className="sxw-page-header__actions">{actions}</div> : null}
      </div>
    </header>
  );
}
