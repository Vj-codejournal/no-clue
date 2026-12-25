import { ApiError } from '@by/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { App } from './App.tsx';
import { ToastProvider } from './toast.tsx';

const client = new QueryClient({
  defaultOptions: {
    queries: {
      // Only a dropped connection or a server fault is worth asking again.
      retry: (failures, error) => failures < 2 && error instanceof ApiError && ['network', 'server'].includes(error.code),
    },
  },
});

export const Root = () => (
  <StrictMode>
    <QueryClientProvider client={client}>
      <ToastProvider>
        <App />
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>
);
