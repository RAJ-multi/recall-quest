import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  title?: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  headerAction?: ReactNode;
  variant?: 'default' | 'elevated' | 'accent-border' | 'highlight';
  className?: string;
  as?: 'section' | 'article' | 'div';
  id?: string;
}

export function Card({
  children,
  title,
  subtitle,
  icon,
  headerAction,
  variant = 'default',
  className = '',
  as: Component = 'section',
  id,
}: CardProps) {
  const hasHeader = title || subtitle || icon || headerAction;

  return (
    <Component
      id={id}
      className={`dashboard-card dashboard-card--${variant} ${className}`.trim()}
    >
      {hasHeader && (
        <div className="dashboard-card__header">
          <div className="dashboard-card__title-group">
            {icon && <div className="dashboard-card__icon-wrap">{icon}</div>}
            <div>
              {title && <h2 className="dashboard-card__title">{title}</h2>}
              {subtitle && <p className="dashboard-card__subtitle">{subtitle}</p>}
            </div>
          </div>
          {headerAction && (
            <div className="dashboard-card__action">{headerAction}</div>
          )}
        </div>
      )}
      <div className="dashboard-card__body">{children}</div>
    </Component>
  );
}

