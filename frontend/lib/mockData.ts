import { Device } from '@/types/mesh';
import { Account } from '@/types/account';
import { Transaction } from '@/types/transaction';
import { ActivityEvent } from '@/types/activity';
import { PaymentForm } from '@/types/payment';
import { MeshTopology } from '@/types/mesh';

export const initialDevices: Device[] = [
  { id: 'alice', name: 'Alice', has4G: false, packetCount: 0, type: 'user' },
  { id: 'bob', name: 'Bob', has4G: false, packetCount: 0, type: 'user' },
  { id: 'carol', name: 'Carol', has4G: false, packetCount: 0, type: 'user' },
  { id: 'dave', name: 'Dave', has4G: false, packetCount: 0, type: 'user' },
  { id: 'stranger1', name: 'Stranger 1', has4G: false, packetCount: 0, type: 'stranger' },
  { id: 'stranger2', name: 'Stranger 2', has4G: false, packetCount: 0, type: 'stranger' },
  { id: 'stranger3', name: 'Stranger 3', has4G: false, packetCount: 0, type: 'stranger' },
  { id: 'stranger4', name: 'Stranger 4', has4G: false, packetCount: 0, type: 'stranger' },
];

export const initialAccounts: Account[] = [
  { vpa: 'alice@upi', holder: 'Alice', balance: 5000.00 },
  { vpa: 'bob@upi', holder: 'Bob', balance: 3000.00 },
  { vpa: 'carol@upi', holder: 'Carol', balance: 4000.00 },
  { vpa: 'dave@upi', holder: 'Dave', balance: 3500.00 },
];

export const initialTransactions: Transaction[] = [];

export const initialActivityEvents: ActivityEvent[] = [];

export const initialPaymentForm: PaymentForm = {
  sender: 'alice@upi',
  receiver: 'bob@upi',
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

export const initialTopology: MeshTopology = {
  alice: ['stranger1', 'stranger2', 'dave'],
  bob: ['stranger1', 'stranger2', 'stranger3'],
  carol: ['stranger2', 'stranger4'],
  dave: ['alice', 'stranger3', 'stranger4'],
  stranger1: ['alice', 'bob', 'stranger2', 'stranger3'],
  stranger2: ['alice', 'bob', 'stranger1', 'stranger3', 'carol'],
  stranger3: ['bob', 'stranger1', 'stranger2', 'stranger4', 'dave'],
  stranger4: ['carol', 'dave', 'stranger3'],
};