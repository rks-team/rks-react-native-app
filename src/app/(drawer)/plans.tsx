import { useQuery } from '@tanstack/react-query';
import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { plansApi, queryKeys } from '@/api/endpoints';
import type { Membership, Plan } from '@/api/types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Heading,
  Label,
  Screen,
  SebiLine,
  SkeletonCard,
  Text,
} from '@/components/ui';
import { DURATION_LABEL, fromMonthly, offeredDurations } from '@/features/plans/planUtils';
import { useSubscribe } from '@/features/plans/useSubscribe';
import { formatDate, formatRupees } from '@/lib/format';
import { useSessionStore } from '@/store/sessionStore';
import { useTheme } from '@/theme';

/** T3.4.1 Plans (flows §9.1). Prices shown here are list prices; checkout always re-quotes. */
export default function PlansScreen() {
  const { spacing } = useTheme();
  const signedIn = useSessionStore((s) => s.status === 'authenticated');
  const plans = useQuery({ queryKey: queryKeys.plans, queryFn: plansApi.all });
  const memberships = useQuery({
    queryKey: queryKeys.memberships,
    queryFn: plansApi.memberships,
    enabled: signedIn,
  });
  const subscribe = useSubscribe();
  const [starting, setStarting] = useState<string | null>(null);

  const activeByPlan = new Map(
    (memberships.data ?? []).filter((m) => m.status === 'active').map((m) => [m.planName, m] as const),
  );

  async function onSubscribe(plan: Plan) {
    setStarting(plan.name);
    try {
      await subscribe(plan.name);
    } finally {
      setStarting(null);
    }
  }

  return (
    <Screen
      edges={['bottom']}
      refreshing={plans.isRefetching || memberships.isRefetching}
      onRefresh={() => {
        void plans.refetch();
        if (signedIn) void memberships.refetch();
      }}
      contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxxl }}
    >
      <View style={{ gap: spacing.xs }}>
        <Label>Membership plans</Label>
        <Heading variant="title" phrase="plan">
          Choose your
        </Heading>
        <Text color="muted">
          Members get every research update for their plan in the plan chat. Prices are before 18% GST.
        </Text>
      </View>

      {plans.isPending ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : plans.isError ? (
        <Card padded={false}>
          <ErrorState onAction={() => void plans.refetch()} />
        </Card>
      ) : plans.data.length === 0 ? (
        <Card padded={false}>
          <EmptyState icon="layers-outline" title="No plans right now" message="Please check back soon." />
        </Card>
      ) : (
        plans.data.map((plan) => (
          <PlanCard
            key={plan._id}
            plan={plan}
            active={activeByPlan.get(plan.name)}
            starting={starting === plan.name}
            onSubscribe={() => void onSubscribe(plan)}
          />
        ))
      )}
      <SebiLine />
    </Screen>
  );
}

function PlanCard({
  plan,
  active,
  starting,
  onSubscribe,
}: {
  plan: Plan;
  active?: Membership;
  starting: boolean;
  onSubscribe: () => void;
}) {
  const { spacing } = useTheme();
  const durations = offeredDurations(plan.pricing);
  const from = fromMonthly(plan);
  return (
    <Card style={{ gap: spacing.md }}>
      <View style={{ gap: spacing.xs }}>
        <View style={[styles.row, { gap: spacing.sm }]}>
          <Heading variant="section" style={styles.flex}>
            {plan.name}
          </Heading>
          {active ? <Badge label="Active" tone="success" /> : null}
        </View>
        {plan.description ? <Text color="muted">{plan.description}</Text> : null}
      </View>

      {from !== null ? (
        <Text variant="section">
          From {formatRupees(from)}
          <Text color="muted">/month</Text>
        </Text>
      ) : null}
      {durations.length ? (
        <View style={[styles.wrap, { gap: spacing.xs }]}>
          {durations.map((d) => (
            <Badge key={d} label={`${DURATION_LABEL[d]} ${formatRupees(plan.pricing[d])}`} />
          ))}
        </View>
      ) : null}

      {active ? (
        <>
          <Text variant="small" color="muted">
            Active until {formatDate(active.expiryDate)}
          </Text>
          <View style={[styles.row, { gap: spacing.sm }]}>
            <View style={styles.flex}>
              <Button
                title="Open Chat"
                fullWidth
                onPress={() => router.push(`/plan-chat/${encodeURIComponent(plan.name)}` as Href)}
              />
            </View>
            <View style={styles.flex}>
              <Button title="Renew" variant="secondary" fullWidth loading={starting} onPress={onSubscribe} />
            </View>
          </View>
        </>
      ) : (
        <Button
          title="Subscribe"
          arrow
          fullWidth
          loading={starting}
          disabled={!durations.length}
          onPress={onSubscribe}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
