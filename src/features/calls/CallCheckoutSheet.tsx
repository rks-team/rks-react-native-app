import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useQuery } from '@tanstack/react-query';
import { forwardRef, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { paymentApi, queryKeys } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { Quote } from '@/api/types';
import { Button, Divider, InfoRow, Pill, Sheet, Skeleton, Text, TextInput } from '@/components/ui';
import { profileMobile } from '@/features/esign/esign';
import { useWinnerCoupon } from '@/features/purchase/useWinnerCoupon';
import { formatRupees } from '@/lib/format';
import { useUser } from '@/store/sessionStore';
import { useTheme } from '@/theme';

type Props = {
  callId: string;
  title: string;
  open: boolean;
  paying: boolean;
  /** `mobile` is asked for only when the profile has none (Google accounts, flows §7.4). */
  onPay: (quote: Quote, mobile?: string) => void;
  /** The server says the call no longer needs buying (already unlocked / now free). */
  onNotNeeded: () => void;
  onDismiss: () => void;
};

/**
 * Call checkout sheet (flows §7.4). Prices always come from POST /payment/quote (B01, F11):
 * the app never computes an amount.
 */
export const CallCheckoutSheet = forwardRef<BottomSheetModal, Props>(function CallCheckoutSheet(
  { callId, title, open, paying, onPay, onNotNeeded, onDismiss },
  ref,
) {
  const { spacing } = useTheme();
  const user = useUser();
  const needsMobile = !profileMobile(user);
  const [mobile, setMobile] = useState('');
  const [mobileError, setMobileError] = useState<string | undefined>();
  const winner = useWinnerCoupon('call');
  const [coupon, setCoupon] = useState<string | undefined>();
  const quote = useQuery({
    queryKey: queryKeys.quote(`call:${callId}:${coupon ?? ''}`),
    queryFn: () => paymentApi.quote({ callId, ...(coupon ? { couponCode: coupon } : {}) }),
    enabled: open,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

  const err = quote.error ? toApiError(quote.error) : null;
  const notNeeded = err?.code === 'ALREADY_UNLOCKED' || err?.code === 'CALL_FREE';
  useEffect(() => {
    if (notNeeded) onNotNeeded();
  }, [notNeeded, onNotNeeded]);

  const q = quote.data;
  return (
    <Sheet ref={ref} title="Unlock Call" onDismiss={onDismiss}>
      <Text color="muted" numberOfLines={2}>
        {title}
      </Text>
      {quote.isPending ? (
        <View style={{ gap: spacing.sm }}>
          <Skeleton height={18} />
          <Skeleton height={18} width="70%" />
          <Skeleton height={24} width="50%" />
        </View>
      ) : err && !notNeeded ? (
        <View style={{ gap: spacing.sm }}>
          <Text color="error">{err.message}</Text>
          <Button title="Try Again" variant="secondary" onPress={() => void quote.refetch()} />
        </View>
      ) : q ? (
        <View style={{ gap: spacing.xs }}>
          <InfoRow label="Price" value={formatRupees(q.base, 'auto')} />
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
        </View>
      ) : null}
      {winner && !coupon ? (
        <View style={styles.wrap}>
          <Pill
            icon="gift-outline"
            label={`Use your quiz reward: ${winner.discountPercentage}% off`}
            onPress={() => setCoupon(winner.couponCode)}
          />
        </View>
      ) : null}
      {needsMobile ? (
        <TextInput
          label="Mobile"
          prefix="+91"
          value={mobile}
          onChangeText={(t) => {
            setMobile(t.replace(/\D/g, '').slice(0, 10));
            setMobileError(undefined);
          }}
          error={mobileError}
          keyboardType="phone-pad"
          maxLength={10}
          hint="Needed for the payment and your invoice."
        />
      ) : null}
      <Button
        title={q ? `Pay ${formatRupees(q.total, 'auto')}` : 'Pay'}
        arrow
        fullWidth
        disabled={!q}
        loading={paying}
        onPress={() => {
          if (!q) return;
          if (needsMobile && !/^[6-9]\d{9}$/.test(mobile)) {
            setMobileError('Enter a valid 10-digit mobile number.');
            return;
          }
          onPay(q, needsMobile ? mobile : undefined);
        }}
      />
      <Text variant="small" color="muted" align="center">
        The invoice is emailed to you after payment.
      </Text>
    </Sheet>
  );
});

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
