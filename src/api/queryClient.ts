import NetInfo from '@react-native-community/netinfo';
import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

import { ApiError } from './errors';

/** Retry queries on network/5xx only; never on 4xx. Mutations never retry (guide §10). */
function shouldRetry(failureCount: number, error: unknown) {
  if (failureCount >= 2) return false;
  if (error instanceof ApiError) {
    return error.isNetwork || (typeof error.status === 'number' && error.status >= 500);
  }
  return false;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetry,
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: true, // = app resume, via focusManager below
      refetchOnReconnect: true,
    },
    mutations: { retry: false },
  },
});

let wired = false;

/** Connect TanStack Query to app state (resume → refetch) and network status (reconnect → refetch). */
export function wireQueryClientToApp() {
  if (wired) return;
  wired = true;
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)),
  );
  AppState.addEventListener('change', (status) => {
    if (Platform.OS !== 'web') focusManager.setFocused(status === 'active');
  });
}
