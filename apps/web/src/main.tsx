import './zod.ts';
import './styles/base.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@by/shared';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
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

const root = document.getElementById('root');
if (!root) throw new Error('The page has no #root');
createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <ToastProvider>
        <App />
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);
