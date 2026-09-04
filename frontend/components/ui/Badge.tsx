'use client';

import { type HTMLAttributes } from 'react';

export type BadgeVariant = '4g' | 'offline' | 'step' | 'idle' | 'success' | 'rejected' | 'duplicate' | 'invalid' | 'pending';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant: BadgeVariant;
  size?: 'sm' | 'md';
}

const variantStyles: Record<BadgeVariant, string> = {
  '4g': 'bg-[var(--badge-4g-bg)] text-[var(--badge-4g-text)] border border-[var(--badge-4g-text)]/30',
  offline: 'bg-[var(--badge-offline-bg)] text-[var(--badge-offline-text)] border border-[var(--card-border)]',
  step: 'bg-transparent text-[var(--primary-blue)] border border-[var(--primary-blue)]',
  idle: 'bg-[var(--badge-offline-bg)] text-[var(--text-muted)] border border-[var(--card-border)]',
  success: 'bg-[#0D2B1F] text-[var(--success-green)] border border-[var(--success-green)]/30',
  rejected: 'bg-[#2B0D0D] text-[var(--danger-red)] border border-[var(--danger-red)]/30',
  duplicate: 'bg-[#2B1F0D] text-[#F5A623] border border-[#F5A623]/30',
  invalid: 'bg-[#2B0D1F] text-[#EF5350] border border-[#EF5350]/30',
  pending: 'bg-[#0D1F2B] text-[var(--primary-blue)] border border-[var(--primary-blue)]/30',
};

const sizeStyles: Record<'sm' | 'md', string> = {
  sm: 'px-2 py-0.5 text-[10px]',
  md: 'px-2.5 py-1 text-[11px]',
};

export const Badge = ({ variant, size = 'sm', className = '', children, ...props }: BadgeProps) => {
  return (
    <span
      className={`
        inline-flex items-center font-medium rounded-[var(--radius-badge)]
        ${variantStyles[variant]}
        ${sizeStyles[size]}
        ${className}
      `}
      {...props}
    >
      {children}
    </span>
  );
};