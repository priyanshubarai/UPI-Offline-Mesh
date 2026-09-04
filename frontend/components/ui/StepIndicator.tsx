'use client';

import { type HTMLAttributes } from 'react';

export interface StepIndicatorProps extends HTMLAttributes<HTMLDivElement> {
  step: number;
  size?: 'sm' | 'md' | 'lg';
}

export const StepIndicator = ({ step, size = 'md', className = '', ...props }: StepIndicatorProps) => {
  const sizeStyles = {
    sm: 'w-5 h-5 text-[10px]',
    md: 'w-6 h-6 text-[11px]',
    lg: 'w-7 h-7 text-[13px]',
  };

  return (
    <div
      className={`
        flex items-center justify-center font-semibold text-[var(--primary-blue)]
        border border-[var(--primary-blue)] rounded-full
        flex-shrink-0
        ${sizeStyles[size]}
        ${className}
      `}
      {...props}
    >
      {step}
    </div>
  );
};