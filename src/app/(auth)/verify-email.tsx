import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { authApi } from '@/api/endpoints';
import { type ApiError, toApiError } from '@/api/errors';
import { Button, OTPInput, Text, useIsOffline } from '@/components/ui';
import { AUTH_ROUTES, useAuthExit } from '@/features/auth/authFlow';
import { AuthScaffold, FormNotice, TextLink } from '@/features/auth/AuthScaffold';
import { OTP_LENGTH, validateOtp } from '@/features/auth/validation';
import { useTheme } from '@/theme';

/** Backend rules (api-contract §2): codes last 10 minutes; resend has a 30 s cooldown. */
const CODE_VALID_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;

type Blocking = 'alreadyVerified' | 'pendingDeletion' | null;

function formatClock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/** T3.1.3 (part 2) Verify email with the 6-digit code (flows §4.3). */
export default function VerifyEmailScreen() {
  const { spacing } = useTheme();
  const { email = '' } = useLocalSearchParams<{ email: string }>();
  const { finish } = useAuthExit();
  const offline = useIsOffline();

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | null>(null);
  const [blocking, setBlocking] = useState<Blocking>(null);
  const [sentAt, setSentAt] = useState(() => Date.now());
  const [resendAt, setResendAt] = useState(() => Date.now() + RESEND_COOLDOWN_MS);
  const [now, setNow] = useState(() => Date.now());
  const lastSubmitted = useRef<string | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const expiresIn = sentAt + CODE_VALID_MS - now;
  const resendIn = resendAt - now;
  const expired = expiresIn <= 0;

  const verify = useMutation({
    mutationFn: (otp: string) => authApi.verifyOtp({ email, otp }),
    onSuccess: (auth) => finish(auth, 'Your email is verified. Welcome to RKS.'),
    onError: (e) => handleVerifyError(toApiError(e)),
  });

  const resend = useMutation({
    mutationFn: () => authApi.resendOtp({ email }),
    onSuccess: () => {
      const t = Date.now();
      setSentAt(t);
      setResendAt(t + RESEND_COOLDOWN_MS);
      setCode('');
      setError(undefined);
      lastSubmitted.current = null;
      setNotice('A new code has been sent.');
    },
    onError: (e) => {
      const err = toApiError(e);
      if (err.code === 'OTP_RATE_LIMITED') {
        const wait = (err.data as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds ?? 30;
        setResendAt(Date.now() + wait * 1000);
      }
      setNotice(null);
      setError(err.message);
    },
  });

  function handleVerifyError(err: ApiError) {
    const msg = err.message.toLowerCase();
    if (err.code === 'ACCOUNT_PENDING_DELETION') {
      setBlocking('pendingDeletion');
      return;
    }
    if (err.status === 404) {
      setBlocking('alreadyVerified');
      return;
    }
    if (err.status === 400 && msg.includes('expired')) {
      setSentAt(0); // show the expired state
      setError('Your code expired. Request a new one.');
      return;
    }
    if (err.status === 400 && msg.includes('invalid')) {
      setError("That code doesn't match. Try again.");
      return;
    }
    setError(err.message);
  }

  function submit(value = code) {
    if (verify.isPending) return;
    const invalid = validateOtp(value);
    if (invalid) {
      setError(invalid);
      return;
    }
    lastSubmitted.current = value;
    setNotice(null);
    setError(undefined);
    verify.mutate(value);
  }

  function onChange(value: string) {
    setCode(value);
    if (error && value.length < OTP_LENGTH) setError(undefined);
    // Auto-submit on the last digit (paste / autofill included), once per code.
    if (value.length === OTP_LENGTH && value !== lastSubmitted.current && !expired && !offline) {
      submit(value);
    }
  }

  if (blocking) {
    return (
      <AuthScaffold title="Verify Email" heading="Check your" phrase="email">
        <FormNotice
          tone="info"
          message={
            blocking === 'alreadyVerified'
              ? 'This email is already verified. Please sign in.'
              : 'This account is scheduled for deletion. Sign in to restore it.'
          }
        />
        <Button
          title="Sign In"
          arrow
          fullWidth
          onPress={() => router.replace(AUTH_ROUTES.signInWithEmail(email))}
        />
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold
      title="Verify Email"
      heading="Check your"
      phrase="email"
      subtitle={`We sent a ${OTP_LENGTH}-digit code to ${email}.`}
    >
      <View style={{ gap: spacing.md }}>
        <OTPInput value={code} onChange={onChange} error={error} />

        <Text
          variant="small"
          color={expired ? 'error' : 'muted'}
          align="center"
          accessibilityLiveRegion="polite"
        >
          {expired ? 'Your code expired. Request a new one.' : `Code valid for ${formatClock(expiresIn)}`}
        </Text>

        {notice ? <FormNotice tone="success" message={notice} /> : null}

        <Button
          title="Verify Email"
          arrow
          fullWidth
          loading={verify.isPending}
          disabled={offline || expired || code.length !== OTP_LENGTH}
          onPress={() => submit()}
        />

        <Button
          title={resendIn > 0 ? `Resend Code in ${formatClock(resendIn)}` : 'Resend Code'}
          variant={expired ? 'primary' : 'secondary'}
          fullWidth
          loading={resend.isPending}
          disabled={offline || resendIn > 0}
          onPress={() => resend.mutate()}
        />

        {offline ? (
          <Text variant="small" color="muted" align="center">
            You are offline. Connect to the internet to continue.
          </Text>
        ) : null}
      </View>

      <View style={{ alignItems: 'center', gap: spacing.xxs }}>
        <Text variant="small" color="muted">
          No email? Check your spam folder, or
        </Text>
        <TextLink label="Change email" onPress={() => router.back()} />
      </View>
    </AuthScaffold>
  );
}
