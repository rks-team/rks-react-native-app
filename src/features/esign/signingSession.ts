import AsyncStorage from '@react-native-async-storage/async-storage';
import { type Href, router } from 'expo-router';
import { useEffect, useRef } from 'react';

import { logger } from '@/lib/logger';
import { type PendingAction, usePendingActionStore } from '@/store/pendingAction';
import { useSessionStore } from '@/store/sessionStore';

/**
 * Client request 2026-12-11: Android may close the app while the user switches to Messages to read
 * the Aadhaar OTP. The open Digio page (and the purchase waiting on it) is saved here, and reopened
 * when the app starts again, so the user lands back on the signing page instead of Home.
 */
const KEY = 'rks.esign.session';
/** Digio's access token lasts about 1 hour; stay well inside it. */
const MAX_AGE_MS = 45 * 60 * 1000;

type SigningSession = {
  userId: string;
  url: string;
  name: string;
  phone: string;
  savedAt: number;
  pending: PendingAction | null;
};

export async function saveSigningSession(s: Omit<SigningSession, 'savedAt' | 'pending'>) {
  const pending = usePendingActionStore.getState().action ?? null;
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify({ ...s, savedAt: Date.now(), pending }));
  } catch (e) {
    logger.warn('esign', 'could not save the signing session', e);
  }
}

export async function clearSigningSession() {
  await AsyncStorage.removeItem(KEY).catch(() => null);
}

async function takeSigningSession(userId: string): Promise<SigningSession | null> {
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  if (!raw) return null;
  await clearSigningSession();
  try {
    const s = JSON.parse(raw) as SigningSession;
    if (s.userId !== userId || Date.now() - s.savedAt > MAX_AGE_MS) return null;
    return s;
  } catch {
    return null;
  }
}

/** Mounted once in the root stack: on app start, reopen a signing page the system closed. */
export function useResumeSigningSession() {
  const user = useSessionStore((s) => (s.status === 'authenticated' ? s.user : null));
  const userId = user?._id;
  const signed = user?.eSignStatus === 'signed';
  const done = useRef(false);

  useEffect(() => {
    if (!userId || done.current) return;
    done.current = true;
    void (async () => {
      const s = await takeSigningSession(userId);
      if (!s || signed) return;
      if (s.pending) usePendingActionStore.getState().set(s.pending);
      // Verification underneath, so finishing shows "You're verified" and resumes the purchase.
      router.push('/verification' as Href);
      setTimeout(() => {
        router.push({ pathname: '/esign' as never, params: { url: s.url, name: s.name, phone: s.phone } });
      }, 300);
    })();
  }, [userId, signed]);
}
