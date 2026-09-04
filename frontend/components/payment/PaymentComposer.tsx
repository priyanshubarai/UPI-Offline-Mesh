'use client';

import { PaymentForm, SENDER_OPTIONS, RECEIVER_OPTIONS } from '@/types/payment';
import { Button, Input, Select } from '@/components/ui';

interface PaymentComposerProps {
  form: PaymentForm;
  onChange: (field: keyof PaymentForm, value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
}

export const PaymentComposer = ({ form, onChange, onSubmit, disabled }: PaymentComposerProps) => {
  return (
    <div className="flex items-center gap-2 flex-nowrap">
      <Select
        value={form.sender}
        onChange={(e) => onChange('sender', e.target.value)}
        options={SENDER_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
        placeholder="Sender"
        disabled={disabled}
        className="w-[140px]"
      />
      <span className="text-[var(--text-muted)] text-[13px] flex-shrink-0">→</span>
      <Select
        value={form.receiver}
        onChange={(e) => onChange('receiver', e.target.value)}
        options={RECEIVER_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
        placeholder="Receiver"
        disabled={disabled}
        className="w-[140px]"
      />
      <Input
        type="number"
        value={form.amount}
        onChange={(e) => onChange('amount', e.target.value)}
        placeholder="Amount"
        disabled={disabled}
        className="w-[80px]"
        inputMode="numeric"
      />
      <Input
        type="password"
        value={form.pin}
        onChange={(e) => onChange('pin', e.target.value)}
        placeholder="PIN"
        disabled={disabled}
        className="w-[70px]"
        inputMode="numeric"
        maxLength={4}
      />
      <Button
        variant="primary"
        icon="arrow-right"
        iconPosition="right"
        onClick={onSubmit}
        disabled={disabled}
        className="whitespace-nowrap"
      >
        Inject into Mesh
      </Button>
    </div>
  );
};