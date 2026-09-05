export interface PaymentForm {
  sender: string;
  receiver: string;
  amount: string;
  pin: string;
}

export const SENDER_OPTIONS = [
  { value: 'alice@upi', label: 'alice@upi' },
  { value: 'bob@upi', label: 'bob@upi' },
  { value: 'carol@upi', label: 'carol@upi' },
  { value: 'dave@upi', label: 'dave@upi' },
] as const;

export const RECEIVER_OPTIONS = [
  { value: 'alice@upi', label: 'alice@upi' },
  { value: 'bob@upi', label: 'bob@upi' },
  { value: 'carol@upi', label: 'carol@upi' },
  { value: 'dave@upi', label: 'dave@upi' },
] as const;