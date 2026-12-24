import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { useSessionStore } from '@/store/sessionStore';

import { logger } from './logger';

/**
 * T3.3.6 (client decision 2026-12-11): block screenshots and screen recording while a
 * protected screen (daily calls, call details, membership chat) is in front.
 *
 * Focus-based on purpose: drawer and stack screens stay mounted after the user moves on, so a
 * mount-based block (`usePreventScreenCapture`) would leak into the rest of the app. Each screen
 * uses its own key; capture is allowed again only when no protected screen holds a key.
 * Android: FLAG_SECURE (screenshots and recordings show black). iOS: screenshots can't be blocked
 * by the system; recordings and mirroring are hidden.
 *
 * App Review demo accounts (`isDemo`, set by the server) are not blocked: Apple asks for a screen
 * recording that shows the paid content.
 */
export function useBlockScreenCapture(key: string) {
  const isDemo = useSessionStore((s) => s.user?.isDemo === true);
  useFocusEffect(
    useCallback(() => {
      if (isDemo) return;
      preventScreenCaptureAsync(key).catch((e: unknown) => logger.warn('screenCapture', 'prevent failed', e));
      return () => {
        allowScreenCaptureAsync(key).catch((e: unknown) => logger.warn('screenCapture', 'allow failed', e));
      };
    }, [key, isDemo]),
  );
}
