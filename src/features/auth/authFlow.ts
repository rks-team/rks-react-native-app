import { type Href, router, useNavigation } from 'expo-router';
import { useCallback } from 'react';

import type { AuthResponse } from '@/api/types';
import { toast } from '@/components/ui';
import { logger } from '@/lib/logger';
import { usePendingActionStore } from '@/store/pendingAction';
import { useSessionStore } from '@/store/sessionStore';

/**
 * State shared between the auth screens that must never be persisted or put in a URL.
 * Restore-account needs the email + password the user just typed (flows §4.6), or for a Google
 * or Apple account the identity token from the sign-in that was refused (T8.2.2, T8.3); it lives here only until
 * that screen is left.
 */
type RestoreCredentials =
  | { kind?: 'password'; email: string; password: string; deletionScheduledFor: string | null }
  | { kind: 'google'; idToken: string; email: string | null; deletionScheduledFor: string | null }
  | {
      kind: 'apple';
      identityToken: string;
      authorizationCode: string | null;
      email: string | null;
      deletionScheduledFor: string | null;
    };

let restoreCredentials: RestoreCredentials | null = null;

export function setRestoreCredentials(value: RestoreCredentials) {
  restoreCredentials = value;
}

export function getRestoreCredentials() {
  return restoreCredentials;
}

export function clearRestoreCredentials() {
  restoreCredentials = null;
}

/** True between "auth succeeded, closing the modal" and the session being saved. */
let completing = false;
export function isCompletingAuth() {
  return completing;
}

export const AUTH_ROUTES = {
  signIn: '/sign-in' as Href,
  signUp: '/sign-up' as Href,
  forgotPassword: (email?: string) =>
    ({ pathname: '/forgot-password', params: email ? { email } : {} }) as unknown as Href,
  restoreAccount: '/restore-account' as Href,
  verifyEmail: (email: string) => ({ pathname: '/verify-email', params: { email } }) as unknown as Href,
  signInWithEmail: (email: string) => ({ pathname: '/sign-in', params: { email } }) as unknown as Href,
};

/**
 * The auth screens live in one modal stack, `(auth)`, on top of whatever screen sent the user there.
 * - `close()` removes the whole modal (not just one step of it).
 * - `finish(auth)` closes the modal FIRST, then saves the session. The screen underneath owns the
 *   pending action and resumes it when the session turns authenticated (flows §3); doing it in this
 *   order means anything it opens lands on top of that screen, not inside the closing modal.
 *   With no pending action the user goes to their role home.
 */
export function useAuthExit() {
  const navigation = useNavigation();

  const close = useCallback(() => {
    const parent = navigation.getParent();
    if (parent?.canGoBack()) parent.goBack();
    else router.replace('/' as Href);
  }, [navigation]);

  const finish = useCallback(
    async (auth: AuthResponse, message?: string) => {
      const hasPendingAction = !!usePendingActionStore.getState().action;
      completing = true;
      clearRestoreCredentials();
      close();
      try {
        await useSessionStore.getState().signIn(auth);
        if (!hasPendingAction) router.navigate('/' as Href); // admins are redirected to /admin
        if (message) toast.success(message);
      } catch (e) {
        logger.warn('auth', 'could not save the session', e);
        toast.error('We could not sign you in on this device. Please try again.');
      } finally {
        completing = false;
      }
    },
    [close],
  );

  return { close, finish };
}
