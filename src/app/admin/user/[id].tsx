import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Badge, Card, EmptyState, Header, Heading, InfoRow, Label, Screen, Text } from '@/components/ui';
import { AdminOnly } from '@/components/navigation/Guards';
import { rememberedUser } from '@/features/admin/adminCache';
import { isAppleRelayEmail } from '@/features/auth/appleEmail';
import { formatDate, formatDateTime, formatPaise, formatRupees } from '@/lib/format';
import { useTheme } from '@/theme';

const PROVIDER_LABEL = { email: 'Email', google: 'Google', apple: 'Apple' } as const;

const DURATION: Record<string, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  halfYearly: 'Half-yearly',
  yearly: 'Yearly',
};

/** User detail (flows §12.5): read-only view of the row tapped in User Status. */
export default function UserDetailScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { spacing } = useTheme();
  const u = rememberedUser(id);

  return (
    <AdminOnly>
      <Screen
        edges={['bottom']}
        header={<Header title="User" back />}
        contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxxl }}
      >
        {!u ? (
          <EmptyState
            icon="person-outline"
            title="Not loaded"
            message="Open this user again from User Status."
          />
        ) : (
          <>
            <View style={{ gap: spacing.xxs }}>
              <Heading variant="title">{u.name}</Heading>
              <Text color="muted" selectable>
                {u.email || 'No email yet (Apple account without one)'}
              </Text>
              {isAppleRelayEmail(u.email) ? (
                <Text variant="small" color="muted">
                  Hidden by Apple: mail sent here is forwarded to the user.
                </Text>
              ) : null}
            </View>
            <Card style={{ gap: spacing.xxs }}>
              <Label>Profile</Label>
              <InfoRow label="Signed in with" value={PROVIDER_LABEL[u.provider ?? 'email']} />
              <InfoRow label="Mobile" value={u.mobileNumber || '—'} />
              <InfoRow label="E-sign name" value={u.eSignName || '—'} />
              <InfoRow label="E-sign phone" value={u.eSignPhone || '—'} />
              <InfoRow label="PAN" value={u.panNumber || '—'} />
              <InfoRow label="Date of birth" value={u.dob || '—'} />
              <InfoRow label="Address" value={u.address || '—'} />
              <InfoRow label="State" value={u.state || '—'} />
              <InfoRow label="PIN" value={u.pinCode || '—'} />
              <InfoRow label="Joined" value={formatDate(u.createdAt)} />
              <InfoRow label="Account" value={u.accountStatus || 'active'} />
            </Card>
            <Card style={{ gap: spacing.xxs }}>
              <Label>Totals</Label>
              <InfoRow label="Memberships" value={formatRupees(u.membershipsTotal ?? 0)} />
              <InfoRow label="Unlocked calls" value={formatRupees(u.unlockedCallsTotal ?? 0)} />
              <InfoRow label="Total paid" value={formatRupees(u.totalAmountPaid ?? 0)} />
            </Card>

            <View style={{ gap: spacing.sm }}>
              <Label>Memberships ({u.memberships?.length ?? 0})</Label>
              {(u.memberships ?? []).map((m) => (
                <Card key={m._id} style={{ gap: spacing.xxs }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <Text variant="bodyMedium" style={{ flex: 1 }}>
                      {m.planName} · {DURATION[m.duration] ?? m.duration}
                    </Text>
                    <Badge label={m.status} tone={m.status === 'active' ? 'success' : 'neutral'} />
                  </View>
                  <Text variant="small" color="muted">
                    {formatDate(m.startDate)} to {formatDate(m.expiryDate)} · {formatPaise(m.amountPaid)}
                  </Text>
                  {m.razorpayPaymentId ? (
                    <Text variant="small" color="muted" selectable>
                      {m.razorpayPaymentId}
                    </Text>
                  ) : null}
                </Card>
              ))}
            </View>

            <View style={{ gap: spacing.sm }}>
              <Label>Unlocked calls ({u.unlockedCalls?.length ?? 0})</Label>
              {(u.unlockedCalls ?? []).map((c, i) => (
                <Card key={`${c.callId}-${i}`} style={{ gap: spacing.xxs }}>
                  <Text variant="bodyMedium">{c.title}</Text>
                  <Text variant="small" color="muted">
                    {formatDateTime(c.purchasedAt)} · {formatPaise(c.amountPaid)}
                  </Text>
                </Card>
              ))}
            </View>
          </>
        )}
      </Screen>
    </AdminOnly>
  );
}
