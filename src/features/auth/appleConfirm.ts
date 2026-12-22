import * as AppleAuthentication from 'expo-apple-authentication';
import { Platform } from 'react-native';

import type { Provider } from '@/api/types';
import { logger } from '@/lib/logger';

/**
 * T8.7.9: an Apple account may have no email (phone-only Apple ID), so the emailed confirmation code
 * can't reach it. Sensitive actions (delete account, change phone) are confirmed by signing in with
 * Apple again; the backend checks the fresh identity token belongs to the same Apple user.
 */
export function confirmsWithApple(user: { provider?: Provider; email?: string | null } | null | undefined) {
  return Platform.OS === 'ios' && user?.provider === 'apple' && !user.email;
}

/** Shows Apple's sheet. Returns the identity token, or null if the user cancelled. Throws a user-facing Error. */
export async function getAppleIdentityToken(): Promise<string | null> {
  try {
    const credential = await AppleAuthentication.signInAsync({ requestedScopes: [] });
    if (!credential.identityToken) throw new Error('no token');
    return credential.identityToken;
  } catch (e) {
    const code = (e as { code?: string } | null)?.code;
    if (code === 'ERR_REQUEST_CANCELED') return null;
    logger.warn('apple', `confirm failed (${code ?? 'unknown'})`, e instanceof Error ? e.message : e);
    throw new Error('Apple could not confirm it’s you. Please try again.');
  }
}
