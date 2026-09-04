export type TransactionStatus = 'SETTLED' | 'REJECTED' | 'DUPLICATE' | 'INVALID' | 'PENDING';

export interface Transaction {
  id: number;
  senderVpa: string;
  receiverVpa: string;
  amount: number;
  status: TransactionStatus;
  bridgeNodeId: string;
  hopCount: number;
  settledAt: string;
}

export interface TransactionLedgerProps {
  transactions: Transaction[];
}