import { router } from 'expo-router';
import { Linking, Platform } from 'react-native';

import { authApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { WebHandoffTarget } from '@/api/types';
import { toast } from '@/components/ui';
import { env } from '@/config/env';
import { ADD_EMAIL_ROUTE, type Purchase } from '@/features/purchase/usePurchaseGate';
import { logger } from '@/lib/logger';

/**
 * T8.7.4 (D10, guide §13.1): on iOS the app takes no payments. Buy buttons get a one-time code
 * from the backend and open the website's /ios-checkout page in Safari, which signs the user in
 * with it and takes the payment; "Return to the RKS app" there opens rks://. Android is unchanged.
 */
export const usesWebCheckout = Platform.OS === 'ios';

export type WebCheckoutResult = 'opened' | 'already-unlocked' | 'failed';

/** T8.7.5: how long after opening a checkout the app refreshes purchases on every return. */
const REFRESH_WINDOW_MS = 30 * 60_000;
let openedAt = 0;

/** True while a website checkout opened in the last 30 minutes may have changed purchases. */
export function webCheckoutRecentlyOpened(now = Date.now()): boolean {
  return openedAt > 0 && now - openedAt < REFRESH_WINDOW_MS;
}

function toTarget(p: Purchase): WebHandoffTarget {
  return p.kind === 'call'
    ? { type: 'call', callId: p.callId }
    : { type: 'membership', planName: p.planName, duration: p.duration ?? 'monthly' };
}

/**
 * The page URL. The target is also in the query (not secret): if the code has expired, the page
 * asks the user to log in and still knows what to check out.
 */
export function webCheckoutUrl(code: string, target: WebHandoffTarget): string {
  const q = [`code=${encodeURIComponent(code)}`, `type=${target.type}`];
  if (target.type === 'call') q.push(`callId=${encodeURIComponent(target.callId)}`);
  else q.push(`plan=${encodeURIComponent(target.planName)}`, `duration=${target.duration}`);
  return `${env.checkoutUrl}/ios-checkout?${q.join('&')}`;
}

/** Call after the purchase gate said 'ready' (signed in, KYC + e-sign done). */
export async function openWebCheckout(purchase: Purchase): Promise<WebCheckoutResult> {
  if (!env.checkoutUrl) {
    toast.error('Checkout is not available right now. Please try again later.');
    logger.warn('payment', 'EXPO_PUBLIC_CHECKOUT_URL is not set');
    return 'failed';
  }
  let code: string;
  let target: WebHandoffTarget;
  try {
    const res = await authApi.webHandoff(toTarget(purchase));
    code = res.code;
    target = res.target;
  } catch (e) {
    const err = toApiError(e);
    if (err.code === 'ALREADY_UNLOCKED' || err.code === 'CALL_FREE') return 'already-unlocked';
    if (err.code === 'EMAIL_REQUIRED') {
      // T8.7.9: the purchase gate normally catches this first (account without an email).
      router.push(ADD_EMAIL_ROUTE);
      return 'failed';
    }
    toast.error(err.message || 'Could not open checkout. Please try again.');
    return 'failed';
  }
  try {
    await Linking.openURL(webCheckoutUrl(code, target));
    openedAt = Date.now();
    return 'opened';
  } catch {
    toast.error('Could not open Safari. Please try again.');
    return 'failed';
  }
}
