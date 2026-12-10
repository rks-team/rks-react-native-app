import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { toast } from '@/components/ui';
import { useSessionStore } from '@/store/sessionStore';

import { recoverPendingPayment } from './pendingPayment';

/**
 * T3.5.4: on sign-in/app start and whenever the app comes back to the foreground, silently
 * confirm a payment that was paid but never verified (flows §7.5).
 */
export function usePendingPaymentRecovery() {
  const userId = useSessionStore((s) => (s.status === 'authenticated' ? s.user?._id : undefined));
  const running = useRef(false);

  useEffect(() => {
    if (!userId) return;
    const run = async () => {
      if (running.current) return;
      running.current = true;
      try {
        const r = await recoverPendingPayment(userId);
        if (r?.outcome.status === 'success') toast.success(`Your payment for ${r.title} is confirmed.`);
        else if (r?.outcome.status === 'failed')
          toast.error(`Your payment for ${r.title} could not be confirmed. ${r.outcome.message}`);
      } finally {
        running.current = false;
      }
    };
    void run();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void run();
    });
    return () => sub.remove();
  }, [userId]);
}
