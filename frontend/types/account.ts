export interface Account {
  vpa: string;
  holder: string;
  balance: number;
}

export interface AccountBalancesProps {
  accounts: Account[];
  idempotencyCacheEntries: number;
}