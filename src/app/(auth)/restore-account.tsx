import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { authApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import { Button, Card, Text, useIsOffline } from '@/components/ui';
import {
  AUTH_ROUTES,
  clearRestoreCredentials,
  getRestoreCredentials,
  useAuthExit,
} from '@/features/auth/authFlow';
import { AuthScaffold, FormNotice } from '@/features/auth/AuthScaffold';
import { formatDateTime } from '@/lib/format';
import { useTheme } from '@/theme';

/**
 * T3.1.2 Restore an account scheduled for deletion (flows §4.6).
 * Reached from sign-in (403) or sign-up (409) with the typed email + password held in memory only,
 * or from Continue with Google / Sign in with Apple (403, T8.2.2 / T8.3) with the token held in memory only.
 */
export default function RestoreAccountScreen() {
  const { spacing } = useTheme();
  const { finish } = useAuthExit();
  const offline = useIsOffline();
  // Read once: the credentials are cleared when the auth modal closes.
  const [creds] = useState(getRestoreCredentials);
  const [error, setError] = useState<string | null>(null);
  const [windowEnded, setWindowEnded] = useState(false);

  const restore = useMutation({
    mutationFn: () => {
      const c = creds!;
      if (c.kind === 'google') return authApi.google(c.idToken, { restoreDeletion: true });
      if (c.kind === 'apple') {
        return authApi.apple({
          identityToken: c.identityToken,
          authorizationCode: c.authorizationCode,
          restoreDeletion: true,
        });
      }
      return authApi.cancelDeletion({ email: c.email, password: c.password });
    },
    onSuccess: (auth) => finish(auth, 'Your account has been restored.'),
    onError: (e) => {
      const err = toApiError(e);
      if (err.status === 410 || err.code === 'ACCOUNT_DELETED') {
        setWindowEnded(true);
        setError('The restore window has ended. This account can no longer be restored.');
      } else if (err.status === 401 && creds?.kind !== 'google' && creds?.kind !== 'apple') {
        setError('That password is not correct. Go back and sign in again.');
      } else if (creds?.kind === 'google' && err.code !== 'ACCOUNT_PENDING_DELETION') {
        setError('Google sign-in has expired. Go back and choose Continue with Google again.');
      } else if (creds?.kind === 'apple' && err.code !== 'ACCOUNT_PENDING_DELETION') {
        setError('Apple sign-in has expired. Go back and choose Sign in with Apple again.');
      } else if (err.status === 404) {
        setError('This account is no longer scheduled for deletion. Please sign in.');
      } else {
        setError(err.message);
      }
    },
  });

  function notNow() {
    clearRestoreCredentials();
    router.replace(AUTH_ROUTES.signIn);
  }

  if (!creds) {
    // Opened directly (e.g. after the app restarted): nothing to restore with.
    return (
      <AuthScaffold title="Restore Account" heading="Restore your" phrase="account">
        <FormNotice tone="info" message="Sign in again to restore your account." />
        <Button title="Sign In" arrow fullWidth onPress={notNow} />
      </AuthScaffold>
    );
  }

  const when = creds.deletionScheduledFor ? formatDateTime(creds.deletionScheduledFor) : null;

  return (
    <AuthScaffold
      title="Restore Account"
      heading="Restore your"
      phrase="account"
      subtitle={creds.email ?? undefined}
    >
      <Card tone="notice">
        <Text>
          {when
            ? `Your account will be deleted on ${when} (IST). Restore it to keep using RKS.`
            : 'Your account is scheduled for deletion. Restore it to keep using RKS.'}
        </Text>
      </Card>

      {error ? <FormNotice message={error} /> : null}

      <View style={{ gap: spacing.sm }}>
        {!windowEnded ? (
          <Button
            title="Restore Account"
            arrow
            fullWidth
            loading={restore.isPending}
            disabled={offline}
            onPress={() => {
              setError(null);
              restore.mutate();
            }}
          />
        ) : null}
        <Button title="Not Now" variant="secondary" fullWidth onPress={notNow} />
      </View>
    </AuthScaffold>
  );
}
