import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import { configureApiAuth } from '@/api/client';
import { authApi, queryKeys } from '@/api/endpoints';
import { ApiError } from '@/api/errors';
import { queryClient } from '@/api/queryClient';
import type { AuthResponse, Me } from '@/api/types';
import { logger } from '@/lib/logger';

const TOKEN_KEY = 'rks.token';
/** Last /auth/me, non-sensitive, so the app works offline (flows §2). */
const USER_KEY = 'rks.user';

export type SessionStatus = 'restoring' | 'guest' | 'authenticated';

type SessionState = {
  status: SessionStatus;
  token: string | null;
  user: Me | null;
  /** Set when the session ended because the server revoked it (shown once as a toast). */
  signedOutReason: 'forced' | null;
  restore: () => Promise<void>;
  signIn: (auth: AuthResponse) => Promise<void>;
  refreshUser: () => Promise<Me | null>;
  setUser: (user: Me) => void;
  signOut: (options?: { reason?: 'forced'; skipRemote?: boolean }) => Promise<void>;
  clearSignedOutReason: () => void;
};

/** Hooks run on sign-out (push token removal, socket reconnect). Registered by services. */
const signOutHooks = new Set<(token: string) => Promise<void> | void>();
export function onSignOut(hook: (token: string) => Promise<void> | void) {
  signOutHooks.add(hook);
  return () => signOutHooks.delete(hook);
}

/** Map the login response to a Me-shaped user until /auth/me returns the full document. */
function fromAuthResponse(a: AuthResponse): Me {
  return {
    _id: a.id,
    name: a.name,
    email: a.email,
    mobileNumber: a.mobileNumber,
    role: a.role,
    provider: 'email',
    isVerified: true,
    dob: a.dob,
    panNumber: a.panNumber,
    address: '',
    state: '',
    pinCode: '',
    eSignName: a.eSignName,
    eSignPhone: a.eSignPhone,
    eSignDocumentId: '',
    eSignStatus: a.eSignStatus,
    accountStatus: 'active',
    deletionRequestedAt: null,
    deletionScheduledFor: null,
    createdAt: '',
    updatedAt: '',
  };
}

async function persistUser(user: Me | null) {
  try {
    if (user) await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
    else await AsyncStorage.removeItem(USER_KEY);
  } catch (e) {
    logger.warn('session', 'could not persist user', e);
  }
}

export const useSessionStore = create<SessionState>()((set, get) => ({
  status: 'restoring',
  token: null,
  user: null,
  signedOutReason: null,

  restore: async () => {
    let token: string | null = null;
    try {
      token = await SecureStore.getItemAsync(TOKEN_KEY);
    } catch (e) {
      logger.warn('session', 'secure store read failed', e);
    }
    if (!token) {
      set({ status: 'guest', token: null, user: null });
      return;
    }
    set({ token });
    try {
      const me = await authApi.me();
      set({ status: 'authenticated', user: me });
      queryClient.setQueryData(queryKeys.me, me);
      void persistUser(me);
    } catch (e) {
      if (e instanceof ApiError && e.isNetwork) {
        // Offline: keep the cached user and continue signed in; /auth/me retries on resume/reconnect.
        const cached = await AsyncStorage.getItem(USER_KEY).catch(() => null);
        const user = cached ? (JSON.parse(cached) as Me) : null;
        set({ status: user ? 'authenticated' : 'guest', user, token: user ? token : null });
      } else {
        // Any 401/other error on restore → clear and continue as guest (flows §2).
        await get().signOut({ skipRemote: true });
      }
    }
  },

  signIn: async (auth) => {
    await SecureStore.setItemAsync(TOKEN_KEY, auth.token);
    const user = fromAuthResponse(auth);
    queryClient.clear();
    set({ status: 'authenticated', token: auth.token, user, signedOutReason: null });
    await get().refreshUser();
  },

  refreshUser: async () => {
    if (!get().token) return null;
    try {
      const me = await authApi.me();
      set({ user: me });
      queryClient.setQueryData(queryKeys.me, me);
      void persistUser(me);
      return me;
    } catch (e) {
      logger.debug('session', 'refreshUser failed', e instanceof ApiError ? e.message : e);
      return null;
    }
  },

  setUser: (user) => {
    set({ user });
    void persistUser(user);
  },

  signOut: async ({ reason, skipRemote } = {}) => {
    const token = get().token;
    if (token && !skipRemote) {
      for (const hook of signOutHooks) {
        try {
          await hook(token);
        } catch (e) {
          logger.debug('session', 'sign-out hook failed', e);
        }
      }
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => undefined);
    await persistUser(null);
    queryClient.clear();
    set({ status: 'guest', token: null, user: null, signedOutReason: reason ?? null });
  },

  clearSignedOutReason: () => set({ signedOutReason: null }),
}));

// Plug the session into the HTTP client (T2.1.2 forced logout, invalid token → guest).
configureApiAuth({
  getToken: () => useSessionStore.getState().token,
  onUnauthorized: (reason) => {
    const { status, signOut } = useSessionStore.getState();
    if (status === 'guest') return;
    void signOut({ reason: reason === 'forced' ? 'forced' : undefined, skipRemote: true });
  },
});

/** Convenience selectors. */
export const useUser = () => useSessionStore((s) => s.user);
export const useIsAdmin = () => useSessionStore((s) => s.user?.role === 'admin');
export const useIsSignedIn = () => useSessionStore((s) => s.status === 'authenticated');
