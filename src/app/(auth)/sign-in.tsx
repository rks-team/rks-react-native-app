import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { type TextInput as RNTextInput, View } from 'react-native';

import { authApi } from '@/api/endpoints';
import { type ApiError, toApiError } from '@/api/errors';
import { Button, PasswordInput, Text, TextInput, useIsOffline } from '@/components/ui';
import { AUTH_ROUTES, setRestoreCredentials, useAuthExit } from '@/features/auth/authFlow';
import { AppleSignInButton } from '@/features/auth/AppleSignIn';
import { GoogleSignInButton, googleSignInAvailable } from '@/features/auth/GoogleSignIn';
import { AuthScaffold, FormNotice, TextLink } from '@/features/auth/AuthScaffold';
import { normaliseEmail, validateEmail, validateRequiredPassword } from '@/features/auth/validation';
import { useTheme } from '@/theme';

type FieldErrors = { email?: string; password?: string };
/** Which helpful link to show with a server error (flows §4.1). */
type ErrorAction = 'createAccount' | 'forgotPassword' | null;

/** T3.1.1 Sign in with email (flows §4.1). */
export default function SignInScreen() {
  const { spacing } = useTheme();
  const params = useLocalSearchParams<{ email?: string }>();
  const { close, finish } = useAuthExit();
  const offline = useIsOffline();
  const passwordRef = useRef<ComponentRef<typeof RNTextInput>>(null);

  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [errorAction, setErrorAction] = useState<ErrorAction>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const login = useMutation({
    mutationFn: (body: { email: string; password: string }) => authApi.login(body),
    onSuccess: (auth) => finish(auth),
    onError: (e, body) => handleError(toApiError(e), body),
  });

  function handleError(err: ApiError, body: { email: string; password: string }) {
    const msg = err.message.toLowerCase();
    if (err.code === 'ACCOUNT_PENDING_DELETION') {
      const scheduled = (err.data as { deletionScheduledFor?: string } | undefined)?.deletionScheduledFor;
      setRestoreCredentials({ ...body, deletionScheduledFor: scheduled ?? null });
      setPassword('');
      router.push(AUTH_ROUTES.restoreAccount);
      return;
    }
    if (err.code === 'EMAIL_NOT_VERIFIED') {
      // The backend has already emailed a code.
      router.push(AUTH_ROUTES.verifyEmail(body.email));
      return;
    }
    if (err.code === 'ACCOUNT_DELETED') {
      setFormError('This account was deleted.');
      return;
    }
    if (err.status === 401 && msg.includes('no account')) {
      setFieldErrors({ email: 'We could not find an account with this email.' });
      setErrorAction('createAccount');
      return;
    }
    if (err.status === 401 && msg.includes('password')) {
      setFieldErrors({ password: 'That password is not correct.' });
      setErrorAction('forgotPassword');
      return;
    }
    if (err.status === 403 && msg.includes('google')) {
      setFormError('This email signs in with Google. Use Continue with Google below.');
      return;
    }
    if (err.status === 400 && msg.includes('forgot password')) {
      setFormError('This account has no password yet. Use Forgot Password to set one.');
      setErrorAction('forgotPassword');
      return;
    }
    setFormError(err.message);
  }

  function submit() {
    if (login.isPending) return;
    const errors: FieldErrors = {
      email: validateEmail(email),
      password: validateRequiredPassword(password),
    };
    setFieldErrors(errors);
    setErrorAction(null);
    setFormError(null);
    if (errors.email || errors.password) return;
    login.mutate({ email: normaliseEmail(email), password });
  }

  return (
    <AuthScaffold
      title="Sign In"
      heading="Welcome"
      phrase="back"
      subtitle="Sign in to see your calls, plans and quizzes."
      showLogo
      onClose={close}
    >
      <View style={{ gap: spacing.md }}>
        <TextInput
          label="Email"
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined }));
          }}
          error={fieldErrors.email}
          placeholder="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          leftIcon="mail-outline"
        />
        {errorAction === 'createAccount' ? (
          <TextLink label="Create an account" onPress={() => router.replace(AUTH_ROUTES.signUp)} />
        ) : null}

        <PasswordInput
          ref={passwordRef}
          label="Password"
          value={password}
          onChangeText={(t) => {
            setPassword(t);
            if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
          }}
          error={fieldErrors.password}
          placeholder="Your password"
          returnKeyType="go"
          onSubmitEditing={submit}
          leftIcon="lock-closed-outline"
        />
        <View style={{ alignItems: 'flex-end', marginTop: -spacing.xs }}>
          <TextLink
            label="Forgot password?"
            onPress={() => router.push(AUTH_ROUTES.forgotPassword(normaliseEmail(email)))}
          />
        </View>

        {formError ? <FormNotice message={formError} /> : null}

        <Button
          title="Sign In"
          arrow
          fullWidth
          loading={login.isPending}
          disabled={offline}
          onPress={submit}
        />
        {offline ? (
          <Text variant="small" color="muted" align="center">
            You are offline. Connect to the internet to sign in.
          </Text>
        ) : null}
        <GoogleSignInButton
          disabled={offline}
          onSignedIn={(auth) => void finish(auth)}
          onError={(message) => {
            setFieldErrors({});
            setErrorAction(null);
            setFormError(message);
          }}
        />
        <AppleSignInButton
          divider={!googleSignInAvailable}
          disabled={offline}
          onSignedIn={(auth) => void finish(auth)}
          onError={(message) => {
            setFieldErrors({});
            setErrorAction(null);
            setFormError(message);
          }}
        />
      </View>

      <View style={{ alignItems: 'center', gap: spacing.xxs }}>
        <Text variant="small" color="muted">
          New to RKS?
        </Text>
        <Button
          title="Create Account"
          variant="secondary"
          fullWidth
          onPress={() => router.replace(AUTH_ROUTES.signUp)}
        />
      </View>
    </AuthScaffold>
  );
}
