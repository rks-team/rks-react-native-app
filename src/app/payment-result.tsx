import { useQuery } from '@tanstack/react-query';
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { plansApi, queryKeys } from '@/api/endpoints';
import { Button, Card, Heading, Icon, Screen, SebiLine, Text } from '@/components/ui';
import { recoverPendingPayment } from '@/features/payments/pendingPayment';
import { formatDate } from '@/lib/format';
import { useUser } from '@/store/sessionStore';
import { useTheme } from '@/theme';
import { visibleEmail } from '@/features/auth/appleEmail';

type Params = {
  status: 'success' | 'failed' | 'pending';
  kind: 'plan' | 'call';
  planName?: string;
  callId?: string;
  paymentId?: string;
  message?: string;
};

/** T3.5.3 Result screens (flows §7.6). Success is only shown after the backend confirms. */
export default function PaymentResultScreen() {
  const p = useLocalSearchParams<Params>();
  const { spacing } = useTheme();
  const [status, setStatus] = useState(p.status);
  const [message, setMessage] = useState(p.message);

  function done() {
    if (p.kind === 'call' && p.callId) router.replace(`/calls/${p.callId}` as Href);
    else if (router.canGoBack()) router.back();
    else router.replace('/' as Href);
  }

  return (
    <Screen edges={['top', 'bottom']} contentStyle={{ gap: spacing.lg, paddingTop: spacing.xxl }}>
      {status === 'success' ? (
        p.kind === 'plan' ? (
          <PlanSuccess planName={p.planName ?? ''} />
        ) : (
          <Card style={{ gap: spacing.md, alignItems: 'center' }}>
            <Icon name="checkmark-circle" size={56} color="success" />
            <Heading variant="section" align="center">
              Call unlocked
            </Heading>
            <Text align="center" color="muted">
              The invoice is emailed to you.
            </Text>
            <Button title="Open Call" arrow fullWidth onPress={done} />
          </Card>
        )
      ) : status === 'pending' ? (
        <Pending
          paymentId={p.paymentId}
          onResult={(s, m) => {
            setStatus(s);
            setMessage(m);
          }}
        />
      ) : (
        <Card style={{ gap: spacing.md, alignItems: 'center' }}>
          <Icon name="close-circle" size={48} color="error" />
          <Heading variant="section" align="center">
            Payment not completed
          </Heading>
          {message ? (
            <Text align="center" color="muted">
              {message}
            </Text>
          ) : null}
          <Text align="center" variant="small" color="muted">
            If money was deducted, Razorpay refunds it automatically, or contact support
            {p.paymentId ? ` with Payment ID ${p.paymentId}` : ''}.
          </Text>
          <Button title="Back" fullWidth onPress={done} />
        </Card>
      )}
      <SebiLine />
    </Screen>
  );
}

function PlanSuccess({ planName }: { planName: string }) {
  const { spacing } = useTheme();
  const user = useUser();
  const memberships = useQuery({ queryKey: queryKeys.memberships, queryFn: plansApi.memberships });
  const m = memberships.data?.find((x) => x.planName === planName && x.status === 'active');
  return (
    <Card style={{ gap: spacing.md, alignItems: 'center' }}>
      <Icon name="checkmark-circle" size={56} color="success" />
      <Heading variant="section" align="center">
        Payment confirmed
      </Heading>
      <Text align="center">
        {m
          ? `Your ${planName} membership is active until ${formatDate(m.expiryDate)}.`
          : `Your ${planName} membership is active.`}
      </Text>
      <Text align="center" variant="small" color="muted">
        The invoice is emailed to {visibleEmail(user) ?? 'you'}.
      </Text>
      <View style={{ alignSelf: 'stretch', gap: spacing.sm }}>
        <Button
          title="Open Plan Chat"
          arrow
          fullWidth
          onPress={() => router.replace(`/plan-chat/${encodeURIComponent(planName)}` as Href)}
        />
        <Button
          title="Done"
          variant="secondary"
          fullWidth
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/' as Href))}
        />
      </View>
    </Card>
  );
}

function Pending({
  paymentId,
  onResult,
}: {
  paymentId?: string;
  onResult: (status: Params['status'], message?: string) => void;
}) {
  const { spacing } = useTheme();
  const user = useUser();
  const [checking, setChecking] = useState(false);
  return (
    <Card style={{ gap: spacing.md, alignItems: 'center' }}>
      <Icon name="time-outline" size={48} color="primary" />
      <Heading variant="section" align="center">
        Confirming your payment
      </Heading>
      <Text align="center" color="muted">
        We couldn’t reach our server to confirm it yet. Your payment is saved on this phone and we’ll keep
        checking, including the next time you open the app.
      </Text>
      {paymentId ? (
        <Text align="center" variant="small" color="muted" selectable>
          Payment ID {paymentId}
        </Text>
      ) : null}
      <View style={{ alignSelf: 'stretch', gap: spacing.sm }}>
        <Button
          title="Check Again"
          fullWidth
          loading={checking}
          onPress={async () => {
            if (!user) return;
            setChecking(true);
            const r = await recoverPendingPayment(user._id);
            setChecking(false);
            if (!r) onResult('failed', 'This payment is no longer pending.');
            else if (r.outcome.status !== 'pending') {
              onResult(r.outcome.status, r.outcome.status === 'failed' ? r.outcome.message : undefined);
            }
          }}
        />
        <Button
          title="Close"
          variant="secondary"
          fullWidth
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/' as Href))}
        />
      </View>
    </Card>
  );
}
