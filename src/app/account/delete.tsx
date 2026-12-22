import { useMutation } from '@tanstack/react-query';
import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { accountApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import {
  Button,
  Card,
  ConfirmDialog,
  Header,
  Heading,
  Icon,
  OTPInput,
  PasswordInput,
  Screen,
  Text,
  toast,
} from '@/components/ui';
import { FormNotice } from '@/features/auth/AuthScaffold';
import { validateOtp } from '@/features/auth/validation';
import { formatDateTime } from '@/lib/format';
import { useSessionStore, useUser } from '@/store/sessionStore';
import { useTheme } from '@/theme';
import { visibleEmail } from '@/features/auth/appleEmail';
import { confirmsWithApple, getAppleIdentityToken } from '@/features/auth/appleConfirm';

/**
 * T3.8.4 / T8.2.3 Delete account (flows §11.2) → confirm → 48-hour grace period, then local sign-out.
 * Email accounts confirm with their password. Accounts without a password (Google, Apple) confirm with a
 * 6-digit code emailed by `/auth/action-otp` (App Store 5.1.1(v): deletion must work in the app).
 * Restoring: sign in again within 48 hours (password, or Google / Apple → "Restore account").
 * T8.7.9: an Apple account with no email confirms by signing in with Apple again instead.
 */
export default function DeleteAccountScreen() {
  const { spacing } = useTheme();
  const user = useUser();
  const usesApple = confirmsWithApple(user);
  const usesCode = !!user && user.provider !== 'email' && !usesApple;
  const [appleToken, setAppleToken] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const sendCode = useMutation({
    mutationFn: accountApi.actionOtp,
    onSuccess: () => {
      setCodeSent(true);
      setFormError(null);
      toast.info(`We sent a code to ${visibleEmail(user) ?? 'your email'}.`);
    },
    onError: (e) => setFormError(toApiError(e).message),
  });

  const del = useMutation({
    mutationFn: accountApi.deleteAccount,
    onSuccess: async (r) => {
      setConfirming(false);
      // The server has already ended every session; sign out here without calling it again.
      await useSessionStore.getState().signOut({ skipRemote: true });
      router.replace('/' as Href);
      toast.info(
        `Your account will be deleted on ${formatDateTime(r.deletionScheduledFor)} IST. Sign in before then to restore it.`,
      );
    },
    onError: (e) => {
      setConfirming(false);
      // 401 here means a wrong password, not an expired session (api-contract §2);
      // a wrong or expired code comes back as 400 OTP_INVALID.
      setError(toApiError(e).message);
    },
  });

  async function requestDelete() {
    setFormError(null);
    if (usesApple) {
      try {
        const token = await getAppleIdentityToken();
        if (!token) return;
        setAppleToken(token);
      } catch (e) {
        return setFormError(e instanceof Error ? e.message : 'Please try again.');
      }
    } else if (usesCode) {
      const otpError = codeSent ? validateOtp(otp) : 'Send the code first.';
      if (otpError) return setError(otpError);
    } else if (!password) {
      return setError('Enter your password.');
    }
    setConfirming(true);
  }

  return (
    <Screen
      edges={['bottom']}
      header={<Header title="Delete Account" back />}
      contentStyle={{ gap: spacing.lg }}
    >
      <View style={{ gap: spacing.xs }}>
        <Heading variant="section">Before you delete your account</Heading>
        <Bullet text="You are signed out on every device straight away." />
        <Bullet text="You have 48 hours to change your mind: sign in again to restore the account." />
        <Bullet text="After 48 hours the account is closed and you lose access to your memberships and unlocked calls. They are not refunded." />
        <Bullet text="Payment and invoice records are kept." />
      </View>

      <Card style={{ gap: spacing.md }}>
        {usesApple ? (
          <>
            <Text color="muted">To confirm it’s you, sign in with Apple once more.</Text>
            {error ? (
              <Text variant="small" color="error">
                {error}
              </Text>
            ) : null}
          </>
        ) : usesCode ? (
          <>
            <Text color="muted">
              To confirm it’s you, we’ll email a 6-digit code to {visibleEmail(user) ?? 'your email'}.
            </Text>
            <Button
              title={codeSent ? 'Send Code Again' : 'Send Code'}
              variant="secondary"
              fullWidth
              loading={sendCode.isPending}
              onPress={() => sendCode.mutate()}
            />
            {codeSent ? (
              <>
                <Text variant="small" color="muted">
                  Enter the 6-digit code from your email.
                </Text>
                <OTPInput
                  value={otp}
                  onChange={(v) => {
                    setOtp(v);
                    setError(undefined);
                  }}
                  error={error}
                />
              </>
            ) : error ? (
              <Text variant="small" color="error">
                {error}
              </Text>
            ) : null}
          </>
        ) : (
          <PasswordInput
            label="Password"
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              setError(undefined);
            }}
            error={error}
            autoComplete="current-password"
          />
        )}
        {formError ? <FormNotice message={formError} /> : null}
        <Button
          title={usesApple ? 'Confirm with Apple & Delete' : 'Delete Account'}
          variant="destructive"
          fullWidth
          onPress={() => void requestDelete()}
        />
      </Card>

      <ConfirmDialog
        visible={confirming}
        title="Delete your account?"
        message="You'll be signed out on every device. You can restore the account by signing in within 48 hours."
        confirmLabel="Delete"
        destructive
        loading={del.isPending}
        onConfirm={() =>
          del.mutate(
            usesApple && appleToken ? { appleIdentityToken: appleToken } : usesCode ? { otp } : { password },
          )
        }
        onCancel={() => setConfirming(false)}
      />
    </Screen>
  );
}

function Bullet({ text }: { text: string }) {
  const { spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      <View style={{ paddingTop: 8 }}>
        <Icon name="ellipse" size={6} color="muted" />
      </View>
      <Text color="muted" style={{ flex: 1 }}>
        {text}
      </Text>
    </View>
  );
}
