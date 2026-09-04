import { Device } from '@/types/mesh';
import { Account } from '@/types/account';
import { Transaction } from '@/types/transaction';
import { ActivityEvent } from '@/types/activity';
import { PaymentForm } from '@/types/payment';

export const initialDevices: Device[] = [
  { id: 'phone-bridge', name: 'phone-bridge', status: '4G', packetCount: 0, isBridge: true },
  { id: 'phone-alice', name: 'phone-alice', status: 'OFFLINE', packetCount: 0 },
  { id: 'phone-stranger2', name: 'phone-stranger2', status: 'OFFLINE', packetCount: 0 },
  { id: 'phone-stranger1', name: 'phone-stranger1', status: 'OFFLINE', packetCount: 0 },
  { id: 'phone-stranger3', name: 'phone-stranger3', status: 'OFFLINE', packetCount: 0 },
];

export const initialAccounts: Account[] = [
  { vpa: 'alice@demo', holder: 'Alice', balance: 5000.00 },
  { vpa: 'bob@demo', holder: 'Bob', balance: 1000.00 },
  { vpa: 'carol@demo', holder: 'Carol', balance: 2500.00 },
  { vpa: 'dave@demo', holder: 'Dave', balance: 500.00 },
];

export const initialTransactions: Transaction[] = [];

export const initialActivityEvents: ActivityEvent[] = [];

export const initialPaymentForm: PaymentForm = {
  sender: 'alice@demo',
  receiver: 'bob@demo',
  amount: '500',
  pin: '1234',
};

export const formatBalance = (balance: number): string => {
  return `₹${balance.toFixed(2)}`;
};

export const formatTimestamp = (): string => {
  const now = new Date();
  return now.toLocaleTimeString('en-GB', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

export const GOSSIP_PATH = [
  'phone-alice',
  'phone-stranger1',
  'phone-stranger2',
  'phone-stranger3',
  'phone-bridge',
];