import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';

import { accountApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import { Button, Card, Header, PasswordInput, Screen, Text, TextInput, toast } from '@/components/ui';
import { FormNotice } from '@/features/auth/AuthScaffold';
import { normaliseEmail, validateEmail } from '@/features/auth/validation';
import { useSessionStore, useUser } from '@/store/sessionStore';
import { useTheme } from '@/theme';

/** T3.8.2 Change email (flows §11.1). Email accounts only. */
export default function ChangeEmailScreen() {
  const { spacing } = useTheme();
  const user = useUser();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: accountApi.changeEmail,
    onSuccess: async (r) => {
      await useSessionStore.getState().refreshUser();
      toast.success(`Your email is now ${r.email}.`);
      router.back();
    },
    onError: (e) => {
      const err = toApiError(e);
      if (/password/i.test(err.message)) setErrors({ password: err.message });
      else setFormError(err.message);
    },
  });

  function submit() {
    const next = {
      email:
        validateEmail(email) ??
        (normaliseEmail(email) === user?.email?.toLowerCase() ? 'This is already your email.' : undefined),
      password: password ? undefined : 'Enter your current password.',
    };
    setErrors(next);
    setFormError(null);
    if (next.email || next.password) return;
    save.mutate({ newEmail: normaliseEmail(email), password });
  }

  return (
    <Screen edges={['bottom']} header={<Header title="Change Email" back />}>
      <Text color="muted">Current email: {user?.email}</Text>
      <Card style={{ gap: spacing.md }}>
        <TextInput
          label="New email"
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            setErrors((e) => ({ ...e, email: undefined }));
          }}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
        <PasswordInput
          label="Current password"
          value={password}
          onChangeText={(t) => {
            setPassword(t);
            setErrors((e) => ({ ...e, password: undefined }));
          }}
          error={errors.password}
          autoComplete="current-password"
          onSubmitEditing={submit}
        />
        {formError ? <FormNotice message={formError} /> : null}
        <Button title="Save Email" fullWidth loading={save.isPending} onPress={submit} />
      </Card>
      <Text variant="small" color="muted">
        You sign in with the new email from now on.
      </Text>
    </Screen>
  );
}
