import { useQuery } from '@tanstack/react-query';
import { getAccounts } from '@/api/accounts.api';
import { queryKeys } from '../queryKeys';

export function useAccounts() {
  return useQuery({
    queryKey: queryKeys.accounts,
    queryFn: getAccounts,
  });
}