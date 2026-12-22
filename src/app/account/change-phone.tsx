import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';

import { accountApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import {
  Button,
  Card,
  Header,
  OTPInput,
  PasswordInput,
  Screen,
  Text,
  TextInput,
  toast,
} from '@/components/ui';
import { FormNotice } from '@/features/auth/AuthScaffold';
import { normaliseMobile, validateMobile, validateOtp } from '@/features/auth/validation';
import { useSessionStore, useUser } from '@/store/sessionStore';
import { useTheme } from '@/theme';
import { visibleEmail } from '@/features/auth/appleEmail';
import { confirmsWithApple, getAppleIdentityToken } from '@/features/auth/appleConfirm';

/**
 * T3.8.2 Change phone (flows §11.1). Email accounts confirm with their password; Google accounts
 * confirm with a 6-digit code emailed to them (`/auth/action-otp`, B19). T8.7.9: an Apple account with
 * no email confirms by signing in with Apple again when saving.
 */
export default function ChangePhoneScreen() {
  const { spacing } = useTheme();
  const user = useUser();
  // No password on Google / Apple accounts: confirm with an emailed code instead.
  const usesApple = confirmsWithApple(user);
  const isGoogle = !usesApple && (user?.provider === 'google' || user?.provider === 'apple');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [errors, setErrors] = useState<{ phone?: string; password?: string; otp?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const sendCode = useMutation({
    mutationFn: accountApi.actionOtp,
    onSuccess: () => {
      setCodeSent(true);
      toast.info(`We sent a code to ${visibleEmail(user) ?? 'your email'}.`);
    },
    onError: (e) => setFormError(toApiError(e).message),
  });

  const save = useMutation({
    mutationFn: accountApi.changePhone,
    onSuccess: async () => {
      await useSessionStore.getState().refreshUser();
      toast.success('Your mobile number is updated.');
      router.back();
    },
    onError: (e) => {
      const err = toApiError(e);
      if (err.code === 'OTP_INVALID') setErrors({ otp: err.message });
      else if (/password/i.test(err.message)) setErrors({ password: err.message });
      else setFormError(err.message);
    },
  });

  async function submit() {
    if (usesApple) {
      const phoneError = validateMobile(phone);
      setErrors({ phone: phoneError });
      setFormError(null);
      if (phoneError) return;
      try {
        const appleIdentityToken = await getAppleIdentityToken();
        if (appleIdentityToken) save.mutate({ newPhone: normaliseMobile(phone), appleIdentityToken });
      } catch (e) {
        setFormError(e instanceof Error ? e.message : 'Please try again.');
      }
      return;
    }
    const next = {
      phone: validateMobile(phone),
      password: isGoogle ? undefined : password ? undefined : 'Enter your current password.',
      otp: isGoogle ? (codeSent ? validateOtp(otp) : 'Send the code first.') : undefined,
    };
    setErrors(next);
    setFormError(null);
    if (next.phone || next.password || next.otp) return;
    const newPhone = normaliseMobile(phone);
    save.mutate(isGoogle ? { newPhone, otp } : { newPhone, password });
  }

  const current = user?.mobileNumber?.replace(/\D/g, '').slice(-10);
  return (
    <Screen edges={['bottom']} header={<Header title="Change Phone" back />}>
      {current ? <Text color="muted">Current number: +91 {current}</Text> : null}
      <Card style={{ gap: spacing.md }}>
        <TextInput
          label="New mobile number"
          prefix="+91"
          value={phone}
          onChangeText={(t) => {
            setPhone(normaliseMobile(t));
            setErrors((e) => ({ ...e, phone: undefined }));
          }}
          error={errors.phone}
          keyboardType="phone-pad"
          maxLength={10}
        />
        {usesApple ? (
          <Text variant="small" color="muted">
            To confirm it’s you, you’ll sign in with Apple once more when you save.
          </Text>
        ) : isGoogle ? (
          <>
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
                    setErrors((e) => ({ ...e, otp: undefined }));
                  }}
                  error={errors.otp}
                />
              </>
            ) : errors.otp ? (
              <Text variant="small" color="error">
                {errors.otp}
              </Text>
            ) : null}
          </>
        ) : (
          <PasswordInput
            label="Current password"
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              setErrors((e) => ({ ...e, password: undefined }));
            }}
            error={errors.password}
            autoComplete="current-password"
            onSubmitEditing={() => void submit()}
          />
        )}
        {formError ? <FormNotice message={formError} /> : null}
        <Button title="Save Number" fullWidth loading={save.isPending} onPress={() => void submit()} />
      </Card>
    </Screen>
  );
}
