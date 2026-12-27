import './styles/app.css';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { router } from './app/router';
import { UpdatePrompt } from './app/update-prompt';
import { listenForInstall } from './features/ajustes/install';
import { GateProvider } from './features/contas/gate';
import { createQueryClient, persistOptions } from './shared/api/query-client';
import { followSystemTheme } from './shared/lib/theme';
import { ToastProvider } from './shared/ui/toasts';

followSystemTheme();
listenForInstall();

const root = document.getElementById('root');
if (!root) throw new Error('Falta o elemento #root no index.html.');

createRoot(root).render(
  <StrictMode>
    <PersistQueryClientProvider client={createQueryClient()} persistOptions={persistOptions}>
      <ToastProvider>
        <GateProvider>
          <RouterProvider router={router} />
        </GateProvider>
        <UpdatePrompt />
      </ToastProvider>
    </PersistQueryClientProvider>
  </StrictMode>,
);
