import { useQuery } from '@tanstack/react-query';
import { type Href, router } from 'expo-router';
import { formatInTimeZone } from 'date-fns-tz';
import { Pressable, StyleSheet, View } from 'react-native';

import { homeApi, queryKeys } from '@/api/endpoints';
import type { DashboardData } from '@/api/types';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Heading,
  Icon,
  type IconName,
  Label,
  Screen,
  SebiLine,
  SectionHeader,
  Skeleton,
  SkeletonCard,
  Text,
} from '@/components/ui';
import { formatDate, formatDayLabel, formatTime, IST } from '@/lib/format';
import { useLiveUpdates } from '@/features/realtime/useLiveUpdates';
import { useLiveQuizEnabled, useWeeklyQuizVisible } from '@/store/featureVisibility';
import { useUser } from '@/store/sessionStore';
import { useTheme } from '@/theme';

import { UpdateBanner } from './UpdateBanner';

/** "morning" / "afternoon" / "evening" by the IST clock. */
export function greetingPart(now: Date = new Date()): string {
  const hour = Number(formatInTimeZone(now, IST, 'H'));
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

/** T3.2.4 User Dashboard (flows §5.2). */
export function Dashboard() {
  const { spacing } = useTheme();
  const user = useUser();
  const dashboard = useQuery({ queryKey: queryKeys.dashboard, queryFn: homeApi.dashboard });
  // Realtime: a call posted / edited / deleted changes "Today" and "Recent Calls".
  useLiveUpdates({
    room: { join: 'join_daily_calls', leave: 'leave_daily_calls' },
    event: 'daily_call_changed',
    onChange: () => void dashboard.refetch(),
  });
  const firstName = (dashboard.data?.user.name ?? user?.name ?? '').trim().split(/\s+/)[0];

  return (
    <Screen
      edges={['bottom']}
      refreshing={dashboard.isRefetching}
      onRefresh={() => void dashboard.refetch()}
      contentStyle={{ gap: spacing.xl, paddingBottom: spacing.xxxl }}
    >
      <UpdateBanner />
      <View style={{ gap: spacing.xxs }}>
        <Label>Dashboard</Label>
        <Heading variant="title" phrase={firstName || undefined}>
          {`Good ${greetingPart()},`}
        </Heading>
      </View>

      {dashboard.isPending ? (
        <DashboardSkeleton />
      ) : dashboard.isError && !dashboard.data ? (
        <Card padded={false}>
          <ErrorState onAction={() => void dashboard.refetch()} />
        </Card>
      ) : (
        <DashboardBody data={dashboard.data} />
      )}

      <SebiLine />
    </Screen>
  );
}

function DashboardBody({ data }: { data: DashboardData }) {
  const { spacing, colors } = useTheme();
  const liveQuiz = useLiveQuizEnabled();
  const weeklyQuiz = useWeeklyQuizVisible();
  const callsToday = data.stats.callsToday ?? 0;
  // A renewal adds a second active period for the same plan: show each plan once, latest expiry.
  const latest = new Map<string, DashboardData['memberships'][number]>();
  for (const m of data.memberships) {
    const prev = latest.get(m.planName);
    if (!prev || new Date(m.expiryDate) > new Date(prev.expiryDate)) latest.set(m.planName, m);
  }
  const memberships = [...latest.values()];

  return (
    <>
      <Card
        tone="info"
        onPress={() => router.push('/calls' as Href)}
        accessibilityLabel={`Today: ${callsToday} calls posted. Open calls.`}
      >
        <View style={[styles.rowBetween, { gap: spacing.sm }]}>
          <View style={{ gap: spacing.xxs }}>
            <Label>Today</Label>
            <Text variant="title">{callsToday}</Text>
            <Text color="muted">{callsToday === 1 ? 'call posted' : 'calls posted'}</Text>
          </View>
          <Icon name="arrow-forward" size={22} color="primary" />
        </View>
      </Card>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader index="/01" title="Your Memberships" />
        {memberships.length === 0 ? (
          <Card padded={false}>
            <EmptyState
              icon="layers-outline"
              title="No active plan"
              message="Choose a plan to get its calls and updates here."
              actionLabel="Explore Plans"
              onAction={() => router.push('/plans' as Href)}
            />
          </Card>
        ) : (
          memberships.map((m) => (
            <Card
              key={m.planName}
              onPress={() => router.push(`/plan-chat/${encodeURIComponent(m.planName)}` as Href)}
              accessibilityLabel={`${m.planName}, active until ${formatDate(m.expiryDate)}. Open plan chat.`}
            >
              <View style={[styles.rowBetween, { gap: spacing.sm }]}>
                <View style={[styles.flex, { gap: spacing.xxs }]}>
                  <Text variant="bodyMedium">{m.planName}</Text>
                  <Text variant="small" color="muted">
                    Active until {formatDate(m.expiryDate)}
                  </Text>
                </View>
                <Icon name="chatbubbles-outline" size={20} color="primary" />
              </View>
            </Card>
          ))
        )}
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader
          index="/02"
          title="Recent Calls"
          action={
            <Button title="See All" variant="ghost" size="sm" onPress={() => router.push('/calls' as Href)} />
          }
        />
        {data.recentUpdates.length === 0 ? (
          <Text color="muted">No calls published yet.</Text>
        ) : (
          <Card padded={false}>
            {data.recentUpdates.map((c, i) => (
              <Pressable
                key={c._id}
                accessibilityRole="button"
                onPress={() => router.push(`/calls/${c._id}` as Href)}
                style={({ pressed }) => [
                  styles.listRow,
                  { padding: spacing.md, gap: spacing.sm, opacity: pressed ? 0.7 : 1 },
                  i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                ]}
              >
                <View style={[styles.flex, { gap: 2 }]}>
                  <Text variant="bodyMedium" numberOfLines={1}>
                    {c.title}
                  </Text>
                  <Text variant="small" color="muted">
                    {formatDayLabel(c.createdAt)}, {formatTime(c.createdAt)}
                  </Text>
                </View>
                <Icon name="chevron-forward" size={18} color="muted" />
              </Pressable>
            ))}
          </Card>
        )}
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader index="/03" title="Shortcuts" />
        <View style={[styles.grid, { gap: spacing.sm }]}>
          <Shortcut icon="layers-outline" label="Plans" href="/plans" />
          <Shortcut icon="card-outline" label="My Memberships" href="/memberships" />
          {weeklyQuiz ? (
            <Shortcut icon="play-circle-outline" label="Weekly Quiz" href="/weekly-quiz" />
          ) : null}
          {liveQuiz ? <Shortcut icon="radio-outline" label="Live Quiz" href="/live-quiz" /> : null}
        </View>
      </View>
    </>
  );
}

function Shortcut({ icon, label, href }: { icon: IconName; label: string; href: string }) {
  const { spacing } = useTheme();
  return (
    <Card
      onPress={() => router.push(href as Href)}
      style={[styles.gridItem, { gap: spacing.xs }]}
      accessibilityLabel={label}
    >
      <Icon name={icon} size={22} color="primary" />
      <Text variant="bodyMedium">{label}</Text>
    </Card>
  );
}

function DashboardSkeleton() {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      <Card style={{ gap: spacing.xs }}>
        <Skeleton width="20%" height={12} />
        <Skeleton width="15%" height={28} />
        <Skeleton width="30%" height={14} />
      </Card>
      <SkeletonCard />
      <SkeletonCard />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  listRow: { flexDirection: 'row', alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  gridItem: { flexBasis: '47%', flexGrow: 1 },
});
