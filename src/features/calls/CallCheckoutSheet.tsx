import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useQuery } from '@tanstack/react-query';
import { forwardRef, useEffect } from 'react';
import { View } from 'react-native';

import { paymentApi, queryKeys } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { Quote } from '@/api/types';
import { Button, Divider, InfoRow, Sheet, Skeleton, Text } from '@/components/ui';
import { formatRupees } from '@/lib/format';
import { useTheme } from '@/theme';

type Props = {
  callId: string;
  title: string;
  open: boolean;
  onPay: (quote: Quote) => void;
  /** The server says the call no longer needs buying (already unlocked / now free). */
  onNotNeeded: () => void;
  onDismiss: () => void;
};

/**
 * Call checkout sheet (flows §7.4). Prices always come from POST /payment/quote (B01, F11):
 * the app never computes an amount.
 */
export const CallCheckoutSheet = forwardRef<BottomSheetModal, Props>(function CallCheckoutSheet(
  { callId, title, open, onPay, onNotNeeded, onDismiss },
  ref,
) {
  const { spacing } = useTheme();
  const quote = useQuery({
    queryKey: queryKeys.quote(`call:${callId}`),
    queryFn: () => paymentApi.quote({ callId }),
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
      <Button
        title={q ? `Pay ${formatRupees(q.total, 'auto')}` : 'Pay'}
        arrow
        fullWidth
        disabled={!q}
        onPress={() => q && onPay(q)}
      />
      <Text variant="small" color="muted" align="center">
        The invoice is emailed to you after payment.
      </Text>
    </Sheet>
  );
});
