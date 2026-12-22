import { type Href, router, useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';

import type { Duration } from '@/api/types';
import { toast } from '@/components/ui';
import { usePurchaseGate } from '@/features/purchase/usePurchaseGate';
import { usePendingActionStore } from '@/store/pendingAction';
import { useSessionStore } from '@/store/sessionStore';

export function subscribeHref(planName: string, duration?: Duration): Href {
  const q = duration ? `?duration=${duration}` : '';
  return `/subscribe/${encodeURIComponent(planName)}${q}` as Href;
}

/**
 * Start a plan purchase (flows §7, §9.1): auth → investor verification → Subscribe screen.
 * The screen using this also resumes a `subscribe` purchase interrupted by sign-in or
 * verification, once it is in front again.
 */
export function useSubscribe() {
  const gate = usePurchaseGate();

  async function start(planName: string, duration?: Duration) {
    const result = await gate({ kind: 'plan', planName, duration });
    if (result === 'ready') router.push(subscribeHref(planName, duration));
    else if (result === 'error') toast.error('We could not check your account. Please try again.');
  }
  const startRef = useRef(start);
  useEffect(() => {
    startRef.current = start;
  });

  const focused = useIsFocused();
  const status = useSessionStore((s) => s.status);
  const pending = usePendingActionStore((s) => s.action);
  const held = usePendingActionStore((s) => s.held);
  useEffect(() => {
    if (!focused || held || status !== 'authenticated' || pending?.type !== 'subscribe') return;
    usePendingActionStore.getState().set(null);
    void startRef.current(pending.planName, pending.duration);
  }, [focused, held, status, pending]);

  return start;
}
