import { useQuery } from '@tanstack/react-query';
import { getTransactions } from '@/api/transactions.api';
import { queryKeys } from '../queryKeys';

export function useTransactions() {
  return useQuery({
    queryKey: queryKeys.transactions,
    queryFn: getTransactions,
  });
}