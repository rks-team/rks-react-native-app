import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { type TextInput as RNTextInput, View } from 'react-native';

import { authApi } from '@/api/endpoints';
import { type ApiError, toApiError } from '@/api/errors';
import { Button, PasswordInput, Text, TextInput, toast, useIsOffline } from '@/components/ui';
import { AUTH_ROUTES, setRestoreCredentials, useAuthExit } from '@/features/auth/authFlow';
import { AppleSignInButton } from '@/features/auth/AppleSignIn';
import { GoogleSignInButton, googleSignInAvailable } from '@/features/auth/GoogleSignIn';
import { AuthScaffold, FormNotice, TextLink } from '@/features/auth/AuthScaffold';
import {
  normaliseEmail,
  normaliseMobile,
  PASSWORD_MIN,
  validateEmail,
  validateMobile,
  validateName,
  validateNewPassword,
} from '@/features/auth/validation';
import { PRIVACY_POLICY_URL } from '@/features/home/content';
import { openLink } from '@/lib/links';
import { useTheme } from '@/theme';

type Fields = { name: string; email: string; mobile: string; password: string };
type FieldErrors = Partial<Record<keyof Fields, string>>;
type Body = { name: string; email: string; mobileNumber: string; password: string };
/** Button shown with a server error (flows §4.2). */
type ErrorAction = 'signIn' | null;

/** T3.1.3 (part 1) Create account (flows §4.2). */
export default function SignUpScreen() {
  const { spacing } = useTheme();
  const { close, finish } = useAuthExit();
  const offline = useIsOffline();
  const emailRef = useRef<ComponentRef<typeof RNTextInput>>(null);
  const mobileRef = useRef<ComponentRef<typeof RNTextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof RNTextInput>>(null);

  const [fields, setFields] = useState<Fields>({ name: '', email: '', mobile: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [errorAction, setErrorAction] = useState<ErrorAction>(null);

  const signup = useMutation({
    mutationFn: (body: Body) => authApi.signup(body),
    onSuccess: (res, body) => {
      // Backend test mode (SKIP_OTP=true) verifies instantly: go straight to sign in.
      if (/verified/i.test(res.message)) {
        toast.success('Account created. Please sign in.');
        router.replace(AUTH_ROUTES.signInWithEmail(body.email));
        return;
      }
      router.push(AUTH_ROUTES.verifyEmail(body.email));
    },
    onError: (e, body) => handleError(toApiError(e), body),
  });

  function handleError(err: ApiError, body: Body) {
    const msg = err.message.toLowerCase();
    if (err.code === 'ACCOUNT_PENDING_DELETION') {
      setRestoreCredentials({ email: body.email, password: body.password, deletionScheduledFor: null });
      router.push(AUTH_ROUTES.restoreAccount);
      return;
    }
    if (err.status === 409 && msg.includes('google')) {
      setFormError('This email signs in with Google. Use Continue with Google below.');
      return;
    }
    if (err.status === 409) {
      setErrors({ email: 'An account already uses this email.' });
      setErrorAction('signIn');
      return;
    }
    if (err.status === 500 && msg.includes('email')) {
      setFormError("We couldn't send the code. Check the email address and try again.");
      return;
    }
    setFormError(err.message);
  }

  function update<K extends keyof Fields>(key: K, value: string) {
    setFields((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function submit() {
    if (signup.isPending) return;
    const next: FieldErrors = {
      name: validateName(fields.name),
      email: validateEmail(fields.email),
      mobile: validateMobile(fields.mobile),
      password: validateNewPassword(fields.password),
    };
    setErrors(next);
    setFormError(null);
    setErrorAction(null);
    if (Object.values(next).some(Boolean)) return;
    signup.mutate({
      name: fields.name.trim(),
      email: normaliseEmail(fields.email),
      mobileNumber: normaliseMobile(fields.mobile),
      password: fields.password,
    });
  }

  return (
    <AuthScaffold
      title="Create Account"
      heading="Join"
      phrase="RKS"
      subtitle="We'll email you a code to confirm your address."
      onClose={close}
    >
      <View style={{ gap: spacing.md }}>
        <TextInput
          label="Full name"
          value={fields.name}
          onChangeText={(t) => update('name', t)}
          error={errors.name}
          placeholder="Full Name"
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => emailRef.current?.focus()}
          leftIcon="person-outline"
        />
        <TextInput
          ref={emailRef}
          label="Email"
          value={fields.email}
          onChangeText={(t) => update('email', t)}
          error={errors.email}
          placeholder="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => mobileRef.current?.focus()}
          leftIcon="mail-outline"
        />
        {errorAction === 'signIn' ? (
          <Button
            title="Sign In Instead"
            variant="secondary"
            size="sm"
            onPress={() => router.replace(AUTH_ROUTES.signInWithEmail(normaliseEmail(fields.email)))}
          />
        ) : null}
        <TextInput
          ref={mobileRef}
          label="Mobile number"
          value={fields.mobile}
          onChangeText={(t) => update('mobile', t.replace(/[^\d+ ]/g, ''))}
          error={errors.mobile}
          placeholder="10-digit number"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          maxLength={14}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          prefix="+91"
        />
        <PasswordInput
          ref={passwordRef}
          label="Password"
          value={fields.password}
          onChangeText={(t) => update('password', t)}
          error={errors.password}
          placeholder={`At least ${PASSWORD_MIN} characters`}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={submit}
          leftIcon="lock-closed-outline"
        />

        {formError ? <FormNotice message={formError} /> : null}

        <Button
          title="Create Account"
          arrow
          fullWidth
          loading={signup.isPending}
          disabled={offline}
          onPress={submit}
        />
        {offline ? (
          <Text variant="small" color="muted" align="center">
            You are offline. Connect to the internet to create an account.
          </Text>
        ) : null}
        <GoogleSignInButton
          disabled={offline}
          onSignedIn={(auth) => void finish(auth)}
          onError={(message) => {
            setErrors({});
            setErrorAction(null);
            setFormError(message);
          }}
        />
        <AppleSignInButton
          divider={!googleSignInAvailable}
          disabled={offline}
          onSignedIn={(auth) => void finish(auth)}
          onError={(message) => {
            setErrors({});
            setErrorAction(null);
            setFormError(message);
          }}
        />
      </View>

      <View style={{ alignItems: 'center', gap: spacing.xxs }}>
        <Text variant="small" color="muted">
          Already have an account?
        </Text>
        <Button
          title="Sign In"
          variant="secondary"
          fullWidth
          onPress={() => router.replace(AUTH_ROUTES.signIn)}
        />
        <TextLink label="Privacy Policy" onPress={() => void openLink(PRIVACY_POLICY_URL)} />
      </View>
    </AuthScaffold>
  );
}
