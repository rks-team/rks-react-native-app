import { Platform } from 'react-native';
import RazorpayCheckout from 'react-native-razorpay';

import { logger } from '@/lib/logger';

export type CheckoutOptions = {
  key: string;
  orderId: string;
  /** Paise, from the order. */
  amount: number;
  description: string;
  prefill: { name?: string; email?: string; contact?: string };
};

export type CheckoutResult =
  | { kind: 'success'; paymentId: string; orderId: string; signature: string }
  | { kind: 'cancelled' }
  | { kind: 'error'; message: string };

/** Brand primary (flows §7.5). */
const THEME_COLOR = '#0A161E';

type RazorpayError = { code?: number; description?: string };

/**
 * The SDK reports errors as `{ code, description }`, where description is often a JSON string
 * like `{"error":{"description":"…","reason":"payment_cancelled"}}`.
 */
function readError(e: unknown): CheckoutResult {
  const err = (e ?? {}) as RazorpayError;
  let message = typeof err.description === 'string' ? err.description : '';
  let reason = '';
  try {
    const parsed = JSON.parse(message) as { error?: { description?: string; reason?: string } };
    message = parsed.error?.description ?? message;
    reason = parsed.error?.reason ?? '';
  } catch {
    // Plain text description.
  }
  // The SDK's "cancelled" code: Android PAYMENT_CANCELED = 0, iOS = 2 (on Android 2 is a network error).
  const cancelCode = Platform.OS === 'ios' ? 2 : 0;
  const cancelled = reason === 'payment_cancelled' || /cancel/i.test(message) || err.code === cancelCode;
  if (cancelled) return { kind: 'cancelled' };
  logger.debug('razorpay', `checkout error ${String(err.code)}: ${message}`);
  return { kind: 'error', message: message || 'The payment could not be completed. Please try again.' };
}

/** Opens Razorpay's native checkout and resolves once it closes. Never rejects. */
export async function openCheckout(o: CheckoutOptions): Promise<CheckoutResult> {
  try {
    const data = await RazorpayCheckout.open({
      key: o.key,
      order_id: o.orderId,
      amount: o.amount,
      currency: 'INR',
      name: 'RKS',
      description: o.description,
      prefill: o.prefill,
      theme: { color: THEME_COLOR },
    });
    if (!data?.razorpay_payment_id || !data.razorpay_signature) {
      return { kind: 'error', message: 'The payment response was incomplete. Please contact support.' };
    }
    return {
      kind: 'success',
      paymentId: data.razorpay_payment_id,
      orderId: data.razorpay_order_id ?? o.orderId,
      signature: data.razorpay_signature,
    };
  } catch (e) {
    return readError(e);
  }
}
