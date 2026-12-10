import { type Href, router } from 'expo-router';
import { useState } from 'react';

import { ConfirmDialog, toast } from '@/components/ui';
import { clearPendingAction } from '@/store/pendingAction';
import { useSessionStore } from '@/store/sessionStore';

import { clearRestoreCredentials } from './authFlow';

/**
 * T3.1.7 Sign out (flows §4.7): confirm → remove push token (best effort, via the sign-out hook)
 * → clear SecureStore token, cached user and query cache → socket reconnects as guest (it follows
 * the token) → Landing.
 *
 * Returns `ask()` to open the confirm dialog and the `dialog` element to render.
 */
export function useSignOut() {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      clearPendingAction();
      clearRestoreCredentials();
      await useSessionStore.getState().signOut();
      setVisible(false);
      router.replace('/' as Href);
      toast.info('You have signed out.');
    } finally {
      setBusy(false);
    }
  }

  const dialog = (
    <ConfirmDialog
      visible={visible}
      title="Sign out?"
      message="You can sign in again at any time."
      confirmLabel="Sign Out"
      destructive
      loading={busy}
      onConfirm={confirm}
      onCancel={() => setVisible(false)}
    />
  );

  return { ask: () => setVisible(true), dialog };
}
