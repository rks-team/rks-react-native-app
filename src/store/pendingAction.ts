import { type Href, router } from 'expo-router';
import { useEffect } from 'react';
import { create } from 'zustand';

import type { Duration } from '@/api/types';

import { useSessionStore } from './sessionStore';

/**
 * T2.3.3 (flows §3): a protected action tapped by a guest is stored as DATA (not a function),
 * the user signs in, and the screen that owns the action resumes it.
 */
export type PendingAction =
  | { type: 'unlockCall'; callId: string }
  | { type: 'subscribe'; planName: string; duration?: Duration }
  | { type: 'openPlanChat'; planName: string }
  | { type: 'playLiveQuiz' }
  | { type: 'playWeeklyQuiz' };

type PendingState = {
  action: PendingAction | null;
  set: (action: PendingAction | null) => void;
};

export const usePendingActionStore = create<PendingState>()((set) => ({
  action: null,
  set: (action) => set({ action }),
}));

export const SIGN_IN_ROUTE = '/sign-in' as Href;

/**
 * Returns `requireAuth(action)`: true when already signed in (run the action now);
 * otherwise remembers the action, opens sign-in and returns false.
 */
export function useRequireAuth() {
  return (action: PendingAction): boolean => {
    if (useSessionStore.getState().status === 'authenticated') return true;
    usePendingActionStore.getState().set(action);
    router.push(SIGN_IN_ROUTE);
    return false;
  };
}

/**
 * Resume a pending action of `type` once the user is signed in.
 * The owning screen calls this; the action is consumed exactly once.
 */
export function useResumePendingAction<T extends PendingAction['type']>(
  type: T,
  handler: (action: Extract<PendingAction, { type: T }>) => void,
) {
  const status = useSessionStore((s) => s.status);
  const action = usePendingActionStore((s) => s.action);
  useEffect(() => {
    if (status !== 'authenticated' || !action || action.type !== type) return;
    usePendingActionStore.getState().set(null);
    handler(action as Extract<PendingAction, { type: T }>);
    // handler identity is intentionally ignored; the action is consumed once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, action, type]);
}

/** Cancel (user closed sign-in without signing in). */
export function clearPendingAction() {
  usePendingActionStore.getState().set(null);
}
