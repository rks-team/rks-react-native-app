import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { type TextInput as RNTextInput, View } from 'react-native';

import { authApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import { Button, OTPInput, PasswordInput, Text, TextInput, toast, useIsOffline } from '@/components/ui';
import { AUTH_ROUTES } from '@/features/auth/authFlow';
import { AuthScaffold, FormNotice, TextLink } from '@/features/auth/AuthScaffold';
import {
  normaliseEmail,
  PASSWORD_MIN,
  validateEmail,
  validateNewPassword,
  validateOtp,
} from '@/features/auth/validation';
import { useTheme } from '@/theme';

type ResetErrors = { code?: string; password?: string; confirm?: string };

/**
 * T3.1.4 Forgot → reset password as one continuous screen (flows §4.4 [Redesign]):
 * step 1 email → step 2 code + new password + confirm.
 */
export default function ForgotPasswordScreen() {
  const { spacing } = useTheme();
  const params = useLocalSearchParams<{ email?: string }>();
  const offline = useIsOffline();
  const confirmRef = useRef<ComponentRef<typeof RNTextInput>>(null);

  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState(params.email ?? '');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<ResetErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const sendCode = useMutation({
    mutationFn: (value: string) => authApi.forgotPassword({ email: value }),
    onSuccess: () => {
      setFormError(null);
      setCode('');
      setStep('reset');
    },
    onError: (e) => setFormError(toApiError(e).message),
  });

  const reset = useMutation({
    mutationFn: (body: { email: string; otp: string; newPassword: string }) => authApi.resetPassword(body),
    onSuccess: (_res, body) => {
      toast.success('Password updated. Sign in with your new password.');
      router.replace(AUTH_ROUTES.signInWithEmail(body.email));
    },
    onError: (e) => {
      const err = toApiError(e);
      const msg = err.message.toLowerCase();
      if (err.status === 400 && msg.includes('invalid otp')) {
        setErrors({ code: "That code doesn't match. Try again." });
      } else if (err.status === 400 && msg.includes('expired')) {
        setErrors({ code: 'Your code expired. Send a new one.' });
      } else if (err.status === 400 && msg.includes('no password reset')) {
        setFormError('We could not find a reset request for this email. Send a new code.');
      } else if (err.status === 404) {
        setFormError('We could not find an account with this email.');
      } else {
        setFormError(err.message);
      }
    },
  });

  function submitEmail() {
    if (sendCode.isPending) return;
    const invalid = validateEmail(email);
    setEmailError(invalid);
    setFormError(null);
    if (invalid) return;
    sendCode.mutate(normaliseEmail(email));
  }

  function submitReset() {
    if (reset.isPending) return;
    const next: ResetErrors = {
      code: validateOtp(code),
      password: validateNewPassword(password),
      confirm: !confirm
        ? 'Enter the new password again.'
        : confirm !== password
          ? 'The passwords do not match.'
          : undefined,
    };
    setErrors(next);
    setFormError(null);
    if (next.code || next.password || next.confirm) return;
    reset.mutate({ email: normaliseEmail(email), otp: code, newPassword: password });
  }

  if (step === 'email') {
    return (
      <AuthScaffold
        title="Forgot Password"
        heading="Reset your"
        phrase="password"
        subtitle="Enter the email you signed up with. We'll send you a code."
      >
        <View style={{ gap: spacing.md }}>
          <TextInput
            label="Email"
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              if (emailError) setEmailError(undefined);
            }}
            error={emailError}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={submitEmail}
            leftIcon="mail-outline"
            autoFocus={!params.email}
          />
          {formError ? <FormNotice message={formError} /> : null}
          <Button
            title="Send Code"
            arrow
            fullWidth
            loading={sendCode.isPending}
            disabled={offline}
            onPress={submitEmail}
          />
          {offline ? (
            <Text variant="small" color="muted" align="center">
              You are offline. Connect to the internet to continue.
            </Text>
          ) : null}
        </View>
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold
      title="Reset Password"
      heading="Choose a new"
      phrase="password"
      onBack={() => {
        setFormError(null);
        setErrors({});
        setStep('email');
      }}
    >
      <FormNotice
        tone="info"
        message={`If an account exists for ${normaliseEmail(email)}, we've sent a code. It is valid for 10 minutes.`}
      />
      <View style={{ gap: spacing.md }}>
        <View style={{ gap: spacing.xxs }}>
          <Text variant="small" color="ink">
            Code
          </Text>
          <OTPInput
            value={code}
            onChange={(v) => {
              setCode(v);
              if (errors.code) setErrors((e) => ({ ...e, code: undefined }));
            }}
            error={errors.code}
          />
        </View>
        <PasswordInput
          label="New password"
          value={password}
          onChangeText={(t) => {
            setPassword(t);
            if (errors.password) setErrors((e) => ({ ...e, password: undefined }));
          }}
          error={errors.password}
          placeholder={`At least ${PASSWORD_MIN} characters`}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => confirmRef.current?.focus()}
          leftIcon="lock-closed-outline"
        />
        <PasswordInput
          ref={confirmRef}
          label="Confirm new password"
          value={confirm}
          onChangeText={(t) => {
            setConfirm(t);
            if (errors.confirm) setErrors((e) => ({ ...e, confirm: undefined }));
          }}
          error={errors.confirm}
          placeholder="Type it again"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={submitReset}
          leftIcon="lock-closed-outline"
        />

        {formError ? <FormNotice message={formError} /> : null}

        <Button
          title="Update Password"
          arrow
          fullWidth
          loading={reset.isPending}
          disabled={offline}
          onPress={submitReset}
        />
      </View>
      <View style={{ alignItems: 'center' }}>
        <TextLink
          label={sendCode.isPending ? 'Sending…' : 'Send a new code'}
          onPress={() => {
            if (!sendCode.isPending && !offline) {
              sendCode.mutate(normaliseEmail(email), {
                onSuccess: () => toast.info('If an account exists, we have sent a new code.'),
              });
            }
          }}
        />
      </View>
    </AuthScaffold>
  );
}
