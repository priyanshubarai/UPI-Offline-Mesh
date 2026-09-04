import { apiClient } from './client';
import type { BackendTransaction, TransactionsResponseData } from './types';

export async function getTransactions(): Promise<BackendTransaction[]> {
  const response = await apiClient.get<{ success: boolean; data: TransactionsResponseData }>(
    '/info/transactions'
  );
  return response.data.transactions;
}