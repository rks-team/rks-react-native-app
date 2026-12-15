import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { useState } from 'react';
import { View } from 'react-native';

import { authApi } from '@/api/endpoints';
import type { AuthResponse } from '@/api/types';
import { toApiError } from '@/api/errors';
import { Button, Text } from '@/components/ui';
import { env } from '@/config/env';
import { logger } from '@/lib/logger';
import { useTheme } from '@/theme';

let configured = false;

/** True when this build has the Google client IDs it needs (B04). */
export const googleSignInAvailable = !!env.googleWebClientId;

function configure() {
  if (configured) return;
  GoogleSignin.configure({
    // The ID token's audience must be the web client: the backend verifies against GOOGLE_CLIENT_ID.
    webClientId: env.googleWebClientId,
    iosClientId: env.googleIosClientId || undefined,
  });
  configured = true;
}

/**
 * T3.1.5 Continue with Google (flows §4.5): native account picker → ID token → POST /auth/google.
 * Returns null when the user cancels; throws a user-facing Error otherwise.
 */
async function googleSignIn(): Promise<AuthResponse | null> {
  configure();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Always show the account picker, so people with several Google accounts can choose.
    await GoogleSignin.signOut().catch(() => null);
    const res = await GoogleSignin.signIn();
    if (!isSuccessResponse(res)) return null; // cancelled
    const idToken = res.data.idToken;
    if (!idToken) throw new Error('Google did not return a sign-in token. Please try again.');
    return await authApi.google(idToken);
  } catch (e) {
    if (isErrorWithCode(e)) {
      if (e.code === statusCodes.SIGN_IN_CANCELLED) return null;
      if (e.code === statusCodes.IN_PROGRESS) return null;
      if (e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error('Google Play services are needed for Google sign-in on this phone.');
      }
      logger.warn('google', `sign-in failed (${e.code})`, e.message);
      throw new Error('Google sign-in did not work. Please try again or use your email.');
    }
    const err = toApiError(e);
    const msg = err.message.toLowerCase();
    if (err.status === 409 || msg.includes('password login')) {
      throw new Error('This email uses a password. Sign in with your email and password.');
    }
    if (err.code === 'ACCOUNT_PENDING_DELETION') {
      throw new Error('Your account is scheduled for deletion. Contact support to restore it.');
    }
    if (e instanceof Error && !err.status) throw e;
    throw new Error(err.message || 'Google sign-in did not work. Please try again.');
  }
}

type Props = {
  onSignedIn: (auth: AuthResponse) => void;
  onError: (message: string) => void;
  disabled?: boolean;
  /** Hide the "or" divider when the button is shown on its own, e.g. inside an error notice. */
  divider?: boolean;
};

/** "Continue with Google" button for Sign In and Create Account. */
export function GoogleSignInButton({ onSignedIn, onError, disabled, divider = true }: Props) {
  const { spacing, colors } = useTheme();
  const [busy, setBusy] = useState(false);
  if (!googleSignInAvailable) return null;

  async function press() {
    if (busy) return;
    setBusy(true);
    try {
      const auth = await googleSignIn();
      if (auth) onSignedIn(auth);
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Google sign-in did not work. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: spacing.md }}>
      {divider ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
          <Text variant="small" color="muted">
            or
          </Text>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
        </View>
      ) : null}
      <Button
        title="Continue with Google"
        variant="secondary"
        icon="logo-google"
        fullWidth
        loading={busy}
        disabled={disabled}
        onPress={() => void press()}
      />
    </View>
  );
}
