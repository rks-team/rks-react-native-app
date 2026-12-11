import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { adminApi, queryKeys } from '@/api/endpoints';
import type { UnlockedCallsReport } from '@/api/types';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Header,
  Icon,
  InfoRow,
  Label,
  Screen,
  SegmentedControl,
  SkeletonCard,
  Text,
  TextInput,
  toast,
} from '@/components/ui';
import { AdminOnly } from '@/components/navigation/Guards';
import { shareExcel } from '@/features/admin/excel';
import { formatDateTime, formatRupees, todayIST } from '@/lib/format';
import { useTheme } from '@/theme';

type Preset = 'today' | 'week' | 'month' | 'custom';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** IST calendar date `days` before `ymd` (both YYYY-MM-DD). */
function shift(ymd: string, days: number) {
  const d = new Date(`${ymd}T12:00:00+05:30`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/** T4.6 Unlocked Calls Report (flows §12.6). */
export default function UnlockedReportScreen() {
  return (
    <AdminOnly>
      <Report />
    </AdminOnly>
  );
}

function Report() {
  const { spacing } = useTheme();
  const [today] = useState(() => todayIST());
  const [preset, setPreset] = useState<Preset>('today');
  const [customFrom, setCustomFrom] = useState(today);
  const [customTo, setCustomTo] = useState(today);
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);

  const [from, to] =
    preset === 'today'
      ? [today, today]
      : preset === 'week'
        ? [shift(today, 6), today]
        : preset === 'month'
          ? [`${today.slice(0, 8)}01`, today]
          : [customFrom, customTo];
  const valid = DATE_RE.test(from) && DATE_RE.test(to) && from <= to;

  const q = useQuery({
    queryKey: queryKeys.adminReport(from, to),
    queryFn: () => adminApi.unlockedReport({ fromDate: from, toDate: to }),
    enabled: valid,
  });

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = q.data?.purchases ?? [];
    if (!term) return list;
    return list.filter((p) =>
      [p.userName, p.email, p.mobileNumber, p.callTitle, p.razorpayPaymentId]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term)),
    );
  }, [q.data, search]);

  async function exportExcel(data: UnlockedCallsReport) {
    setExporting(true);
    try {
      await shareExcel(
        `UnlockedCalls-${from}-${to}.xlsx`,
        'Unlocked Calls',
        data.purchases.map((p) => ({
          'Date (IST)': formatDateTime(p.purchasedAt),
          Name: p.userName,
          Email: p.email,
          Mobile: p.mobileNumber ?? '',
          PAN: p.panNumber ?? '',
          DOB: p.dob ?? '',
          Call: p.callTitle,
          'Gross (₹)': p.grossAmount,
          'Taxable (₹)': p.taxableAmount,
          'GST (₹)': p.gstAmount,
          'Payment ID': p.razorpayPaymentId,
        })),
      );
    } catch {
      toast.error('Could not create the Excel file.');
    } finally {
      setExporting(false);
    }
  }

  const s = q.data?.summary;
  return (
    <Screen
      edges={['bottom']}
      header={<Header title="Unlocked Calls" back />}
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxxl }}
    >
      <SegmentedControl<Preset>
        fullWidth
        value={preset}
        onChange={setPreset}
        options={[
          { value: 'today', label: 'Today' },
          { value: 'week', label: '7 days' },
          { value: 'month', label: 'Month' },
          { value: 'custom', label: 'Custom' },
        ]}
      />
      {preset === 'custom' ? (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <TextInput
              label="From"
              value={customFrom}
              onChangeText={setCustomFrom}
              placeholder="YYYY-MM-DD"
              maxLength={10}
            />
          </View>
          <View style={{ flex: 1 }}>
            <TextInput
              label="To"
              value={customTo}
              onChangeText={setCustomTo}
              placeholder="YYYY-MM-DD"
              maxLength={10}
            />
          </View>
        </View>
      ) : null}
      {!valid ? (
        <Text variant="small" color="error">
          Enter dates as YYYY-MM-DD, with From on or before To.
        </Text>
      ) : null}

      {valid && q.isPending ? (
        <SkeletonCard />
      ) : q.isError ? (
        <Card padded={false}>
          <ErrorState onAction={() => void q.refetch()} />
        </Card>
      ) : s ? (
        <>
          <Card style={{ gap: spacing.xxs }}>
            <Label>{from === to ? from : `${from} to ${to}`} (IST)</Label>
            <InfoRow label="Revenue" value={formatRupees(s.totalRevenue)} />
            <InfoRow label="Taxable" value={formatRupees(s.totalTaxableAmount)} />
            <InfoRow label="GST" value={formatRupees(s.totalGST)} />
            <InfoRow label="Purchases" value={String(s.totalPurchases)} />
            <InfoRow label="Unique buyers" value={String(s.uniqueBuyers)} />
          </Card>
          <Button
            title="Export to Excel"
            icon="download-outline"
            variant="secondary"
            fullWidth
            disabled={!q.data?.purchases.length}
            loading={exporting}
            onPress={() => q.data && void exportExcel(q.data)}
          />
          <TextInput
            placeholder="Search name, email, call or payment ID"
            leftIcon="search"
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
          />
          {rows.length === 0 ? (
            <Card padded={false}>
              <EmptyState
                icon="receipt-outline"
                title="No purchases"
                message="Nothing matches this range or search."
              />
            </Card>
          ) : (
            rows.map((p) => (
              <Card key={p._id} style={{ gap: spacing.xxs }}>
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  <Text variant="bodyMedium" style={{ flex: 1 }} numberOfLines={2}>
                    {p.callTitle}
                  </Text>
                  <Text variant="number">{formatRupees(p.grossAmount)}</Text>
                </View>
                <Text variant="small" color="muted">
                  {p.userName} · {p.mobileNumber || p.email}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <Text variant="small" color="muted" style={{ flex: 1 }}>
                    {formatDateTime(p.purchasedAt)}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Copy payment ID ${p.razorpayPaymentId}`}
                    hitSlop={8}
                    onPress={() => {
                      void Clipboard.setStringAsync(p.razorpayPaymentId);
                      toast.info('Payment ID copied.');
                    }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xxs }}
                  >
                    <Text variant="small" color="primary">
                      {p.razorpayPaymentId}
                    </Text>
                    <Icon name="copy-outline" size={14} color="primary" />
                  </Pressable>
                </View>
              </Card>
            ))
          )}
        </>
      ) : null}
    </Screen>
  );
}
