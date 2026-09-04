export interface PaymentForm {
  sender: string;
  receiver: string;
  amount: string;
  pin: string;
}

export const SENDER_OPTIONS = [
  { value: 'alice@demo', label: 'alice@demo' },
  { value: 'bob@demo', label: 'bob@demo' },
  { value: 'carol@demo', label: 'carol@demo' },
  { value: 'dave@demo', label: 'dave@demo' },
] as const;

export const RECEIVER_OPTIONS = [
  { value: 'alice@demo', label: 'alice@demo' },
  { value: 'bob@demo', label: 'bob@demo' },
  { value: 'carol@demo', label: 'carol@demo' },
  { value: 'dave@demo', label: 'dave@demo' },
] as const;