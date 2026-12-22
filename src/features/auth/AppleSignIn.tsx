import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { authApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { AuthResponse } from '@/api/types';
import { Text } from '@/components/ui';
import { AUTH_ROUTES, setRestoreCredentials } from '@/features/auth/authFlow';
import { logger } from '@/lib/logger';
import { useTheme } from '@/theme';

const BUTTON_HEIGHT = 52; // same as the brand Button

/**
 * T8.3 Sign in with Apple (B11a, iOS only): Apple sheet → identity token → POST /auth/apple.
 * Returns null when the user cancels (or is sent to Restore Account); throws a user-facing Error otherwise.
 */
async function appleSignIn(): Promise<AuthResponse | null> {
  // 1. Apple's sheet. Its errors are handled here only, so backend errors aren't mistaken for Apple's.
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
  } catch (e) {
    const code = (e as { code?: string } | null)?.code;
    if (code === 'ERR_REQUEST_CANCELED') return null;
    logger.warn('apple', `sign-in failed (${code ?? 'unknown'})`, e instanceof Error ? e.message : e);
    throw new Error('Sign in with Apple did not work. Please try again or use your email.');
  }
  if (!credential.identityToken) {
    throw new Error('Apple did not return a sign-in token. Please try again.');
  }
  const { identityToken, authorizationCode, fullName, email } = credential;

  // 2. Our backend. The name is only sent by Apple the first time; the backend keeps it on account creation.
  try {
    return await authApi.apple({
      identityToken,
      authorizationCode,
      fullName: fullName ? { givenName: fullName.givenName, familyName: fullName.familyName } : null,
    });
  } catch (e) {
    const err = toApiError(e);
    if (err.code === 'EMAIL_USES_PASSWORD') {
      throw new Error('This email uses a password. Sign in with your email and password.');
    }
    if (err.code === 'EMAIL_USES_GOOGLE') {
      throw new Error('This email is registered with Google. Use Continue with Google.');
    }
    if (err.code === 'ACCOUNT_PENDING_DELETION') {
      const scheduled = (err.data as { deletionScheduledFor?: string } | undefined)?.deletionScheduledFor;
      setRestoreCredentials({
        kind: 'apple',
        identityToken,
        authorizationCode,
        email,
        deletionScheduledFor: scheduled ?? null,
      });
      router.push(AUTH_ROUTES.restoreAccount);
      return null;
    }
    if (err.code === 'ACCOUNT_DELETED') {
      throw new Error('This account has been deleted. You can create a new account with Apple.');
    }
    if (e instanceof Error && !err.status) throw e;
    throw new Error(err.message || 'Sign in with Apple did not work. Please try again.');
  }
}

/** True on iOS devices where Sign in with Apple can be used. */
function useAppleAvailable() {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let alive = true;
    AppleAuthentication.isAvailableAsync()
      .then((ok) => alive && setAvailable(ok))
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, []);
  return available;
}

type Props = {
  onSignedIn: (auth: AuthResponse) => void;
  onError: (message: string) => void;
  disabled?: boolean;
  /** Show the "or" divider above (when no Google button is shown above it). */
  divider?: boolean;
};

/** "Continue with Apple" button for Sign In and Create Account (iOS only, Apple's own button). */
export function AppleSignInButton({ onSignedIn, onError, disabled, divider = false }: Props) {
  const { spacing, colors, radius, isDark } = useTheme();
  const available = useAppleAvailable();
  const [busy, setBusy] = useState(false);
  if (!available) return null;

  async function press() {
    if (busy || disabled) return;
    setBusy(true);
    try {
      const auth = await appleSignIn();
      if (auth) onSignedIn(auth);
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Sign in with Apple did not work. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const inactive = busy || !!disabled;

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
      <View
        style={{ opacity: inactive ? 0.5 : 1 }}
        pointerEvents={inactive ? 'none' : 'auto'}
        accessibilityState={{ disabled: inactive, busy }}
      >
        <AppleAuthentication.AppleAuthenticationButton
          // Re-mount on theme change: the native button doesn't restyle in place.
          key={isDark ? 'dark' : 'light'}
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={
            isDark
              ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
              : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
          }
          cornerRadius={radius.button}
          style={{ width: '100%', height: BUTTON_HEIGHT }}
          onPress={() => void press()}
        />
      </View>
    </View>
  );
}
