'use client';

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { ArrowRight, ArrowClockwise, Upload, Trash } from '@phosphor-icons/react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary: 'bg-[var(--success-green)] text-white hover:bg-[var(--success-green)]/90 active:bg-[var(--success-green)] active:scale-[0.98]',
  secondary: 'bg-[var(--primary-blue)] text-white hover:bg-[var(--primary-blue)]/90 active:bg-[var(--primary-blue)] active:scale-[0.98]',
  danger: 'bg-[var(--danger-red)] text-white hover:bg-[var(--danger-red)]/90 active:bg-[var(--danger-red)] active:scale-[0.98]',
  ghost: 'bg-transparent text-[var(--text-primary)] hover:bg-[var(--card-border)] active:bg-[var(--card-border)] active:scale-[0.98]',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'h-7 px-3 text-[12px] gap-1.5',
  md: 'h-8 px-4 text-[13px] gap-2',
};

const iconComponentMap: Record<string, React.ComponentType<{ className?: string }>> = {
  'arrow-right': ArrowRight,
  'refresh': ArrowClockwise,
  'upload': Upload,
  'trash': Trash,
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'secondary', size = 'md', icon, iconPosition = 'left', loading, children, className = '', disabled, ...props }, ref) => {
    const Icon = icon && typeof icon === 'string' ? iconComponentMap[icon] : null;

    return (
      <button
        ref={ref}
        type="button"
        disabled={disabled || loading}
        className={`
          inline-flex items-center justify-center font-medium rounded-[var(--radius-button)]
          transition-all duration-150 ease-out
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-blue)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]
          disabled:opacity-50 disabled:cursor-not-allowed
          ${variantStyles[variant]}
          ${sizeStyles[size]}
          ${className}
        `}
        {...props}
      >
        {loading ? (
          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
        ) : (
          <>
            {Icon && iconPosition === 'left' && <Icon className="h-3.5 w-3.5 flex-shrink-0" />}
            {children}
            {Icon && iconPosition === 'right' && <Icon className="h-3.5 w-3.5 flex-shrink-0" />}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';