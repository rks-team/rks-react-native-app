import { type Href, router } from 'expo-router';
import { useState } from 'react';

import { paymentApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import { toast } from '@/components/ui';
import { PHONE_RE, profileMobile, tenDigitPhone } from '@/features/esign/esign';
import type { Billing } from '@/features/purchase/billing';
import type { Purchase } from '@/features/purchase/usePurchaseGate';
import { openCheckout } from '@/services/razorpay';
import { useSessionStore } from '@/store/sessionStore';

import {
  clearPendingPayment,
  type PendingPayment,
  savePendingPayment,
  setPayInFlight,
  verifyPending,
} from './pendingPayment';

export type PayRequest = {
  purchase: Purchase;
  /** Call title or plan name. */
  title: string;
  couponCode?: string;
  /** Membership billing (flows §7.3). Calls use the profile (§7.4). */
  billing?: Billing;
  /** Mobile for Razorpay prefill when the profile has none (Google accounts). */
  mobile?: string;
};

export type PayStatus = 'success' | 'cancelled' | 'failed' | 'pending' | 'not-started';

export function resultHref(params: Record<string, string | undefined>): Href {
  const q = Object.entries(params)
    .filter((e): e is [string, string] => !!e[1])
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  return `/payment-result?${q}` as Href;
}

/**
 * T3.5.3 (flows §7.5): create-order (server-priced) → save PendingPayment → Razorpay → verify.
 * Never shows success before the backend confirms. Plan results open the result screen; a call
 * success is left to the caller (it returns to Call Details, now unlocked).
 */
export function usePay() {
  const [paying, setPaying] = useState(false);

  async function pay(req: PayRequest): Promise<PayStatus> {
    const user = useSessionStore.getState().user;
    if (!user) return 'not-started';
    setPaying(true);
    setPayInFlight(true);
    try {
      const { purchase, billing } = req;
      const target =
        purchase.kind === 'call'
          ? { callId: purchase.callId }
          : { planName: purchase.planName, duration: purchase.duration ?? 'monthly' };

      // Google accounts have no profile mobile: send the one typed at checkout (or the e-sign
      // phone) so the server saves it and checkout stops asking. Never replaces an existing one.
      const contact = billing?.mobile || req.mobile || profileMobile(user);
      const saveMobile = !PHONE_RE.test(tenDigitPhone(user.mobileNumber)) && PHONE_RE.test(contact);

      let order;
      try {
        order = await paymentApi.createOrder({
          ...target,
          ...(req.couponCode ? { couponCode: req.couponCode } : {}),
          ...(saveMobile ? { mobileNumber: contact } : {}),
        });
      } catch (e) {
        toast.error(toApiError(e).message);
        return 'not-started';
      }
      if (saveMobile) void useSessionStore.getState().refreshUser();

      const pending: PendingPayment = {
        userId: user._id,
        orderId: order.id,
        purchase,
        title: purchase.kind === 'plan' ? `${purchase.planName} membership` : req.title,
        createdAt: Date.now(),
        verify: {
          ...target,
          ...(req.couponCode ? { couponCode: req.couponCode } : {}),
          email: billing?.email || user.email,
          ...(billing
            ? {
                isBusiness: billing.isBusiness,
                companyName: billing.isBusiness ? billing.companyName.trim() : '',
                gstNumber: billing.isBusiness ? billing.gstNumber.trim().toUpperCase() : '',
                address: billing.address.trim(),
                state: billing.state,
                pinCode: billing.pinCode,
              }
            : {}),
          panNumber: user.panNumber,
          dob: user.dob,
        },
      };
      await savePendingPayment(pending);

      const name = billing
        ? billing.isBusiness
          ? billing.companyName
          : `${billing.firstName} ${billing.lastName}`.trim()
        : user.name;
      const result = await openCheckout({
        key: order.key_id,
        orderId: order.id,
        amount: order.amount,
        description: purchase.kind === 'plan' ? `Membership: ${purchase.planName}` : 'Daily Call Unlock',
        prefill: { name, email: billing?.email || user.email, contact },
      });

      if (result.kind === 'cancelled') {
        await clearPendingPayment();
        toast.info('Payment cancelled.');
        return 'cancelled';
      }
      if (result.kind === 'error') {
        // Razorpay error: back to checkout with its message (flows §7.5).
        await clearPendingPayment();
        toast.error(result.message);
        return 'cancelled';
      }

      const paid: PendingPayment = {
        ...pending,
        orderId: result.orderId,
        payment: { paymentId: result.paymentId, signature: result.signature },
      };
      await savePendingPayment(paid);

      const outcome = await verifyPending(paid);
      const common = {
        kind: purchase.kind,
        planName: purchase.kind === 'plan' ? purchase.planName : undefined,
        callId: purchase.kind === 'call' ? purchase.callId : undefined,
        paymentId: result.paymentId,
      };
      if (outcome.status === 'success') {
        if (purchase.kind === 'plan') router.replace(resultHref({ status: 'success', ...common }));
        return 'success';
      }
      router.push(resultHref({ status: outcome.status, message: outcome.message, ...common }));
      return outcome.status;
    } finally {
      setPayInFlight(false);
      setPaying(false);
    }
  }

  return { pay, paying };
}
