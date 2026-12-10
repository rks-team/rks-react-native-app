import { useQuery } from '@tanstack/react-query';
import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { plansApi, queryKeys } from '@/api/endpoints';
import type { Membership } from '@/api/types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Header,
  Heading,
  InfoRow,
  Label,
  Screen,
  SkeletonCard,
} from '@/components/ui';
import { DURATION_LABEL } from '@/features/plans/planUtils';
import { useSubscribe } from '@/features/plans/useSubscribe';
import { formatDate, formatPaise } from '@/lib/format';
import { useSessionStore } from '@/store/sessionStore';
import { useTheme } from '@/theme';

/** T3.4.5 My Memberships (flows §9.2). */
export default function MyMembershipsScreen() {
  const { spacing } = useTheme();
  const signedIn = useSessionStore((s) => s.status === 'authenticated');
  const list = useQuery({
    queryKey: queryKeys.memberships,
    queryFn: plansApi.memberships,
    enabled: signedIn,
  });
  const subscribe = useSubscribe();
  const [starting, setStarting] = useState<string | null>(null);

  async function renew(m: Membership) {
    setStarting(m.planName);
    try {
      await subscribe(m.planName, m.duration);
    } finally {
      setStarting(null);
    }
  }

  const items = list.data ?? [];
  const active = items.filter((m) => m.status === 'active');
  const past = items.filter((m) => m.status !== 'active');

  return (
    <Screen
      edges={['bottom']}
      header={<Header title="My Memberships" back />}
      refreshing={list.isRefetching}
      onRefresh={() => void list.refetch()}
      contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxxl }}
    >
      {!signedIn ? (
        <Card padded={false}>
          <EmptyState
            icon="person-outline"
            title="Sign in to see your memberships"
            actionLabel="Sign In"
            onAction={() => router.push('/sign-in' as Href)}
          />
        </Card>
      ) : list.isPending ? (
        <SkeletonCard />
      ) : list.isError ? (
        <Card padded={false}>
          <ErrorState onAction={() => void list.refetch()} />
        </Card>
      ) : items.length === 0 ? (
        <Card padded={false}>
          <EmptyState
            icon="layers-outline"
            title="No memberships yet."
            actionLabel="Explore Plans"
            onAction={() => router.push('/plans' as Href)}
          />
        </Card>
      ) : (
        <>
          {active.length ? <Label>Active</Label> : null}
          {active.map((m) => (
            <MembershipCard
              key={m._id}
              m={m}
              starting={starting === m.planName}
              onRenew={() => void renew(m)}
            />
          ))}
          {past.length ? <Label>Expired</Label> : null}
          {past.map((m) => (
            <MembershipCard
              key={m._id}
              m={m}
              starting={starting === m.planName}
              onRenew={() => void renew(m)}
            />
          ))}
        </>
      )}
    </Screen>
  );
}

function MembershipCard({ m, starting, onRenew }: { m: Membership; starting: boolean; onRenew: () => void }) {
  const { spacing } = useTheme();
  const isActive = m.status === 'active';
  return (
    <Card style={{ gap: spacing.sm, opacity: isActive ? 1 : 0.75 }}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <Heading variant="section" style={styles.flex}>
          {m.planName}
        </Heading>
        <Badge
          label={isActive ? 'Active' : m.status === 'cancelled' ? 'Cancelled' : 'Expired'}
          tone={isActive ? 'success' : 'neutral'}
        />
      </View>
      <View>
        <InfoRow label="Duration" value={DURATION_LABEL[m.duration] ?? m.duration} />
        <InfoRow label="Started" value={formatDate(m.startDate)} />
        <InfoRow label={isActive ? 'Valid until' : 'Ended'} value={formatDate(m.expiryDate)} />
        {m.amountPaid ? <InfoRow label="Amount paid" value={formatPaise(m.amountPaid)} /> : null}
      </View>
      {isActive ? (
        <View style={[styles.row, { gap: spacing.sm }]}>
          <View style={styles.flex}>
            <Button
              title="Open Chat"
              fullWidth
              onPress={() => router.push(`/plan-chat/${encodeURIComponent(m.planName)}` as Href)}
            />
          </View>
          <View style={styles.flex}>
            <Button title="Renew" variant="secondary" fullWidth loading={starting} onPress={onRenew} />
          </View>
        </View>
      ) : (
        <Button title="Renew" arrow fullWidth loading={starting} onPress={onRenew} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
