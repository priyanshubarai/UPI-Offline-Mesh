'use client';

import { QueryProvider } from '@/lib/query/Provider';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryProvider>
      {children}
    </QueryProvider>
  );
}