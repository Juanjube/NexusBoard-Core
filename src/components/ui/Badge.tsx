import React from 'react';

export type BadgeVariant =
  | 'default'
  | 'primary'
  | 'success'
  | 'warning'
  | 'info'
  | 'danger'
  | 'outline';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  icon?: string;
  dot?: boolean;
}

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-surface-container-high text-on-surface-variant border-outline-variant/40',
  primary: 'bg-primary-container/80 text-on-primary-container border-primary/30',
  success: 'bg-success-container text-on-success-container border-success/30',
  warning: 'bg-warning-container text-on-warning-container border-warning/30',
  info: 'bg-info-container text-on-info-container border-info/30',
  danger: 'bg-danger-container text-on-danger-container border-danger/30',
  outline: 'bg-transparent text-on-surface-variant border-outline-variant/60',
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-outline',
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  info: 'bg-info',
  danger: 'bg-danger',
  outline: 'bg-outline',
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'default',
  icon,
  dot = false,
  className = '',
  children,
  ...rest
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-semibold leading-4 whitespace-nowrap shrink-0 ${BADGE_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {dot && (
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${DOT_CLASSES[variant]}`}
          aria-hidden="true"
        />
      )}
      {icon && (
        <span className="material-symbols-outlined text-[13px] shrink-0" aria-hidden="true">
          {icon}
        </span>
      )}
      {children}
    </span>
  );
};
