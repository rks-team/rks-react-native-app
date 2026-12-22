import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { paymentApi, plansApi, queryKeys } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { Duration } from '@/api/types';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Header,
  Heading,
  InfoRow,
  Label,
  Pill,
  Screen,
  SegmentedControl,
  SebiLine,
  Skeleton,
  SkeletonCard,
  Text,
  TextInput,
  toast,
} from '@/components/ui';
import { usePay } from '@/features/payments/usePay';
import { openWebCheckout, usesWebCheckout } from '@/features/payments/webCheckout';
import { DURATION_LABEL, isDuration, offeredDurations } from '@/features/plans/planUtils';
import {
  type Billing,
  type BillingErrors,
  billingFromProfile,
  validateBilling,
} from '@/features/purchase/billing';
import { StatePicker } from '@/features/purchase/StatePicker';
import { usePurchaseGate, verificationStatus } from '@/features/purchase/usePurchaseGate';
import { useWinnerCoupon } from '@/features/purchase/useWinnerCoupon';
import { formatRupees } from '@/lib/format';
import { useSessionStore, useUser } from '@/store/sessionStore';
import { useTheme } from '@/theme';

const quoteKey = (plan: string, duration: Duration | undefined, coupon: string) =>
  queryKeys.quote(`plan:${plan}:${duration ?? ''}:${coupon}`);

/**
 * T3.4.2–T3.4.4 Subscribe (flows §7.3): duration, billing, coupon and a price summary that
 * always comes from POST /payment/quote. Reached through the purchase gate (signed in + verified).
 */
export default function SubscribeScreen() {
  const { planName = '', duration: durationParam } = useLocalSearchParams<{
    planName: string;
    duration?: string;
  }>();
  const user = useUser();
  const signedIn = useSessionStore((s) => s.status === 'authenticated');
  const verified = verificationStatus(user).verified;
  const gate = usePurchaseGate();

  const plans = useQuery({ queryKey: queryKeys.plans, queryFn: plansApi.all });
  const plan = plans.data?.find((p) => p.name === planName);
  const offered = plan ? offeredDurations(plan.pricing) : [];
  const [chosen, setChosen] = useState<Duration | undefined>(
    isDuration(durationParam) ? durationParam : undefined,
  );
  const duration = chosen && offered.includes(chosen) ? chosen : offered[0];

  const header = <Header title="Subscribe" back />;

  // T8.7.9: phone-only Apple accounts have no email; the invoice needs one.
  const needsEmail = signedIn && verified && !user?.email;
  if (!signedIn || !verified || needsEmail) {
    return (
      <Screen edges={['bottom']} header={header}>
        <Card padded={false}>
          <EmptyState
            icon={needsEmail ? 'mail-outline' : 'shield-checkmark-outline'}
            title={needsEmail ? 'Add your email' : signedIn ? 'Verification needed' : 'Sign in to subscribe'}
            message={
              needsEmail
                ? 'Your invoice is emailed to you, so add an email before paying.'
                : signedIn
                  ? 'SEBI rules require a one-time investor verification before your first purchase.'
                  : undefined
            }
            actionLabel={needsEmail ? 'Add Email' : signedIn ? 'Verify Now' : 'Sign In'}
            onAction={() => void gate({ kind: 'plan', planName, duration })}
          />
        </Card>
      </Screen>
    );
  }
  if (plans.isPending) {
    return (
      <Screen edges={['bottom']} header={header}>
        <SkeletonCard />
      </Screen>
    );
  }
  if (plans.isError) {
    return (
      <Screen edges={['bottom']} header={header}>
        <Card padded={false}>
          <ErrorState onAction={() => void plans.refetch()} />
        </Card>
      </Screen>
    );
  }
  if (!plan || !duration) {
    return (
      <Screen edges={['bottom']} header={header}>
        <Card padded={false}>
          <EmptyState
            icon="layers-outline"
            title="Plan not available"
            message="This plan is no longer offered."
            actionLabel="See Plans"
            onAction={() => router.replace('/plans' as Href)}
          />
        </Card>
      </Screen>
    );
  }

  if (usesWebCheckout) {
    return (
      <WebSubscribe
        planName={plan.name}
        description={plan.description}
        offered={offered}
        duration={duration}
        onDuration={setChosen}
        header={header}
      />
    );
  }

  return (
    <SubscribeForm
      planName={plan.name}
      description={plan.description}
      offered={offered}
      duration={duration}
      onDuration={setChosen}
      header={header}
    />
  );
}

/**
 * T8.7.4 iOS: no in-app payment. The user picks the duration here; billing, coupon and payment
 * happen on the website (/ios-checkout → /subscribe) in Safari.
 */
function WebSubscribe({
  planName,
  description,
  offered,
  duration,
  onDuration,
  header,
}: {
  planName: string;
  description: string;
  offered: Duration[];
  duration: Duration;
  onDuration: (d: Duration) => void;
  header: ReactNode;
}) {
  const { spacing } = useTheme();
  const [opening, setOpening] = useState(false);

  async function continueOnWebsite() {
    setOpening(true);
    try {
      await openWebCheckout({ kind: 'plan', planName, duration });
    } finally {
      setOpening(false);
    }
  }

  return (
    <Screen
      edges={['bottom']}
      header={header}
      contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxxl }}
      footer={
        <View style={{ paddingHorizontal: spacing.screen, paddingTop: spacing.sm, gap: spacing.xs }}>
          <Button
            title="Continue on Website"
            arrow
            fullWidth
            loading={opening}
            onPress={() => void continueOnWebsite()}
          />
        </View>
      }
    >
      <View style={{ gap: spacing.xs }}>
        <Label>Membership</Label>
        <Heading variant="title">{planName}</Heading>
        {description ? <Text color="muted">{description}</Text> : null}
      </View>

      <View style={{ gap: spacing.sm }}>
        <Label>Duration</Label>
        {offered.length > 1 ? (
          <View style={[styles.wrap, { gap: spacing.xs }]}>
            {offered.map((d) => (
              <Pill
                key={d}
                label={DURATION_LABEL[d]}
                selected={d === duration}
                onPress={() => onDuration(d)}
              />
            ))}
          </View>
        ) : (
          <Text>{DURATION_LABEL[duration]}</Text>
        )}
      </View>

      <Card style={{ gap: spacing.xs }}>
        <Label>How it works</Label>
        <Text color="muted">
          Billing details and coupons are completed on our website in Safari, with the account you use here.
          When you are done, tap Return to the RKS app and your membership shows here.
        </Text>
      </Card>

      <SebiLine />
    </Screen>
  );
}

function SubscribeForm({
  planName,
  description,
  offered,
  duration,
  onDuration,
  header,
}: {
  planName: string;
  description: string;
  offered: Duration[];
  duration: Duration;
  onDuration: (d: Duration) => void;
  header: ReactNode;
}) {
  const { spacing } = useTheme();
  const queryClient = useQueryClient();
  const user = useUser();
  const winner = useWinnerCoupon('membership');

  const [billing, setBilling] = useState<Billing>(() => billingFromProfile(user));
  const [errors, setErrors] = useState<BillingErrors>({});
  const set = <K extends keyof Billing>(key: K, value: Billing[K]) => {
    setBilling((b) => ({ ...b, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  // Coupon: Apply checks it with /payment/quote first; only a valid code becomes `applied`.
  const [couponInput, setCouponInput] = useState('');
  const [applied, setApplied] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  async function applyCoupon(code: string) {
    const c = code.trim().toUpperCase();
    if (!c) return;
    setApplying(true);
    setCouponError(null);
    try {
      await queryClient.fetchQuery({
        queryKey: quoteKey(planName, duration, c),
        queryFn: () => paymentApi.quote({ planName, duration, couponCode: c }),
        staleTime: 30_000,
      });
      setApplied(c);
      setCouponInput(c);
    } catch (e) {
      setCouponError(toApiError(e).message);
    } finally {
      setApplying(false);
    }
  }

  const quote = useQuery({
    queryKey: quoteKey(planName, duration, applied),
    queryFn: () => paymentApi.quote({ planName, duration, ...(applied ? { couponCode: applied } : {}) }),
    staleTime: 30_000,
    retry: false,
  });
  const quoteErr = quote.error ? toApiError(quote.error) : null;
  // The applied coupon may not cover a newly chosen duration.
  const couponNoLongerValid = !!applied && !!quoteErr?.code?.startsWith('COUPON_');

  const { pay: startPayment, paying } = usePay();
  async function pay() {
    const e = validateBilling(billing);
    setErrors(e);
    if (Object.keys(e).length) {
      toast.error('Please check the highlighted details.');
      return;
    }
    await startPayment({
      purchase: { kind: 'plan', planName, duration },
      title: planName,
      couponCode: applied || undefined,
      billing,
    });
  }

  const q = quote.data;
  return (
    <Screen
      edges={['bottom']}
      header={header}
      contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxxl }}
      footer={
        <View style={{ paddingHorizontal: spacing.screen, paddingTop: spacing.sm, gap: spacing.xs }}>
          <Button
            title={q && !couponNoLongerValid ? `Pay ${formatRupees(q.total, 'auto')}` : 'Pay'}
            arrow
            fullWidth
            disabled={!q || couponNoLongerValid}
            loading={paying}
            onPress={() => void pay()}
          />
        </View>
      }
    >
      <View style={{ gap: spacing.xs }}>
        <Label>Membership</Label>
        <Heading variant="title">{planName}</Heading>
        {description ? <Text color="muted">{description}</Text> : null}
      </View>

      <View style={{ gap: spacing.sm }}>
        <Label>Duration</Label>
        {offered.length > 1 ? (
          <View style={[styles.wrap, { gap: spacing.xs }]}>
            {offered.map((d) => (
              <Pill
                key={d}
                label={DURATION_LABEL[d]}
                selected={d === duration}
                onPress={() => onDuration(d)}
              />
            ))}
          </View>
        ) : (
          <Text>{DURATION_LABEL[duration]}</Text>
        )}
      </View>

      <Card style={{ gap: spacing.md }}>
        <Label>Billing details</Label>
        <SegmentedControl
          fullWidth
          value={billing.isBusiness ? 'business' : 'individual'}
          onChange={(v) => set('isBusiness', v === 'business')}
          options={[
            { value: 'individual', label: 'Individual' },
            { value: 'business', label: 'Business' },
          ]}
        />
        {billing.isBusiness ? (
          <>
            <TextInput
              label="Company name"
              value={billing.companyName}
              onChangeText={(t) => set('companyName', t)}
              error={errors.companyName}
              autoCapitalize="words"
            />
            <TextInput
              label="GSTIN"
              value={billing.gstNumber}
              onChangeText={(t) =>
                set(
                  'gstNumber',
                  t
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, '')
                    .slice(0, 15),
                )
              }
              error={errors.gstNumber}
              placeholder="22ABCDE1234F1Z5"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={15}
            />
          </>
        ) : (
          <View style={[styles.row, { gap: spacing.sm }]}>
            <View style={styles.flex}>
              <TextInput
                label="First name"
                value={billing.firstName}
                onChangeText={(t) => set('firstName', t)}
                error={errors.firstName}
                autoCapitalize="words"
                autoComplete="given-name"
              />
            </View>
            <View style={styles.flex}>
              <TextInput
                label="Last name"
                value={billing.lastName}
                onChangeText={(t) => set('lastName', t)}
                error={errors.lastName}
                autoCapitalize="words"
                autoComplete="family-name"
              />
            </View>
          </View>
        )}
        <TextInput
          label="Email"
          value={billing.email}
          onChangeText={(t) => set('email', t.trim())}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          hint="The invoice is sent here."
        />
        <TextInput
          label="Mobile"
          prefix="+91"
          value={billing.mobile}
          onChangeText={(t) => set('mobile', t.replace(/\D/g, '').slice(0, 10))}
          error={errors.mobile}
          keyboardType="phone-pad"
          maxLength={10}
        />
        <TextInput
          label="Address"
          value={billing.address}
          onChangeText={(t) => set('address', t)}
          error={errors.address}
          multiline
          autoComplete="street-address"
        />
        <StatePicker value={billing.state} onChange={(s) => set('state', s)} error={errors.state} />
        <TextInput
          label="PIN code"
          value={billing.pinCode}
          onChangeText={(t) => set('pinCode', t.replace(/\D/g, '').slice(0, 6))}
          error={errors.pinCode}
          keyboardType="number-pad"
          maxLength={6}
          autoComplete="postal-code"
        />
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Label>Coupon</Label>
        {winner && applied !== winner.couponCode ? (
          <View style={styles.wrap}>
            <Pill
              icon="gift-outline"
              label={`Use your quiz reward: ${winner.discountPercentage}% off`}
              onPress={() => void applyCoupon(winner.couponCode)}
            />
          </View>
        ) : null}
        {applied ? (
          <View style={[styles.row, { gap: spacing.sm }]}>
            <Text style={styles.flex}>
              <Text variant="bodyMedium">{applied}</Text>{' '}
              <Text color={couponNoLongerValid ? 'error' : 'successText'}>
                {couponNoLongerValid ? 'does not apply to this duration' : 'applied'}
              </Text>
            </Text>
            <Button
              title="Remove"
              variant="ghost"
              size="sm"
              onPress={() => {
                setApplied('');
                setCouponInput('');
              }}
            />
          </View>
        ) : (
          <View style={[styles.row, { gap: spacing.sm, alignItems: 'flex-start' }]}>
            <View style={styles.flex}>
              <TextInput
                value={couponInput}
                onChangeText={(t) => {
                  setCouponInput(t.toUpperCase());
                  setCouponError(null);
                }}
                placeholder="Coupon code"
                autoCapitalize="characters"
                autoCorrect={false}
                error={couponError ?? undefined}
                accessibilityLabel="Coupon code"
                returnKeyType="done"
                onSubmitEditing={() => void applyCoupon(couponInput)}
              />
            </View>
            <Button
              title="Apply"
              variant="secondary"
              loading={applying}
              disabled={!couponInput.trim()}
              onPress={() => void applyCoupon(couponInput)}
            />
          </View>
        )}
      </Card>

      <Card style={{ gap: spacing.xs }}>
        <Label>Summary</Label>
        {quote.isPending ? (
          <>
            <Skeleton height={18} />
            <Skeleton height={18} width="70%" />
            <Skeleton height={24} width="50%" />
          </>
        ) : quoteErr ? (
          <View style={{ gap: spacing.sm }}>
            <Text color="error">{quoteErr.message}</Text>
            {!couponNoLongerValid ? (
              <Button title="Try Again" variant="secondary" onPress={() => void quote.refetch()} />
            ) : null}
          </View>
        ) : q ? (
          <>
            <InfoRow label={`${DURATION_LABEL[duration]} price`} value={formatRupees(q.base, 'auto')} />
            {q.discount > 0 ? (
              <InfoRow
                label={q.coupon ? `Discount (${q.coupon.code})` : 'Discount'}
                value={`− ${formatRupees(q.discount, 'auto')}`}
                valueColor="successText"
              />
            ) : null}
            <InfoRow label="GST (18%)" value={formatRupees(q.gst, 'auto')} />
            <Divider spacing={spacing.xs} />
            <InfoRow label="Total" value={formatRupees(q.total, 'auto')} />
          </>
        ) : null}
      </Card>

      <Text variant="small" color="muted">
        If you already have this plan, the new period starts when the current one ends. The invoice is emailed
        after payment.
      </Text>
      <SebiLine />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
