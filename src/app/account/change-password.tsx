import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';

import { accountApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import { Button, Card, Header, PasswordInput, Screen, toast } from '@/components/ui';
import { FormNotice } from '@/features/auth/AuthScaffold';
import { validateNewPassword } from '@/features/auth/validation';
import { useTheme } from '@/theme';

type Errors = { current?: string; next?: string; confirm?: string };

/** T3.8.2 Change password (flows §11.1). Email accounts only. */
export default function ChangePasswordScreen() {
  const { spacing } = useTheme();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: accountApi.changePassword,
    onSuccess: () => {
      toast.success('Password updated.');
      router.back();
    },
    onError: (e) => {
      const err = toApiError(e);
      if (/incorrect|current/i.test(err.message)) setErrors({ current: err.message });
      else setFormError(err.message);
    },
  });

  function submit() {
    const e: Errors = {
      current: current ? undefined : 'Enter your current password.',
      next:
        validateNewPassword(next) ??
        (next === current ? 'Choose a password you have not used here.' : undefined),
      confirm: confirm === next ? undefined : 'The passwords do not match.',
    };
    setErrors(e);
    setFormError(null);
    if (e.current || e.next || e.confirm) return;
    save.mutate({ currentPassword: current, newPassword: next });
  }

  const clear = (k: keyof Errors) => setErrors((e) => ({ ...e, [k]: undefined }));
  return (
    <Screen edges={['bottom']} header={<Header title="Change Password" back />}>
      <Card style={{ gap: spacing.md }}>
        <PasswordInput
          label="Current password"
          value={current}
          onChangeText={(t) => {
            setCurrent(t);
            clear('current');
          }}
          error={errors.current}
          autoComplete="current-password"
        />
        <PasswordInput
          label="New password"
          value={next}
          onChangeText={(t) => {
            setNext(t);
            clear('next');
          }}
          error={errors.next}
          hint="At least 6 characters."
          autoComplete="new-password"
        />
        <PasswordInput
          label="Confirm new password"
          value={confirm}
          onChangeText={(t) => {
            setConfirm(t);
            clear('confirm');
          }}
          error={errors.confirm}
          autoComplete="new-password"
          onSubmitEditing={submit}
        />
        {formError ? <FormNotice message={formError} /> : null}
        <Button title="Update Password" fullWidth loading={save.isPending} onPress={submit} />
      </Card>
    </Screen>
  );
}
