import * as Notifications from 'expo-notifications';
import { type Href, router } from 'expo-router';
import { useEffect, useRef } from 'react';

import {
  installForegroundHandler,
  installTokenRefresh,
  openFromNotification,
  permissionStatus,
  primerShown,
  registerToken,
  setupChannels,
} from '@/services/push';
import { logger } from '@/lib/logger';
import { useSessionStore } from '@/store/sessionStore';

/**
 * Mounted once in the root stack (T5.1.3–T5.1.6):
 * channels + foreground toast + token refresh at start; after sign-in, register the token if
 * allowed or show the explanation screen once; open the right screen when a notification is tapped
 * (cold start, background or foreground).
 */
export function usePushSetup() {
  const userId = useSessionStore((s) => (s.status === 'authenticated' ? s.user?._id : undefined));

  useEffect(() => {
    void setupChannels();
    const received = installForegroundHandler();
    const refresh = installTokenRefresh(() => useSessionStore.getState().status === 'authenticated');
    return () => {
      received.remove();
      refresh.remove();
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void (async () => {
      const status = await permissionStatus();
      logger.debug('push', `permission: ${status}`);
      if (cancelled) return;
      if (status === 'granted') {
        void registerToken();
      } else if (status === 'undetermined' && !(await primerShown())) {
        // Let the post-sign-in navigation settle first.
        setTimeout(() => {
          if (!cancelled) router.push('/notifications' as Href);
        }, 800);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = response.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    logger.debug('push', `opened from notification ${id}`);
    // Give the navigator a moment on cold start.
    setTimeout(() => openFromNotification(response.notification), 300);
  }, [response]);
}
