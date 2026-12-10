import AsyncStorage from '@react-native-async-storage/async-storage';

import { paymentApi, queryKeys } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import { queryClient } from '@/api/queryClient';
import type { VerifyPaymentBody } from '@/api/types';
import type { Purchase } from '@/features/purchase/usePurchaseGate';
import { logger } from '@/lib/logger';

/**
 * T3.5.4 (flows §7.5): a payment is saved on the device from order creation until the server
 * confirms it, so a paid order is never lost if the app is killed before verification.
 */
export type PendingPayment = {
  userId: string;
  orderId: string;
  purchase: Purchase;
  /** "Membership: Gold" / call title, for messages. */
  title: string;
  /** Purchase + billing fields for verify-payment (without the Razorpay fields). */
  verify: Omit<VerifyPaymentBody, 'razorpay_order_id' | 'razorpay_payment_id' | 'razorpay_signature'>;
  /** Set once Razorpay reports success; without it there is nothing to verify. */
  payment?: { paymentId: string; signature: string };
  createdAt: number;
};

const KEY = 'rks.pendingPayment.v1';

/**
 * True while a payment is running in this session. Razorpay's checkout is a separate Android
 * screen, so the app "resumes" when it closes; recovery must not touch that payment's record.
 */
let payInFlight = false;
export function setPayInFlight(v: boolean) {
  payInFlight = v;
}
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export async function loadPendingPayment(): Promise<PendingPayment | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as PendingPayment) : null;
  } catch {
    return null;
  }
}

export async function savePendingPayment(p: PendingPayment): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(p));
}

export async function clearPendingPayment(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}

export type VerifyOutcome =
  | { status: 'success' }
  | { status: 'failed'; message: string }
  /** Server unreachable or 5xx: keep the record and try again later. */
  | { status: 'pending'; message: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** verify-payment, retried with backoff (1 s, 2 s, 4 s) while the server can't be reached. */
export async function verifyPending(p: PendingPayment, attempts = 3): Promise<VerifyOutcome> {
  if (!p.payment) return { status: 'failed', message: 'The payment was not completed.' };
  const body: VerifyPaymentBody = {
    ...p.verify,
    razorpay_order_id: p.orderId,
    razorpay_payment_id: p.payment.paymentId,
    razorpay_signature: p.payment.signature,
  };
  let last = '';
  for (let i = 0; i < attempts; i += 1) {
    try {
      await paymentApi.verify(body);
      await clearPendingPayment();
      refreshAfterPurchase(p.purchase);
      return { status: 'success' };
    } catch (e) {
      const err = toApiError(e);
      last = err.message;
      const retryable = err.isNetwork || (typeof err.status === 'number' && err.status >= 500);
      if (!retryable) {
        await clearPendingPayment();
        return { status: 'failed', message: err.message };
      }
      logger.debug('payment', `verify attempt ${i + 1} failed`, err.status);
      if (i < attempts - 1) await sleep(1000 * 2 ** i);
    }
  }
  return { status: 'pending', message: last };
}

/** Everything a purchase can change. */
export function refreshAfterPurchase(purchase: Purchase) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.me });
  void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
  void queryClient.invalidateQueries({ queryKey: queryKeys.videoQuizActive });
  if (purchase.kind === 'call') {
    void queryClient.invalidateQueries({ queryKey: queryKeys.call(purchase.callId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.callsFeed });
  } else {
    void queryClient.invalidateQueries({ queryKey: queryKeys.memberships });
    void queryClient.invalidateQueries({ queryKey: queryKeys.chat(purchase.planName) });
  }
}

/**
 * On app start / resume (signed in): finish a payment that was paid but never confirmed.
 * Drops records that belong to another user, never reached payment, or are older than 7 days.
 */
export async function recoverPendingPayment(
  userId: string,
): Promise<{ title: string; outcome: VerifyOutcome } | null> {
  if (payInFlight) return null;
  const p = await loadPendingPayment();
  if (!p || p.userId !== userId) return null;
  if (!p.payment || Date.now() - p.createdAt > MAX_AGE_MS) {
    await clearPendingPayment();
    return null;
  }
  return { title: p.title, outcome: await verifyPending(p, 1) };
}
