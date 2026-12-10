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
  PasswordInput,
  Screen,
  Text,
  toast,
} from '@/components/ui';
import { openLink } from '@/lib/links';
import { formatDateTime } from '@/lib/format';
import { CONTACT } from '@/features/home/content';
import { useSessionStore, useUser } from '@/store/sessionStore';
import { useTheme } from '@/theme';

/**
 * T3.8.4 Delete account (flows §11.2). Email accounts: password → confirm → 48-hour grace period,
 * then local sign-out. Google accounts contact support for now (B11).
 * Wording about memberships/refunds still needs client confirmation (B10).
 */
export default function DeleteAccountScreen() {
  const { spacing } = useTheme();
  const user = useUser();
  const isGoogle = user?.provider === 'google';
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [confirming, setConfirming] = useState(false);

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
      // 401 here means a wrong password, not an expired session (api-contract §2).
      setError(toApiError(e).message);
    },
  });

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

      {isGoogle ? (
        <Card style={{ gap: spacing.md }}>
          <Text>
            Accounts that use Google sign-in are deleted by our support team. Write to us from your account
            email and we will take care of it.
          </Text>
          <Button
            title="Email Support"
            icon="mail-outline"
            fullWidth
            onPress={() =>
              void openLink(`mailto:${CONTACT.email}?subject=${encodeURIComponent('Delete my RKS account')}`)
            }
          />
        </Card>
      ) : (
        <Card style={{ gap: spacing.md }}>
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
          <Button
            title="Delete Account"
            variant="destructive"
            fullWidth
            onPress={() => (password ? setConfirming(true) : setError('Enter your password.'))}
          />
        </Card>
      )}

      <ConfirmDialog
        visible={confirming}
        title="Delete your account?"
        message="You'll be signed out on every device. You can restore the account by signing in within 48 hours."
        confirmLabel="Delete"
        destructive
        loading={del.isPending}
        onConfirm={() => del.mutate({ password })}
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
