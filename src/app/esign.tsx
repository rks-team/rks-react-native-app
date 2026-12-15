import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import { Button, ErrorState, Header, Heading, Icon, Screen, Text } from '@/components/ui';
import {
  checkSigned,
  initiateErrorMessage,
  isRedirectUrl,
  redirectStatus,
  startSigning,
  useConfirmSignature,
} from '@/features/esign/esign';
import { FormNotice } from '@/features/auth/AuthScaffold';
import { clearSigningSession, saveSigningSession } from '@/features/esign/signingSession';
import { useSessionStore } from '@/store/sessionStore';
import { useTheme } from '@/theme';

type Phase = 'signing' | 'confirming' | 'load-error';

/**
 * T3.6.2 + T3.6.3: Digio's hosted signing page in a WebView (flows §8).
 * When Digio redirects to our URL, or the user closes the page, the signature is confirmed with
 * `GET /esign/status` (polled for up to 30s). Signed → back to verification, which shows Done and
 * resumes the purchase.
 */
export default function ESignScreen() {
  const params = useLocalSearchParams<{ url: string; name: string; phone: string }>();
  const { colors, spacing } = useTheme();
  const [url, setUrl] = useState(params.url);
  const [phase, setPhase] = useState<Phase>('signing');
  const [restarting, setRestarting] = useState(false);
  const [restartError, setRestartError] = useState<string | null>(null);
  const { state, confirm } = useConfirmSignature();
  const handled = useRef(false);

  // Signed → close; verification shows "You're verified".
  useEffect(() => {
    if (state === 'signed') router.back();
    // The document is gone (expired or replaced): start again from the details form.
    if (state === 'no-document') router.back();
  }, [state]);

  function onRedirect(target: string): void {
    if (handled.current) return;
    handled.current = true;
    void clearSigningSession();
    const status = redirectStatus(target);
    setPhase('confirming');
    // Cancelled or failed on Digio's page: one check (in case it is signed after all), then
    // back to the details form.
    if (status && status !== 'success') {
      void checkSigned().then(() => router.back());
      return;
    }
    void confirm();
  }

  function close() {
    // Closing mid-signing: verification checks the status again when it regains focus.
    void clearSigningSession();
    router.back();
  }

  async function signAgain() {
    setRestarting(true);
    setRestartError(null);
    try {
      const next = await startSigning({ name: params.name ?? '', phone: params.phone ?? '' });
      if (!next) {
        router.back(); // already signed
        return;
      }
      handled.current = false;
      const userId = useSessionStore.getState().user?._id;
      if (userId)
        void saveSigningSession({ userId, url: next, name: params.name ?? '', phone: params.phone ?? '' });
      setUrl(next);
      setPhase('signing');
    } catch (e) {
      setRestartError(initiateErrorMessage(e));
    } finally {
      setRestarting(false);
    }
  }

  // Android back: leave the WebView as a whole (Digio's page has no useful history for us).
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phase === 'confirming' && state === 'checking') return true; // wait for the check
      close();
      return true;
    });
    return () => sub.remove();
  }, [phase, state]);

  const header = (
    <Header
      title="Secure signing by Digio"
      back={false}
      right={
        phase === 'confirming' && state === 'checking' ? null : (
          <Button title="Close" variant="ghost" onPress={close} />
        )
      }
    />
  );

  if (!url) {
    return (
      <Screen edges={['bottom']} header={header}>
        <ErrorState title="Could not open e-sign" message="Please go back and try again." />
      </Screen>
    );
  }

  if (phase === 'signing') {
    return (
      <Screen edges={['bottom']} header={header} scroll={false} padded={false}>
        <View
          style={[
            styles.tip,
            { backgroundColor: colors.accentTint, paddingHorizontal: spacing.md, gap: spacing.xs },
          ]}
        >
          <Icon name="notifications-outline" size={16} color="primary" />
          <Text variant="small" style={styles.flex}>
            Read the OTP from the message notification at the top of your screen, without leaving this app.
          </Text>
        </View>
        <WebView
          source={{ uri: url }}
          style={[styles.flex, { backgroundColor: colors.background }]}
          startInLoadingState
          renderLoading={() => (
            <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: colors.background }]}>
              <ActivityIndicator color={colors.primary} />
            </View>
          )}
          javaScriptEnabled
          domStorageEnabled
          // Digio may ask for the camera/location on some flows; Aadhaar OTP needs neither.
          mediaPlaybackRequiresUserAction
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={(req) => {
            if (isRedirectUrl(req.url)) {
              onRedirect(req.url);
              return false;
            }
            return true;
          }}
          // Backup for redirects done through history/SPA navigation.
          onNavigationStateChange={(nav: WebViewNavigation): void => {
            if (isRedirectUrl(nav.url)) onRedirect(nav.url);
          }}
          onError={() => setPhase('load-error')}
          onHttpError={(e) => {
            if (e.nativeEvent.url && !isRedirectUrl(e.nativeEvent.url) && e.nativeEvent.statusCode >= 500) {
              setPhase('load-error');
            }
          }}
        />
      </Screen>
    );
  }

  if (phase === 'load-error') {
    return (
      <Screen edges={['bottom']} header={header}>
        <ErrorState
          title="Digio’s page did not load"
          message="Check your connection and try again."
          actionLabel="Try Again"
          onAction={() => void signAgain()}
        />
        {restartError ? <FormNotice message={restartError} /> : null}
      </Screen>
    );
  }

  // Confirming
  const waiting = state === 'idle' || state === 'checking' || state === 'signed';
  return (
    <Screen
      edges={['bottom']}
      header={header}
      contentStyle={{ flexGrow: 1, justifyContent: 'center', gap: spacing.lg }}
    >
      {waiting ? (
        <View style={[styles.center, { gap: spacing.md }]}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Heading variant="section" align="center">
            Confirming your signature
          </Heading>
          <Text color="muted" align="center">
            This usually takes a few seconds.
          </Text>
        </View>
      ) : (
        <>
          <View style={[styles.center, { gap: spacing.md }]}>
            <Icon name="time-outline" size={48} color="primary" />
            <Heading variant="section" align="center">
              We haven’t received confirmation yet
            </Heading>
            <Text color="muted" align="center">
              {state === 'error'
                ? 'We could not reach the server. Check your connection and try again.'
                : 'If you completed the Aadhaar OTP step, confirmation can take a minute. If you didn’t finish, sign again.'}
            </Text>
          </View>
          <View style={{ gap: spacing.sm }}>
            <Button title="Check Again" fullWidth onPress={() => void confirm()} />
            <Button
              title="Sign Again"
              variant="secondary"
              fullWidth
              loading={restarting}
              onPress={() => void signAgain()}
            />
            {restartError ? <FormNotice message={restartError} /> : null}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tip: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
