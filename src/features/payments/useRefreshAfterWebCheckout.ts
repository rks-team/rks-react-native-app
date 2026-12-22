import { useEffect } from 'react';
import { AppState, Linking } from 'react-native';

import { queryKeys } from '@/api/endpoints';
import { queryClient } from '@/api/queryClient';
import { logger } from '@/lib/logger';
import { useSessionStore } from '@/store/sessionStore';

import { usesWebCheckout, webCheckoutRecentlyOpened } from './webCheckout';

/** AppState 'active' and the rks:// link usually arrive together: refresh once for both. */
const DEDUPE_MS = 2_000;
let lastRefresh = 0;

/** Everything a website purchase can change; active screens refetch at once. */
export function refreshPurchasesNow() {
  const now = Date.now();
  if (now - lastRefresh < DEDUPE_MS) return;
  lastRefresh = now;
  logger.debug('payment', 'refreshing purchases after website checkout');
  void useSessionStore.getState().refreshUser();
  void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
  void queryClient.invalidateQueries({ queryKey: queryKeys.memberships });
  void queryClient.invalidateQueries({ queryKey: queryKeys.videoQuizActive });
  void queryClient.invalidateQueries({ queryKey: ['calls'] }); // feed, search, every call detail
  void queryClient.invalidateQueries({ queryKey: ['chat'] }); // plan chats ("Members only" until refetched)
}

/**
 * T8.7.5 (iOS): after a website checkout was opened, refetch the user, memberships, calls and
 * plan chats whenever the app comes back to the foreground (Safari's "Return to the RKS app"
 * opens rks://calls or rks://plan-chat/<plan>, or the user switches back), for 30 minutes.
 * Without this the default resume refetch skips data younger than 30 s.
 */
export function useRefreshAfterWebCheckout() {
  const signedIn = useSessionStore((s) => s.status === 'authenticated');

  useEffect(() => {
    if (!usesWebCheckout || !signedIn) return;
    const maybeRefresh = () => {
      if (webCheckoutRecentlyOpened()) refreshPurchasesNow();
    };
    const appState = AppState.addEventListener('change', (s) => {
      if (s === 'active') maybeRefresh();
    });
    const link = Linking.addEventListener('url', ({ url }) => {
      if (url.startsWith('rks://')) maybeRefresh();
    });
    return () => {
      appState.remove();
      link.remove();
    };
  }, [signedIn]);
}
