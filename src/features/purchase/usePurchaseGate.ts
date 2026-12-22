import { type Href, router } from 'expo-router';

import type { Duration, Me } from '@/api/types';
import { type PendingAction, usePendingActionStore, useRequireAuth } from '@/store/pendingAction';
import { useSessionStore } from '@/store/sessionStore';

export type Purchase =
  { kind: 'call'; callId: string } | { kind: 'plan'; planName: string; duration?: Duration };

export const VERIFICATION_ROUTE = '/verification' as Href;
/** T8.7.9: accounts without an email (phone-only Apple IDs) add one before paying. */
export const ADD_EMAIL_ROUTE = '/account/add-email' as Href;

/** PAN + DOB (KYC) and signed agreement (e-sign) = one-time investor verification (flows §7.2). */
export function verificationStatus(user: Me | null) {
  const kyc = !!user?.panNumber && !!user?.dob;
  const esign = user?.eSignStatus === 'signed';
  return { kyc, esign, verified: kyc && esign };
}

function toPendingAction(p: Purchase): PendingAction {
  return p.kind === 'call'
    ? { type: 'unlockCall', callId: p.callId }
    : { type: 'subscribe', planName: p.planName, duration: p.duration };
}

/**
 * T2.3.4 (flows §7): the gate every purchase passes before checkout.
 * 1. signed in? (auth gate, resumes after sign-in)  2. fresh /auth/me  3. KYC + e-sign done?
 * 4. has an email? (T8.7.9: the invoice is emailed; phone-only Apple accounts add one here)
 * Resolves 'ready' when checkout may open; otherwise it has already navigated to the next step.
 */
export function usePurchaseGate() {
  const requireAuth = useRequireAuth();

  return async (
    purchase: Purchase,
  ): Promise<'ready' | 'needs-auth' | 'needs-verification' | 'needs-email' | 'error'> => {
    const pending = toPendingAction(purchase);
    if (!requireAuth(pending)) return 'needs-auth';

    const me = await useSessionStore.getState().refreshUser();
    if (!me) return 'error';

    if (!verificationStatus(me).verified) {
      // Verification resumes the same purchase when it completes (held until it opens).
      usePendingActionStore.getState().hold(pending);
      router.push(VERIFICATION_ROUTE);
      return 'needs-verification';
    }
    if (!me.email) {
      // Adding the email resumes the same purchase when it completes (held until it opens).
      usePendingActionStore.getState().hold(pending);
      router.push(ADD_EMAIL_ROUTE);
      return 'needs-email';
    }
    return 'ready';
  };
}
