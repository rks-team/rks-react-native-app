import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type Href, router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { callsApi, queryKeys } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { DailyCall } from '@/api/types';
import { useBlockScreenCapture } from '@/lib/screenCapture';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Header,
  Heading,
  Icon,
  Label,
  Screen,
  SebiLine,
  SkeletonCard,
  Text,
  toast,
} from '@/components/ui';
import { AttachmentList } from '@/features/calls/Attachments';
import { CallCheckoutSheet } from '@/features/calls/CallCheckoutSheet';
import { usePay } from '@/features/payments/usePay';
import { openWebCheckout, usesWebCheckout } from '@/features/payments/webCheckout';
import { isFree } from '@/features/calls/callUtils';
import { usePurchaseGate } from '@/features/purchase/usePurchaseGate';
import { formatDateTime, formatRupees } from '@/lib/format';
import { usePendingActionStore } from '@/store/pendingAction';
import { useSessionStore } from '@/store/sessionStore';
import { useTheme } from '@/theme';
import { visibleEmail } from '@/features/auth/appleEmail';

/**
 * T3.3.2 Call details (flows §6.2) and T3.3.5 the unlock flow (flows §7):
 * auth → investor verification → checkout sheet (server quote) → pay (T3.5) → refetch.
 * Opened with `?unlock=1` (from the feed's Unlock button) it starts the flow straight away.
 */
export default function CallDetailsScreen() {
  const { id = '', unlock } = useLocalSearchParams<{ id: string; unlock?: string }>();
  useBlockScreenCapture('call-details');
  const { spacing } = useTheme();
  const queryClient = useQueryClient();
  const call = useQuery({ queryKey: queryKeys.call(id), queryFn: () => callsApi.get(id), enabled: !!id });

  const gate = usePurchaseGate();
  const { pay, paying } = usePay();
  const sheetRef = useRef<BottomSheetModal>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [starting, setStarting] = useState(false);

  async function startUnlock() {
    setStarting(true);
    try {
      const result = await gate({ kind: 'call', callId: id });
      if (result === 'ready' && usesWebCheckout) {
        // iOS (T8.7.4): pay on the website in Safari; the app refetches when it comes back.
        const web = await openWebCheckout({ kind: 'call', callId: id });
        if (web === 'already-unlocked') {
          refreshAfterUnlock();
          toast.info('This call is already unlocked.');
        }
      } else if (result === 'ready') {
        setCheckoutOpen(true);
        sheetRef.current?.present();
      } else if (result === 'error') {
        toast.error('We could not check your account. Please try again.');
      }
    } finally {
      setStarting(false);
    }
  }
  // Effects below call the latest version without re-running when it changes.
  const startRef = useRef(startUnlock);
  useEffect(() => {
    startRef.current = startUnlock;
  });

  // `?unlock=1` from the feed: start once, when the call is known to be locked.
  const handledParam = useRef(false);
  const locked = call.data ? !call.data.isUnlocked : false;
  useEffect(() => {
    if (unlock !== '1' || handledParam.current || !call.data) return;
    handledParam.current = true;
    router.setParams({ unlock: undefined });
    if (locked) void startRef.current();
  }, [unlock, call.data, locked]);

  // Resume after sign-in or verification (flows §3, §7.2) when this screen is in front again.
  const focused = useIsFocused();
  const status = useSessionStore((s) => s.status);
  const pending = usePendingActionStore((s) => s.action);
  const held = usePendingActionStore((s) => s.held);
  useEffect(() => {
    if (!focused || held || status !== 'authenticated') return;
    if (pending?.type !== 'unlockCall' || pending.callId !== id) return;
    usePendingActionStore.getState().set(null);
    void startRef.current();
  }, [focused, held, status, pending, id]);

  function refreshAfterUnlock() {
    sheetRef.current?.dismiss();
    void queryClient.invalidateQueries({ queryKey: queryKeys.call(id) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.callsFeed });
  }

  return (
    <Screen
      edges={['bottom']}
      header={<Header title={call.data?.type === 'MESSAGE' ? 'Update' : 'Call Details'} back />}
      refreshing={call.isRefetching}
      onRefresh={() => void call.refetch()}
      contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxxl }}
    >
      {call.isPending ? (
        <SkeletonCard />
      ) : call.isError ? (
        toApiError(call.error).status === 404 ? (
          <Card padded={false}>
            <EmptyState
              icon="document-outline"
              title="Not available"
              message="This call was removed or is no longer available."
              actionLabel="Open Calls"
              onAction={() => router.replace('/calls' as Href)}
            />
          </Card>
        ) : (
          <Card padded={false}>
            <ErrorState onAction={() => void call.refetch()} />
          </Card>
        )
      ) : (
        <CallBody call={call.data} onUnlock={() => void startUnlock()} unlocking={starting} />
      )}
      <SebiLine />

      {call.data && !call.data.isUnlocked && !usesWebCheckout ? (
        <CallCheckoutSheet
          ref={sheetRef}
          callId={id}
          title={call.data.title}
          open={checkoutOpen}
          paying={paying}
          onDismiss={() => setCheckoutOpen(false)}
          onNotNeeded={refreshAfterUnlock}
          onPay={async (q, mobile) => {
            const status = await pay({
              purchase: { kind: 'call', callId: id },
              title: call.data?.title ?? 'Call',
              couponCode: q.coupon?.code,
              mobile,
            });
            if (status === 'success') {
              refreshAfterUnlock();
              toast.success(
                `Call unlocked. Invoice sent to ${visibleEmail(useSessionStore.getState().user) ?? 'your email'}.`,
              );
            } else if (status === 'failed' || status === 'pending') {
              sheetRef.current?.dismiss();
            }
          }}
        />
      ) : null}
    </Screen>
  );
}

function CallBody({
  call,
  onUnlock,
  unlocking,
}: {
  call: DailyCall;
  onUnlock: () => void;
  unlocking: boolean;
}) {
  const { spacing, colors, radius } = useTheme();
  const isMessage = call.type === 'MESSAGE';

  return (
    <View style={{ gap: spacing.lg }}>
      {call.replyTo ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`In reply to ${call.replyTo.title}. Open it.`}
          onPress={() => router.push(`/calls/${call.replyTo!.id}` as Href)}
          style={{
            borderLeftWidth: 3,
            borderLeftColor: colors.primary,
            backgroundColor: colors.accentTint,
            borderRadius: radius.sm,
            padding: spacing.sm,
            gap: 2,
          }}
        >
          <Label>In reply to</Label>
          <Text variant="small" numberOfLines={2}>
            {call.replyTo.title}
          </Text>
        </Pressable>
      ) : null}

      <View style={{ gap: spacing.xs }}>
        <View style={[styles.row, { gap: spacing.xs }]}>
          <Label>{isMessage ? 'Update' : 'Call'}</Label>
          {call.isUnlocked && !isMessage ? (
            <Badge label={call.isPurchased && !isFree(call) ? 'Purchased' : 'Free'} tone="success" />
          ) : null}
          {!call.isUnlocked ? <Badge label="Locked" tone="notice" /> : null}
        </View>
        <Heading variant="title" selectable>
          {call.title}
        </Heading>
        <Text variant="small" color="muted">
          Posted {formatDateTime(call.publishedAt)} IST
        </Text>
      </View>

      {call.isUnlocked ? (
        <>
          {call.rationale ? (
            <Card style={{ gap: spacing.xs }}>
              <Label>Rationale</Label>
              <Text selectable>{call.rationale}</Text>
            </Card>
          ) : null}
          {call.additionalComments ? (
            <Card style={{ gap: spacing.xs }}>
              <Label>Additional comments</Label>
              <Text selectable>{call.additionalComments}</Text>
            </Card>
          ) : null}
          {call.attachments.length ? (
            <View style={{ gap: spacing.xs }}>
              <Label>Attachments</Label>
              <AttachmentList attachments={call.attachments} />
            </View>
          ) : null}
          {!call.rationale && !call.additionalComments && !call.attachments.length && !isMessage ? (
            <Text color="muted">No further details were added to this call.</Text>
          ) : null}
        </>
      ) : (
        <Card tone="notice" style={{ gap: spacing.md }}>
          <View style={[styles.row, { gap: spacing.sm }]}>
            <Icon name="lock-closed-outline" size={22} color="ink" />
            <Text style={styles.flex}>
              The rationale and attachments are visible after you unlock this call.
            </Text>
          </View>
          <Text variant="section">
            {formatRupees(call.price)} <Text color="muted">+ 18% GST</Text>
          </Text>
          <Button title="Unlock Call" arrow fullWidth loading={unlocking} onPress={onUnlock} />
        </Card>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
