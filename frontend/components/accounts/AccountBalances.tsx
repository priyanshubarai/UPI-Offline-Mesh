'use client';

import { AccountBalancesProps } from '@/types/account';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui';
import { formatBalance } from '@/lib/mockData';

interface AccountBalancesPropsExtended extends AccountBalancesProps {
  isLoading?: boolean;
  error?: Error | null;
}

export const AccountBalances = ({ accounts, idempotencyCacheEntries, isLoading, error }: AccountBalancesPropsExtended) => {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>ACCOUNT BALANCES</CardTitle>
        </CardHeader>
        <CardContent className="py-8 text-center">
          <p className="text-[var(--text-muted)] text-[13px]">
            Loading accounts...
          </p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>ACCOUNT BALANCES</CardTitle>
        </CardHeader>
        <CardContent className="py-8 text-center">
          <p className="text-[var(--danger-red)] text-[13px]">
            Unable to load accounts: {error.message}
          </p>
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>ACCOUNT BALANCES</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left" role="table">
            <thead>
              <tr className="border-b border-[var(--card-border)]">
                <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-[0.1em]">
                  VPA
                </th>
                <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-[0.1em]">
                  HOLDER
                </th>
                <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-[0.1em]">
                  BALANCE
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--card-border)]">
              {accounts.map((account) => (
                <tr key={account.vpa} className="hover:bg-[var(--card-bg)]/50 transition-colors">
                  <td className="px-4 py-2.5 font-mono text-[13px] text-[var(--text-primary)]">
                    {account.vpa}
                  </td>
                  <td className="px-4 py-2.5 text-[13px] text-[var(--text-primary)]">
                    {account.holder}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[13px] text-[var(--success-green)] tabular-nums">
                    {formatBalance(account.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-[var(--card-border)]">
          <p className="font-mono text-[11px] text-[var(--text-muted)]">
            idempotency cache: {idempotencyCacheEntries} entr{idempotencyCacheEntries !== 1 ? 'ies' : 'y'}
          </p>
        </div>
      </CardContent>
    </Card>
  );
};