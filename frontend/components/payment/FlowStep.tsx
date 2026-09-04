'use client';

import { Button, StepIndicator } from '@/components/ui';

type StepStatus = 'completed' | 'active' | 'pending';

interface FlowStepProps {
  step: number;
  title: string;
  children?: React.ReactNode;
  explanation?: string;
  buttonLabel?: string;
  buttonIcon?: 'refresh' | 'upload' | 'arrow-right';
  buttonVariant?: 'primary' | 'secondary';
  onButtonClick?: () => void;
  buttonDisabled?: boolean;
  stepIndicatorSize?: 'sm' | 'md' | 'lg';
  status?: StepStatus;
}

export const FlowStep = ({
  step,
  title,
  children,
  explanation,
  buttonLabel,
  buttonIcon,
  buttonVariant = 'secondary',
  onButtonClick,
  buttonDisabled,
  stepIndicatorSize = 'md',
  status = 'pending',
}: FlowStepProps) => {
  const isCompleted = status === 'completed';
  const isActive = status === 'active';

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 bg-[var(--step-bg)] border border-[var(--card-border)] rounded-[var(--radius-input)]">
      <StepIndicator step={step} size={stepIndicatorSize} className={isCompleted ? 'text-[var(--success-green)] border-[var(--success-green)]' : isActive ? 'text-[var(--primary-blue)] border-[var(--primary-blue)]' : ''} />
      <span className={`text-[14px] font-semibold flex-shrink-0 ${isCompleted ? 'text-[var(--success-green)]' : isActive ? 'text-[var(--primary-blue)]' : 'text-[var(--text-primary)]'}`}>
        {title}
        {isCompleted && <span className="ml-2 text-[10px] text-[var(--success-green)]">✓</span>}
      </span>
      <div className="flex items-center gap-3 flex-shrink-0">
        {children}
        {buttonLabel && (
          <Button
            variant={buttonVariant}
            icon={buttonIcon}
            iconPosition="left"
            onClick={onButtonClick}
            disabled={buttonDisabled}
            className="whitespace-nowrap flex-shrink-0"
          >
            {buttonLabel}
          </Button>
        )}
      </div>
      {explanation && (
        <p className="text-[11px] text-[var(--text-muted)] sm:ml-10 mt-2 sm:mt-0 flex-shrink-0 w-full sm:w-auto">
          {explanation}
        </p>
      )}
    </div>
  );
};