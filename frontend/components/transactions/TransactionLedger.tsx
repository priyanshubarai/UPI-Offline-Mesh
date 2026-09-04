'use client';

import { TransactionStatus, TransactionLedgerProps } from '@/types/transaction';
import { Card, CardHeader, CardTitle, CardContent, Badge } from '@/components/ui';
import { BadgeVariant } from '@/components/ui/Badge';
import { formatBalance } from '@/lib/mockData';

interface TransactionLedgerPropsExtended extends TransactionLedgerProps {
  isLoading?: boolean;
  error?: Error | null;
}

const statusBadgeMap: Record<TransactionStatus, BadgeVariant> = {
  SETTLED: 'success',
  REJECTED: 'rejected',
  DUPLICATE: 'duplicate',
  INVALID: 'invalid',
  PENDING: 'pending',
};

const statusLabels: Record<TransactionStatus, string> = {
  SETTLED: 'SETTLED',
  REJECTED: 'REJECTED',
  DUPLICATE: 'DUPLICATE',
  INVALID: 'INVALID',
  PENDING: 'PENDING',
};

export const TransactionLedger = ({ transactions, isLoading, error }: TransactionLedgerPropsExtended) => {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>TRANSACTION LEDGER</CardTitle>
        </CardHeader>
        <CardContent className="py-8 text-center">
          <p className="text-[var(--text-muted)] text-[13px]">
            Loading transactions...
          </p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>TRANSACTION LEDGER</CardTitle>
        </CardHeader>
        <CardContent className="py-8 text-center">
          <p className="text-[var(--danger-red)] text-[13px]">
            Unable to load transactions: {error.message}
          </p>
        </CardContent>
      </Card>
    );
  }

  if (transactions.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>TRANSACTION LEDGER</CardTitle>
        </CardHeader>
        <CardContent className="py-8 text-center">
          <p className="text-[var(--text-muted)] text-[13px]">
            No transactions yet. Inject a payment to see it here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>TRANSACTION LEDGER</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left" role="table">
            <thead>
              <tr className="border-b border-[var(--card-border)]">
                <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-[0.1em] w-[50px]">
                  ID
                </th>
                <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-[0.1em]">
                  FROM
                </th>
                <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-[0.1em]">
                  TO
                </th>
                <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-[0.1em] w-[100px]">
                  AMOUNT
                </th>
                <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-[0.1em] w-[100px]">
                  STATUS
                </th>
                <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-[0.1em]">
                  BRIDGE
                </th>
                <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-[0.1em] w-[60px]">
                  HOPS
                </th>
                <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-[0.1em]">
                  SETTLED
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--card-border)]">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-[var(--card-bg)]/50 transition-colors">
                  <td className="px-4 py-2.5 font-mono text-[12px] text-[var(--text-secondary)]">
                    #{tx.id}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[13px] text-[var(--text-primary)]">
                    {tx.senderVpa}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[13px] text-[var(--text-primary)]">
                    {tx.receiverVpa}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[13px] text-[var(--success-green)] tabular-nums">
                    {formatBalance(tx.amount)}
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge variant={statusBadgeMap[tx.status]} size="sm">
                      {statusLabels[tx.status]}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[12px] text-[var(--text-primary)]">
                    {tx.bridgeNodeId}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[13px] text-[var(--text-primary)] tabular-nums">
                    {tx.hopCount}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[12px] text-[var(--text-muted)]">
                    {tx.settledAt}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
};