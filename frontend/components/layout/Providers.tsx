'use client';

import { ApolloProvider } from '@apollo/client';
import { useState } from 'react';
import { AuthProvider } from '@/lib/auth/AuthProvider';
import { createApolloClient } from '@/lib/graphql/client';
import { ToastProvider } from '@/components/ui/toast';

export function Providers({ children }: { children: React.ReactNode }) {
  // One client per browser tab, created lazily so it never runs during SSR imports.
  const [client] = useState(createApolloClient);

  return (
    <ApolloProvider client={client}>
      <ToastProvider>
        <AuthProvider>{children}</AuthProvider>
      </ToastProvider>
    </ApolloProvider>
  );
}
