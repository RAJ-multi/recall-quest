import type { ReactNode } from 'react';

export type BadgeVariant = 'violet' | 'emerald' | 'amber' | 'rose' | 'neutral';

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  icon?: ReactNode;
  className?: string;
}

export function Badge({
  children,
  variant = 'neutral',
  size = 'sm',
  icon,
  className = '',
}: BadgeProps) {
  const variantClass = `badge--${variant}`;
  const sizeClass = size === 'md' ? 'badge--md' : 'badge--sm';

  return (
    <span className={`badge ${variantClass} ${sizeClass} ${className}`.trim()}>
      {icon && <span className="badge__icon">{icon}</span>}
      <span className="badge__text">{children}</span>
    </span>
  );
}

