import { useEffect } from 'react';

import { PlaceholderScreen } from '@/components/navigation/PlaceholderScreen';
import { Header } from '@/components/ui';
import { clearPendingAction } from '@/store/pendingAction';
import { useSessionStore } from '@/store/sessionStore';

/**
 * Auth entry (flows §3). Phase 3 (T3.1) replaces the body with Sign in / Create account / Google.
 * Leaving without signing in cancels the pending action.
 */
export default function SignInScreen() {
  useEffect(
    () => () => {
      if (useSessionStore.getState().status !== 'authenticated') clearPendingAction();
    },
    [],
  );
  return <PlaceholderScreen title="Sign In" task="T3.1" header={<Header title="Sign In" back />} />;
}
