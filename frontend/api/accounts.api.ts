import { apiClient } from './client';
import type { BackendAccount, AccountsResponseData } from './types';

export async function getAccounts(): Promise<BackendAccount[]> {
  const response = await apiClient.get<{ success: boolean; data: AccountsResponseData }>(
    '/info/accounts'
  );
  return response.data.accounts;
}