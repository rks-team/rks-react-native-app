import { authApi } from '@/api/endpoints';
import { logger } from '@/lib/logger';
import { onSignOut } from '@/store/sessionStore';

/**
 * Holder for this device's push (FCM) token.
 * Phase 5 (T5.1.5) sets it after registering with `/auth/fcm-token` and plugs in the native
 * "delete token" call. Sign-out (T3.1.7, flows §4.7) already removes it from the backend, so this
 * device stops getting the previous user's pushes.
 */
let currentToken: string | null = null;
let deleteNativeToken: (() => Promise<void>) | null = null;

export function setPushToken(token: string | null, deleteNative?: () => Promise<void>) {
  currentToken = token;
  if (deleteNative) deleteNativeToken = deleteNative;
}

export function getPushToken() {
  return currentToken;
}

let registered = false;

/** Call once at startup. Runs before the session token is cleared, so the request is authorised. */
export function registerPushTokenSignOut() {
  if (registered) return;
  registered = true;
  onSignOut(async () => {
    const token = currentToken;
    if (!token) return;
    try {
      await authApi.removePushToken(token); // best effort
    } catch (e) {
      logger.debug('push', 'could not remove push token on the server', e);
    }
    try {
      await deleteNativeToken?.();
    } catch (e) {
      logger.debug('push', 'could not delete the device push token', e);
    }
    currentToken = null;
  });
}
