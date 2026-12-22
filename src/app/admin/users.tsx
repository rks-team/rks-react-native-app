import { useInfiniteQuery } from '@tanstack/react-query';
import { type Href, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { adminApi, queryKeys } from '@/api/endpoints';
import type { AdminUser, UserTab } from '@/api/types';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Header,
  IconButton,
  SegmentedControl,
  SkeletonCard,
  Text,
  TextInput,
  toast,
} from '@/components/ui';
import { AdminOnly } from '@/components/navigation/Guards';
import { rememberUser } from '@/features/admin/adminCache';
import { shareExcel } from '@/features/admin/excel';
import { formatDate, formatRupees, todayIST } from '@/lib/format';
import { useTheme } from '@/theme';

const PROVIDER_LABEL = { email: 'Email', google: 'Google', apple: 'Apple' } as const;

const FILE: Record<UserTab, string> = {
  subscribed: 'SubscribedUsers',
  nonsubscribed: 'NonSubscribedUsers',
  all: 'AllUsers',
};

/** T4.7 User Status (flows §12.5). */
export default function UsersScreen() {
  return (
    <AdminOnly>
      <Users />
    </AdminOnly>
  );
}

function Users() {
  const { colors, spacing } = useTheme();
  const [tab, setTab] = useState<UserTab>('subscribed');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const q = useInfiniteQuery({
    queryKey: queryKeys.adminUsers(tab, search),
    queryFn: ({ pageParam }) => adminApi.users({ page: pageParam, tab, search: search || undefined }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
  });
  const first = q.data?.pages[0];
  const users = q.data?.pages.flatMap((p) => p.users) ?? [];

  async function exportAll() {
    setExporting(true);
    try {
      const data = await adminApi.exportUsers({ tab, search: search || undefined });
      const list =
        tab === 'subscribed'
          ? data.subscribedUsers
          : tab === 'nonsubscribed'
            ? data.nonSubscribedUsers
            : data.allUsers;
      await shareExcel(
        `${FILE[tab]}-${todayIST()}.xlsx`,
        'Users',
        list.map((u) => ({
          Name: u.name,
          Email: u.email ?? '',
          Mobile: u.mobileNumber ?? '',
          'Signed in with': PROVIDER_LABEL[u.provider ?? 'email'],
          'E-sign name': u.eSignName ?? '',
          'E-sign phone': u.eSignPhone ?? '',
          PAN: u.panNumber ?? '',
          DOB: u.dob ?? '',
          Address: u.address ?? '',
          State: u.state ?? '',
          PIN: u.pinCode ?? '',
          'Joined (IST)': formatDate(u.createdAt),
          'Latest plan': u.planName ?? '',
          Status: u.status ?? '',
          Expiry: u.expiryDate ? formatDate(u.expiryDate) : '',
          'Memberships (₹)': u.membershipsTotal ?? 0,
          'Unlocked calls (₹)': u.unlockedCallsTotal ?? 0,
          'Total paid (₹)': u.totalAmountPaid ?? 0,
          Account: u.accountStatus ?? '',
        })),
      );
    } catch {
      toast.error('Could not export the users.');
    } finally {
      setExporting(false);
    }
  }

  const count = (n?: number) => (n === undefined ? '' : ` (${n})`);
  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <Header
        title="User Status"
        back
        right={
          exporting ? (
            <ActivityIndicator color={colors.primary} style={{ width: 40 }} />
          ) : (
            <IconButton
              icon="download-outline"
              accessibilityLabel="Export to Excel"
              size={40}
              onPress={() => void exportAll()}
            />
          )
        }
      />
      <View style={{ paddingHorizontal: spacing.screen, gap: spacing.sm, paddingBottom: spacing.sm }}>
        <SegmentedControl<UserTab>
          fullWidth
          value={tab}
          onChange={setTab}
          options={[
            { value: 'subscribed', label: `Paid${count(first?.subscribedCount)}` },
            { value: 'nonsubscribed', label: `Not paid${count(first?.nonSubscribedCount)}` },
            {
              value: 'all',
              label: `All${count(first ? first.subscribedCount + first.nonSubscribedCount : undefined)}`,
            },
          ]}
        />
        <TextInput
          placeholder="Search name, email, mobile, PAN, plan"
          leftIcon="search"
          value={text}
          autoCapitalize="none"
          onChangeText={(t) => {
            setText(t);
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => setSearch(t.trim()), 400);
          }}
        />
      </View>
      {q.isPending ? (
        <View style={{ padding: spacing.screen, gap: spacing.md }}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : q.isError ? (
        <ErrorState onAction={() => void q.refetch()} />
      ) : (
        <FlatList
          data={users}
          keyExtractor={(u) => u._id}
          contentContainerStyle={{ padding: spacing.screen, paddingTop: spacing.xs, gap: spacing.sm }}
          refreshing={q.isRefetching && !q.isFetchingNextPage}
          onRefresh={() => void q.refetch()}
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
          }}
          ListEmptyComponent={
            <EmptyState icon="people-outline" title="No users" message="Nobody matches this tab or search." />
          }
          ListFooterComponent={
            q.isFetchingNextPage ? (
              <ActivityIndicator color={colors.primary} style={{ margin: spacing.md }} />
            ) : undefined
          }
          renderItem={({ item }) => <UserRow user={item} />}
        />
      )}
    </SafeAreaView>
  );
}

function UserRow({ user }: { user: AdminUser }) {
  const { spacing } = useTheme();
  const active = user.status === 'active';
  // Apple users may hide their email (relay address), so show a phone to recognise them by.
  const phone = user.mobileNumber || user.eSignPhone;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${user.name}. Open details.`}
      onPress={() => {
        rememberUser(user);
        router.push(`/admin/user/${user._id}` as Href);
      }}
    >
      <Card style={{ gap: spacing.xxs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Text variant="bodyMedium" style={{ flex: 1 }} numberOfLines={1}>
            {user.name}
          </Text>
          {user.provider === 'apple' ? <Badge label="Apple" tone="neutral" /> : null}
          {user.accountStatus && user.accountStatus !== 'active' ? (
            <Badge label={user.accountStatus} tone="error" />
          ) : null}
          {user.planName ? (
            <Badge label={user.status ?? 'plan'} tone={active ? 'success' : 'neutral'} />
          ) : null}
        </View>
        <Text variant="small" color="muted" numberOfLines={1}>
          {[user.email || (user.provider === 'apple' ? 'No email (Apple)' : ''), phone].filter(Boolean).join(' · ')}
        </Text>
        {user.eSignName && user.eSignName.toLowerCase() !== user.name.toLowerCase() ? (
          <Text variant="small" color="muted" numberOfLines={1}>
            E-sign: {user.eSignName}
          </Text>
        ) : null}
        <View style={{ flexDirection: 'row' }}>
          <Text variant="small" color="muted" style={{ flex: 1 }} numberOfLines={1}>
            {user.planName
              ? `${user.planName}${user.expiryDate ? ` · until ${formatDate(user.expiryDate)}` : ''}`
              : 'No plan'}
          </Text>
          <Text variant="small">{formatRupees(user.totalAmountPaid ?? 0)}</Text>
        </View>
      </Card>
    </Pressable>
  );
}
