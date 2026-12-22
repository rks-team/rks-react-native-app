import { useMutation } from '@tanstack/react-query';
import { type Href, router, useFocusEffect, useIsFocused, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { authApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import {
  Badge,
  Button,
  Card,
  DatePickerField,
  Header,
  Heading,
  Icon,
  Label,
  Screen,
  SebiLine,
  Text,
  TextInput,
  toast,
  useIsOffline,
} from '@/components/ui';
import { AUTH_ROUTES } from '@/features/auth/authFlow';
import { FormNotice } from '@/features/auth/AuthScaffold';
import {
  checkSigned,
  esignPrefill,
  initiateErrorMessage,
  openSigning,
  PHONE_RE,
  startSigning,
} from '@/features/esign/esign';
import { verificationStatus } from '@/features/purchase/usePurchaseGate';
import { clearPendingAction, usePendingActionStore } from '@/store/pendingAction';
import { useSessionStore, useUser } from '@/store/sessionStore';
import { useTheme } from '@/theme';

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

/** "DDMMYYYY" digits → "DD/MM/YYYY" while typing. */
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
 * (`PUT /auth/update-kyc`), Step 2 the e-sign agreement (T3.6, Digio hosted page in `/esign`).
 * Completed steps are skipped. Once verified the screen closes by itself (toast) and the purchase
 * underneath resumes on its own;
 * leaving early cancels that purchase.
 */
export default function VerificationScreen() {
  const { spacing } = useTheme();
  const user = useUser();
  const signedIn = useSessionStore((s) => s.status === 'authenticated');
  const { kyc, esign, verified } = verificationStatus(user);

  // On open and whenever the screen is back in front (e.g. after Digio's page): refresh the
  // user, and if a signature is pending ask the server to check it with Digio.
  useFocusEffect(
    useCallback(() => {
      void (async () => {
        const me = await useSessionStore.getState().refreshUser();
        if (me?.eSignStatus === 'pending') await checkSigned();
      })();
    }, []),
  );

  // The purchase that sent the user here was held until this screen opened; from now on the
  // purchase screen may resume it when it is in front again.
  useEffect(() => {
    usePendingActionStore.getState().release();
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

  // Verified → close at once (client request 2026-12-15, no "You're verified" card). Going back
  // puts the purchase screen in front again, and it resumes the pending purchase on its own.
  // Only while in front: under the e-sign page, that page closes first (it may run its own back).
  const focused = useIsFocused();
  const closed = useRef(false);
  useEffect(() => {
    if (!verified || !focused || closed.current) return;
    closed.current = true;
    toast.success('You’re verified.');
    if (router.canGoBack()) router.back();
    else router.replace('/' as Href);
  }, [verified, focused]);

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
      {verified ? null : (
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
      <DatePickerField
        label="Date of birth"
        value={dob}
        onChange={(v) => {
          setDob(v);
          if (errors.dob) setErrors((e) => ({ ...e, dob: undefined }));
        }}
        error={errors.dob}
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
  const offline = useIsOffline();
  const user = useUser();
  const prefill = esignPrefill(user);
  const [name, setName] = useState(prefill.name);
  const [phone, setPhone] = useState(prefill.phone);
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  async function submit() {
    if (starting) return;
    const body = { name: name.trim().replace(/\s+/g, ' '), phone };
    const next = {
      name: body.name.length < 2 ? 'Enter your name as on Aadhaar.' : undefined,
      phone: PHONE_RE.test(phone) ? undefined : 'Enter the 10-digit mobile number linked to your Aadhaar.',
    };
    setErrors(next);
    setFormError(null);
    if (next.name || next.phone) return;
    setStarting(true);
    try {
      const url = await startSigning(body);
      if (url) openSigning(url, body);
    } catch (e) {
      setFormError(initiateErrorMessage(e));
    } finally {
      setStarting(false);
    }
  }

  return (
    <Card style={{ gap: spacing.md }}>
      <Text color="muted">
        A one-time agreement SEBI requires before your first purchase. You sign it with an Aadhaar OTP on
        Digio’s secure page. It takes about two minutes.
      </Text>
      {pending ? (
        <FormNotice
          tone="info"
          message="Your last signing was not completed. Check the details and sign again."
        />
      ) : null}
      <TextInput
        label="Name"
        value={name}
        onChangeText={(t) => {
          setName(t);
          if (errors.name) setErrors((e) => ({ ...e, name: undefined }));
        }}
        error={errors.name}
        autoCapitalize="words"
        autoComplete="name"
        leftIcon="person-outline"
      />
      <TextInput
        label="Mobile linked to Aadhaar"
        value={phone}
        onChangeText={(t) => {
          setPhone(t.replace(/\D/g, '').slice(0, 10));
          if (errors.phone) setErrors((e) => ({ ...e, phone: undefined }));
        }}
        error={errors.phone}
        placeholder="10-digit mobile number"
        keyboardType="number-pad"
        maxLength={10}
        leftIcon="call-outline"
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
      />
      {formError ? <FormNotice message={formError} /> : null}
      <Button
        title="Continue to Sign"
        arrow
        fullWidth
        loading={starting}
        disabled={offline}
        onPress={() => void submit()}
      />
      <Text variant="small" color="muted">
        The Aadhaar OTP is sent to this number by UIDAI. RKS never sees your Aadhaar number.
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  stepDot: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
