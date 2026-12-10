import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { clearRestoreCredentials, isCompletingAuth } from '@/features/auth/authFlow';
import { clearPendingAction } from '@/store/pendingAction';
import { useSessionStore } from '@/store/sessionStore';
import { useTheme } from '@/theme';

/**
 * T3.1: the auth flow is one modal stack (sign in ⇄ create account → verify, forgot → reset, restore).
 * Leaving it without signing in cancels the pending action (flows §3).
 */
export default function AuthLayout() {
  const { colors } = useTheme();

  useEffect(
    () => () => {
      clearRestoreCredentials();
      const signedIn = useSessionStore.getState().status === 'authenticated';
      if (!signedIn && !isCompletingAuth()) clearPendingAction();
    },
    [],
  );

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="sign-up" />
      <Stack.Screen name="verify-email" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="restore-account" />
    </Stack>
  );
}
