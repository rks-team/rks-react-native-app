import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { adminApi, plansApi, queryKeys } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { Plan } from '@/api/types';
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
  Sheet,
  Skeleton,
  SkeletonCard,
  Text,
  TextInput,
  toast,
} from '@/components/ui';
import { AdminOnly } from '@/components/navigation/Guards';
import { FormNotice } from '@/features/auth/AuthScaffold';
import { MenuGroup, MenuRow } from '@/features/profile/MenuRow';
import { formatRupees } from '@/lib/format';
import { useTheme } from '@/theme';

const DURATION_SHORT = { monthly: '1M', quarterly: '3M', halfYearly: '6M', yearly: '1Y' } as const;

/** T4.2 Admin Dashboard (flows §12.1). */
export default function AdminScreen() {
  return (
    <AdminOnly>
      <Dashboard />
    </AdminOnly>
  );
}

function Dashboard() {
  const { spacing } = useTheme();
  const stats = useQuery({ queryKey: queryKeys.adminStats, queryFn: adminApi.stats });
  const plans = useQuery({ queryKey: queryKeys.plans, queryFn: plansApi.all });
  const menu = useRef<BottomSheetModal>(null);
  const delSheet = useRef<BottomSheetModal>(null);
  const [selected, setSelected] = useState<Plan | null>(null);
  const [delKey, setDelKey] = useState(0);

  const refetchStats = stats.refetch;
  const refetchPlans = plans.refetch;
  useFocusEffect(
    useCallback(() => {
      void refetchStats();
      void refetchPlans();
    }, [refetchStats, refetchPlans]),
  );

  const go = (href: string) => () => router.push(href as Href);
  const s = stats.data;

  return (
    <Screen
      edges={['bottom']}
      refreshing={stats.isRefetching || plans.isRefetching}
      onRefresh={() => {
        void stats.refetch();
        void plans.refetch();
      }}
      contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxxl }}
    >
      <View style={{ gap: spacing.sm }}>
        <Label>Today</Label>
        {stats.isError ? (
          <Card padded={false}>
            <ErrorState onAction={() => void stats.refetch()} />
          </Card>
        ) : (
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Stat
              icon="people-outline"
              label="Users"
              value={s ? String(s.totalUsers) : null}
              onPress={go('/admin/users')}
            />
            <Stat
              icon="pulse-outline"
              label="Calls today"
              value={s ? String(s.callsPostedToday) : null}
              onPress={go('/post-call')}
            />
            <Stat
              icon="cash-outline"
              label="Revenue"
              value={s ? formatRupees(s.todayRevenue) : null}
              onPress={go('/admin/unlocked-report')}
            />
          </View>
        )}
      </View>

      <View style={{ gap: spacing.sm }}>
        <Label>Shortcuts</Label>
        <MenuGroup>
          <MenuRow icon="add-circle-outline" label="Post Call" onPress={go('/admin/call-form')} />
          <MenuRow icon="people-outline" label="User Status" onPress={go('/admin/users')} />
          <MenuRow
            icon="receipt-outline"
            label="Unlocked Calls Report"
            onPress={go('/admin/unlocked-report')}
          />
        </MenuGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Heading variant="section" style={{ flex: 1 }}>
            Plans
          </Heading>
          <Button title="Create Plan" icon="add" size="sm" onPress={go('/admin/plan-form')} />
        </View>
        {plans.isPending ? (
          <SkeletonCard />
        ) : plans.isError ? (
          <Card padded={false}>
            <ErrorState onAction={() => void plans.refetch()} />
          </Card>
        ) : plans.data.length === 0 ? (
          <Card padded={false}>
            <EmptyState
              icon="layers-outline"
              title="No plans yet"
              message="Create a plan to start selling memberships."
            />
          </Card>
        ) : (
          plans.data.map((p) => (
            <PlanRow
              key={p._id}
              plan={p}
              onPress={() => {
                setSelected(p);
                menu.current?.present();
              }}
            />
          ))
        )}
      </View>

      <Sheet ref={menu} title={selected?.name ?? 'Plan'}>
        <MenuGroup>
          <MenuRow
            icon="create-outline"
            label="Edit"
            onPress={() => {
              menu.current?.dismiss();
              router.push(`/admin/plan-form?name=${encodeURIComponent(selected?.name ?? '')}` as Href);
            }}
          />
          <MenuRow
            icon="chatbubbles-outline"
            label="Chat"
            onPress={() => {
              menu.current?.dismiss();
              router.push(`/admin/plan-chat/${encodeURIComponent(selected?.name ?? '')}` as Href);
            }}
          />
          <MenuRow
            icon="trash-outline"
            label="Delete"
            destructive
            onPress={() => {
              menu.current?.dismiss();
              delSheet.current?.present();
            }}
          />
        </MenuGroup>
      </Sheet>
      <Sheet ref={delSheet} title="Delete plan" onDismiss={() => setDelKey((k) => k + 1)}>
        {selected ? (
          <DeletePlan
            key={`${selected._id}-${delKey}`}
            plan={selected}
            onDone={() => delSheet.current?.dismiss()}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

function Stat({
  icon,
  label,
  value,
  onPress,
}: {
  icon: IconName;
  label: string;
  value: string | null;
  onPress: () => void;
}) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value ?? 'loading'}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.stat,
        {
          backgroundColor: pressed ? colors.accentTint : colors.surface,
          borderColor: colors.border,
          borderRadius: radius.card,
          padding: spacing.md,
          gap: spacing.xs,
        },
      ]}
    >
      <Icon name={icon} size={20} color="primary" />
      {value === null ? <Skeleton width={48} height={22} /> : <Text variant="number">{value}</Text>}
      <Text variant="small" color="muted" numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function PlanRow({ plan, onPress }: { plan: Plan; onPress: () => void }) {
  const { spacing } = useTheme();
  const prices = (Object.keys(DURATION_SHORT) as (keyof typeof DURATION_SHORT)[])
    .filter((k) => plan.pricing[k] != null)
    .map((k) => `${DURATION_SHORT[k]} ${formatRupees(plan.pricing[k])}`)
    .join(' · ');
  return (
    <Pressable accessibilityRole="button" accessibilityHint="Opens edit, chat and delete" onPress={onPress}>
      <Card style={{ gap: spacing.xxs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Text variant="bodyMedium" style={{ flex: 1 }}>
            {plan.name}
          </Text>
          <Icon name="ellipsis-horizontal" size={18} color="muted" />
        </View>
        <Text variant="small" color="muted">
          {prices || 'No prices set'}
        </Text>
        {plan.coupons?.length ? (
          <Text variant="small" color="muted">
            {plan.coupons.length} coupon{plan.coupons.length === 1 ? '' : 's'}
          </Text>
        ) : null}
      </Card>
    </Pressable>
  );
}

/** Delete needs the plan name typed in (flows §12.3); a 400 (active members) is shown as is. */
function DeletePlan({ plan, onDone }: { plan: Plan; onDone: () => void }) {
  const { spacing } = useTheme();
  const qc = useQueryClient();
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const del = useMutation({
    mutationFn: () => adminApi.deletePlan(plan._id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.plans });
      toast.success(`${plan.name} deleted.`);
      setTyped('');
      onDone();
    },
    onError: (e) => setError(toApiError(e).message),
  });
  return (
    <View style={{ gap: spacing.md }}>
      <Text>
        This also deletes the plan’s chat and past memberships. It cannot be undone. Type{' '}
        <Text variant="bodyMedium">{plan.name}</Text> to confirm.
      </Text>
      <TextInput
        label="Plan name"
        value={typed}
        onChangeText={(t) => {
          setTyped(t);
          setError(null);
        }}
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect={false}
        importantForAutofill="no"
      />
      {error ? <FormNotice message={error} /> : null}
      <Button
        title="Delete Plan"
        variant="destructive"
        fullWidth
        disabled={typed.trim() !== plan.name}
        loading={del.isPending}
        onPress={() => del.mutate()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stat: { flex: 1, borderWidth: 1 },
});
