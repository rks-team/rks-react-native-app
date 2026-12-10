import { useMutation } from '@tanstack/react-query';
import { type Href, router, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { authApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import {
  Badge,
  Button,
  Card,
  Header,
  Heading,
  Icon,
  Label,
  Screen,
  SebiLine,
  Text,
  TextInput,
  useIsOffline,
} from '@/components/ui';
import { AUTH_ROUTES } from '@/features/auth/authFlow';
import { FormNotice } from '@/features/auth/AuthScaffold';
import { verificationStatus } from '@/features/purchase/usePurchaseGate';
import { clearPendingAction } from '@/store/pendingAction';
import { useSessionStore, useUser } from '@/store/sessionStore';
import { useTheme } from '@/theme';

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

/** "DDMMYYYY" digits → "DD/MM/YYYY" while typing. */
function maskDob(input: string): string {
  const d = input.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/** "DD/MM/YYYY" → "YYYY-MM-DD", or an error message. */
export function parseDob(value: string, today: Date = new Date()): { iso?: string; error?: string } {
  const m = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return { error: 'Enter your date of birth as DD/MM/YYYY.' };
  const [, dd, mm, yyyy] = m;
  const day = Number(dd);
  const month = Number(mm);
  const year = Number(yyyy);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return { error: 'That date does not exist.' };
  }
  if (year < 1900 || date.getTime() > today.getTime()) return { error: 'Enter a valid date of birth.' };
  return { iso: `${yyyy}-${mm}-${dd}` };
}

/**
 * T3.3.4 One-time investor verification (flows §7.2): Step 1 PAN + date of birth
 * (`PUT /auth/update-kyc`), Step 2 the e-sign agreement (T3.6, ⛔ B03).
 * Completed steps are skipped. Finishing returns to the purchase, which resumes on its own;
 * leaving early cancels that purchase.
 */
export default function VerificationScreen() {
  const { spacing } = useTheme();
  const user = useUser();
  const signedIn = useSessionStore((s) => s.status === 'authenticated');
  const { kyc, esign, verified } = verificationStatus(user);

  // Refresh once on open (e-sign may have completed elsewhere).
  useEffect(() => {
    void useSessionStore.getState().refreshUser();
  }, []);

  // Leaving before finishing cancels the purchase that sent the user here. This runs on
  // `beforeRemove`, i.e. before the screen underneath is focused again, so it can't restart
  // the purchase and send the user straight back here.
  // Stack screens emit `beforeRemove`; the generic navigation type doesn't list it.
  const navigation = useNavigation() as unknown as {
    addListener: (type: 'beforeRemove', listener: () => void) => () => void;
  };
  useEffect(
    () =>
      navigation.addListener('beforeRemove', () => {
        if (!verificationStatus(useSessionStore.getState().user).verified) clearPendingAction();
      }),
    [navigation],
  );

  if (!signedIn) {
    return (
      <Screen edges={['bottom']} header={<Header title="Verification" back />}>
        <FormNotice tone="info" message="Sign in to verify your investor details." />
        <Button title="Sign In" arrow fullWidth onPress={() => router.replace(AUTH_ROUTES.signIn)} />
      </Screen>
    );
  }

  return (
    <Screen
      edges={['bottom']}
      header={<Header title="Verification" back />}
      contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxxl }}
    >
      {verified ? (
        <Done />
      ) : (
        <>
          <View style={{ gap: spacing.xs }}>
            <Label>{kyc ? 'Step 2 of 2' : 'Step 1 of 2'}</Label>
            <Heading variant="title" phrase="once">
              Verify your details
            </Heading>
            <Text color="muted">
              SEBI rules require us to verify investors before their first purchase. Two steps, about three
              minutes. You won’t need to do this again.
            </Text>
          </View>
          <StepRow index={1} title="PAN and date of birth" done={kyc} active={!kyc} />
          <StepRow index={2} title="Sign the investor agreement" done={esign} active={kyc && !esign} />
          {!kyc ? <KycForm /> : <ESignStep pending={user?.eSignStatus === 'pending'} />}
        </>
      )}
      <SebiLine />
    </Screen>
  );
}

function StepRow({
  index,
  title,
  done,
  active,
}: {
  index: number;
  title: string;
  done: boolean;
  active: boolean;
}) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={[styles.row, { gap: spacing.sm }]}>
      <View
        style={[
          styles.stepDot,
          {
            borderRadius: radius.pill,
            backgroundColor: done ? colors.success : active ? colors.buttonPrimaryBg : colors.surface,
            borderColor: done || active ? 'transparent' : colors.border,
          },
        ]}
      >
        {done ? (
          <Icon name="checkmark" size={16} rawColor={colors.onAccent} />
        ) : (
          <Text variant="small" style={{ color: active ? colors.buttonPrimaryText : colors.muted }}>
            {index}
          </Text>
        )}
      </View>
      <Text
        variant={active ? 'bodyMedium' : 'body'}
        color={done || active ? 'ink' : 'muted'}
        style={styles.flex}
      >
        {title}
      </Text>
      {done ? <Badge label="Done" tone="success" /> : null}
    </View>
  );
}

function KycForm() {
  const { spacing } = useTheme();
  const offline = useIsOffline();
  const user = useUser();
  const [pan, setPan] = useState(user?.panNumber ?? '');
  const [dob, setDob] = useState('');
  const [errors, setErrors] = useState<{ pan?: string; dob?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (body: { panNumber: string; dob: string }) => authApi.updateKyc(body),
    onSuccess: (res) => useSessionStore.getState().setUser(res.user),
    onError: (e) => {
      const err = toApiError(e);
      if (/pan/i.test(err.message)) setErrors({ pan: 'Enter a valid PAN, for example ABCDE1234F.' });
      else setFormError(err.message);
    },
  });

  function submit() {
    if (save.isPending) return;
    const panValue = pan.trim().toUpperCase();
    const parsed = parseDob(dob);
    const next = {
      pan: !panValue
        ? 'Enter your PAN.'
        : PAN_RE.test(panValue)
          ? undefined
          : 'Enter a valid PAN, for example ABCDE1234F.',
      dob: parsed.error,
    };
    setErrors(next);
    setFormError(null);
    if (next.pan || next.dob || !parsed.iso) return;
    save.mutate({ panNumber: panValue, dob: parsed.iso });
  }

  return (
    <Card style={{ gap: spacing.md }}>
      <TextInput
        label="PAN"
        value={pan}
        onChangeText={(t) => {
          setPan(
            t
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, '')
              .slice(0, 10),
          );
          if (errors.pan) setErrors((e) => ({ ...e, pan: undefined }));
        }}
        error={errors.pan}
        placeholder="ABCDE1234F"
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={10}
        leftIcon="card-outline"
      />
      <TextInput
        label="Date of birth"
        value={dob}
        onChangeText={(t) => {
          setDob(maskDob(t));
          if (errors.dob) setErrors((e) => ({ ...e, dob: undefined }));
        }}
        error={errors.dob}
        placeholder="DD/MM/YYYY"
        keyboardType="number-pad"
        maxLength={10}
        leftIcon="calendar-outline"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      {formError ? <FormNotice message={formError} /> : null}
      <Button
        title="Save and Continue"
        arrow
        fullWidth
        loading={save.isPending}
        disabled={offline}
        onPress={submit}
      />
      <Text variant="small" color="muted">
        Your PAN and date of birth are used for your invoices and the investor agreement.
      </Text>
    </Card>
  );
}

function ESignStep({ pending }: { pending: boolean }) {
  const { spacing } = useTheme();
  const [checking, setChecking] = useState(false);
  return (
    <Card style={{ gap: spacing.md }}>
      <Text>
        Sign the RKS investor agreement electronically with Aadhaar e-sign (Digio). Your name and details are
        filled in for you.
      </Text>
      {pending ? (
        <FormNotice tone="info" message="We are waiting for your signature to be confirmed." />
      ) : null}
      {/* T3.6.2 opens the Digio WebView here (blocked on B03: sandbox access). */}
      <Button title="Sign Agreement" arrow fullWidth disabled />
      <Text variant="small" color="muted" align="center">
        In-app e-sign is not available yet.
      </Text>
      <Button
        title="Check Status"
        variant="secondary"
        fullWidth
        loading={checking}
        onPress={async () => {
          setChecking(true);
          await useSessionStore.getState().refreshUser();
          setChecking(false);
        }}
      />
    </Card>
  );
}

function Done() {
  const { spacing } = useTheme();
  return (
    <Card style={{ gap: spacing.md, alignItems: 'center' }}>
      <Icon name="checkmark-circle" size={48} color="success" />
      <Heading variant="section" align="center">
        You’re verified
      </Heading>
      <Text color="muted" align="center">
        You won’t need to do this again.
      </Text>
      <Button
        title="Continue"
        arrow
        fullWidth
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/' as Href))}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  stepDot: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
