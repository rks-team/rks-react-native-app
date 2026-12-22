import { useMutation } from '@tanstack/react-query';
import { type Href, router, useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { accountApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import { Button, Card, Header, OTPInput, Screen, Text, TextInput, toast } from '@/components/ui';
import { FormNotice } from '@/features/auth/AuthScaffold';
import { normaliseEmail, validateEmail, validateOtp } from '@/features/auth/validation';
import { clearPendingAction, usePendingActionStore } from '@/store/pendingAction';
import { useSessionStore } from '@/store/sessionStore';
import { useTheme } from '@/theme';

/**
 * T8.7.9 Add email: for Apple accounts whose Apple ID has no email (phone-only), so Apple shared none.
 * Asked only when a feature needs it (paying: the invoice is emailed), or from Profile. Two steps:
 * the email, then the 6-digit code sent to it. Like Verification, finishing goes back and the
 * purchase underneath resumes on its own; leaving early cancels that purchase.
 */
export default function AddEmailScreen() {
  const { spacing } = useTheme();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [errors, setErrors] = useState<{ email?: string; otp?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const done = useRef(false);

  // The purchase that sent the user here was held until this screen opened; from now on the
  // purchase screen may resume it when it is in front again.
  useEffect(() => {
    usePendingActionStore.getState().release();
  }, []);

  const navigation = useNavigation() as unknown as {
    addListener: (type: 'beforeRemove', listener: () => void) => () => void;
  };
  useEffect(
    () =>
      navigation.addListener('beforeRemove', () => {
        if (!done.current) clearPendingAction();
      }),
    [navigation],
  );

  const send = useMutation({
    mutationFn: accountApi.addEmail,
    onSuccess: (r) => {
      setSentTo(r.email);
      setOtp('');
      setFormError(null);
      toast.info(`We sent a code to ${r.email}.`);
    },
    onError: (e) => {
      const err = toApiError(e);
      if (err.code === 'EMAIL_INVALID' || err.code === 'EMAIL_IN_USE') setErrors({ email: err.message });
      else setFormError(err.message);
    },
  });

  const verify = useMutation({
    mutationFn: accountApi.verifyAddEmail,
    onSuccess: async (r) => {
      done.current = true;
      await useSessionStore.getState().refreshUser();
      toast.success(`Email added: ${r.email}`);
      if (router.canGoBack()) router.back();
      else router.replace('/' as Href);
    },
    onError: (e) => {
      const err = toApiError(e);
      if (err.code === 'OTP_INVALID') setErrors({ otp: err.message });
      else setFormError(err.message);
    },
  });

  function sendCode() {
    const emailError = validateEmail(email);
    setErrors({ email: emailError });
    setFormError(null);
    if (emailError) return;
    send.mutate({ email: normaliseEmail(email) });
  }

  function confirm() {
    const otpError = validateOtp(otp);
    setErrors({ otp: otpError });
    setFormError(null);
    if (otpError) return;
    verify.mutate({ otp });
  }

  return (
    <Screen edges={['bottom']} header={<Header title="Add Email" back />}>
      <Text color="muted">
        Your Apple Account didn’t share an email with us. Add one to receive your payment invoices.
      </Text>
      <Card style={{ gap: spacing.md }}>
        <TextInput
          label="Email"
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            setErrors((e) => ({ ...e, email: undefined }));
            if (sentTo) setSentTo(null);
          }}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          onSubmitEditing={sendCode}
        />
        <Button
          title={sentTo ? 'Send Code Again' : 'Send Code'}
          variant={sentTo ? 'secondary' : 'primary'}
          fullWidth
          loading={send.isPending}
          onPress={sendCode}
        />
        {sentTo ? (
          <>
            <Text variant="small" color="muted">
              Enter the 6-digit code we sent to {sentTo}.
            </Text>
            <OTPInput
              value={otp}
              onChange={(v) => {
                setOtp(v);
                setErrors((e) => ({ ...e, otp: undefined }));
              }}
              error={errors.otp}
            />
            <Button title="Confirm Email" fullWidth loading={verify.isPending} onPress={confirm} />
          </>
        ) : null}
        {formError ? <FormNotice message={formError} /> : null}
      </Card>
    </Screen>
  );
}
