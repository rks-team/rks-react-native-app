import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { type Href, router } from 'expo-router';
import { Linking, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { homeApi, queryKeys } from '@/api/endpoints';
import type { LandingCall } from '@/api/types';
import {
  Arch,
  Badge,
  Button,
  Card,
  Heading,
  Icon,
  Label,
  Screen,
  SebiLine,
  SectionHeader,
  Skeleton,
  Text,
  Ticker,
} from '@/components/ui';
import { AUTH_ROUTES } from '@/features/auth/authFlow';
import { formatDayLabel, formatRupees, formatTime } from '@/lib/format';
import { openLink } from '@/lib/links';
import { useTheme } from '@/theme';

import { CONTACT, CREDENTIALS, PLAN_GROUPS, SOCIAL_LINKS, TICKER_ITEMS, VISION } from './content';
import { UpdateBanner } from './UpdateBanner';

/** Founder portrait (from the RKS website, used until the brandbook portrait arrives, B08). */
const PORTRAIT = require('@/assets/images/rks-portrait.png');
const PORTRAIT_RATIO = 860 / 1098;

/** T3.2.1 Landing for guests (flows §5.1). */
export function Landing() {
  const { spacing } = useTheme();
  const landing = useQuery({ queryKey: queryKeys.landing, queryFn: homeApi.landing });

  return (
    <Screen
      edges={['bottom']}
      padded={false}
      refreshing={landing.isRefetching}
      onRefresh={() => void landing.refetch()}
      contentStyle={{ gap: spacing.xxl, paddingBottom: spacing.xxxl }}
    >
      <View style={{ paddingHorizontal: spacing.screen }}>
        <UpdateBanner />
      </View>
      <Hero />
      <Ticker items={TICKER_ITEMS} />
      <Section>
        <CredentialGrid />
      </Section>
      <Section>
        <SectionHeader
          index="/01"
          title="Market Setup"
          action={
            <Button
              title="View All"
              variant="ghost"
              size="sm"
              onPress={() => router.push('/calls' as Href)}
            />
          }
        />
        <LatestCalls loading={landing.isPending} error={landing.isError} calls={landing.data?.calls ?? []} />
      </Section>
      <Section>
        <SectionHeader index="/02" title="Our Vision" />
        <Vision />
      </Section>
      <Section>
        <SectionHeader
          index="/03"
          title="Membership Plans"
          action={
            <Button
              title="View All"
              variant="ghost"
              size="sm"
              onPress={() => router.push('/plans' as Href)}
            />
          }
        />
        <Text color="muted">Structured research for every trading style.</Text>
        {PLAN_GROUPS.map((plan) => (
          <PlanGroupCard key={plan.title} {...plan} />
        ))}
      </Section>
      <Section>
        <SectionHeader index="/04" title="Contact and Follow" />
        <Contact />
      </Section>
      <Section>
        <SebiLine />
      </Section>
    </Screen>
  );
}

function Section({ children }: { children: React.ReactNode }) {
  const { spacing } = useTheme();
  return <View style={{ paddingHorizontal: spacing.screen, gap: spacing.md }}>{children}</View>;
}

function Hero() {
  const { spacing } = useTheme();
  const { width } = useWindowDimensions();
  const archWidth = Math.min(width - spacing.screen * 2 - 40, 300);
  const imageWidth = archWidth * 0.96;

  return (
    <View style={{ paddingHorizontal: spacing.screen, gap: spacing.lg }}>
      <View style={{ gap: spacing.xs }}>
        <Label>Financial Doctor of Bharat</Label>
        <Heading variant="display" phrase="With Confidence">
          Master Your Financial Future
        </Heading>
        <Text variant="lead" color="muted">
          Research-backed market insights from a SEBI Registered Research Analyst. Stop guessing, start
          investing with clarity.
        </Text>
      </View>

      <Arch width={archWidth}>
        <Image
          source={PORTRAIT}
          accessibilityLabel="Rajesh Kumar Sodhani"
          style={{ width: imageWidth, height: imageWidth / PORTRAIT_RATIO }}
          contentFit="contain"
          contentPosition="bottom"
        />
      </Arch>

      <View style={{ alignItems: 'center', gap: spacing.xxs, marginTop: -spacing.xs }}>
        <Text variant="section">Rajesh Kumar Sodhani</Text>
        <SebiLine />
      </View>

      <View style={{ gap: spacing.sm }}>
        <Button title="Explore Plans" arrow fullWidth onPress={() => router.push('/plans' as Href)} />
        <Button
          title="Sign In"
          variant="secondary"
          fullWidth
          onPress={() => router.push(AUTH_ROUTES.signIn)}
        />
      </View>
    </View>
  );
}

function CredentialGrid() {
  const { spacing } = useTheme();
  return (
    <View style={[styles.grid, { gap: spacing.sm }]}>
      {CREDENTIALS.map((c) => (
        <Card key={c.label} style={styles.gridItem}>
          <View style={[styles.rowBetween, { marginBottom: spacing.xs }]}>
            <Label>{c.label}</Label>
            <Icon name={c.icon} size={18} color="primary" />
          </View>
          <Text variant="section">{c.value}</Text>
          <Text variant="small" color="muted" numberOfLines={1}>
            {c.sub}
          </Text>
        </Card>
      ))}
    </View>
  );
}

function LatestCalls({ loading, error, calls }: { loading: boolean; error: boolean; calls: LandingCall[] }) {
  const { spacing } = useTheme();
  if (loading) {
    return (
      <View style={{ gap: spacing.sm }}>
        {[0, 1].map((i) => (
          <Card key={i} style={{ gap: spacing.xs }}>
            <Skeleton width="60%" height={18} />
            <Skeleton width="35%" height={14} />
          </Card>
        ))}
      </View>
    );
  }
  if (error) {
    return <Text color="muted">We could not load the latest calls. Pull down to try again.</Text>;
  }
  if (calls.length === 0) {
    return <Text color="muted">No calls published yet.</Text>;
  }
  return (
    <View style={{ gap: spacing.sm }}>
      {calls.map((call) => (
        <LockedCallCard key={call._id} call={call} />
      ))}
    </View>
  );
}

function LockedCallCard({ call }: { call: LandingCall }) {
  const { spacing } = useTheme();
  const price = Number(call.unlockPrice);
  const free = !Number.isFinite(price) || price <= 0;
  return (
    <Card
      onPress={() => router.push(`/calls/${call._id}` as Href)}
      accessibilityLabel={`${call.title}, ${free ? 'free' : `unlock for ${formatRupees(price)}`}`}
      style={{ gap: spacing.sm }}
    >
      <View style={[styles.rowBetween, { gap: spacing.sm }]}>
        <Text variant="bodyMedium" numberOfLines={2} style={styles.flex}>
          {call.title}
        </Text>
        <Icon name={free ? 'lock-open-outline' : 'lock-closed-outline'} size={18} color="muted" />
      </View>
      <View style={styles.rowBetween}>
        <Text variant="small" color="muted">
          {formatDayLabel(call.createdAt)}, {formatTime(call.createdAt)}
        </Text>
        <Text variant="bodyMedium" color="primary">
          {free ? 'Free' : `Unlock for ${formatRupees(price)}`}
        </Text>
      </View>
    </Card>
  );
}

function Vision() {
  const { spacing, colors, radius } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      <Text>{VISION.body}</Text>
      <View
        style={{
          borderLeftWidth: 3,
          borderLeftColor: colors.gold,
          paddingLeft: spacing.md,
          gap: spacing.xs,
          borderRadius: radius.sm / 4,
        }}
      >
        <Text variant="lead" style={{ fontStyle: 'italic' }}>
          “{VISION.quote}”
        </Text>
        <Label>— Rajesh Kumar Sodhani</Label>
      </View>
      <View style={[styles.wrap, { gap: spacing.xs }]}>
        {VISION.badges.map((b) => (
          <View key={b.label} style={[styles.row, { gap: spacing.xxs }]}>
            <Icon name={b.icon} size={16} color="muted" />
            <Text variant="small" color="muted">
              {b.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function PlanGroupCard({ title, features, badge }: { title: string; features: string[]; badge?: string }) {
  const { spacing } = useTheme();
  return (
    <Card style={{ gap: spacing.sm }}>
      <View style={[styles.rowBetween, { gap: spacing.sm }]}>
        <Heading variant="section" style={styles.flex}>
          {title}
        </Heading>
        {badge ? <Badge label={badge} tone="info" /> : null}
      </View>
      <View style={{ gap: spacing.xxs }}>
        {features.map((f) => (
          <View key={f} style={[styles.row, { gap: spacing.xs, alignItems: 'flex-start' }]}>
            <Text color="gold">✦</Text>
            <Text style={styles.flex}>{f}</Text>
          </View>
        ))}
      </View>
      <Button
        title="View Plan"
        variant="secondary"
        arrow
        fullWidth
        onPress={() => router.push('/plans' as Href)}
      />
    </Card>
  );
}

function Contact() {
  const { spacing, colors, radius } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      <Card style={{ gap: spacing.xs }}>
        <ContactRow
          icon="mail-outline"
          label={CONTACT.email}
          onPress={() => void Linking.openURL(`mailto:${CONTACT.email}`)}
        />
        <ContactRow
          icon="call-outline"
          label={CONTACT.phone}
          onPress={() => void Linking.openURL(CONTACT.phoneHref)}
        />
      </Card>
      <View style={[styles.row, { gap: spacing.sm, justifyContent: 'center' }]}>
        {SOCIAL_LINKS.map((s) => (
          <Pressable
            key={s.label}
            accessibilityRole="link"
            accessibilityLabel={s.label}
            onPress={() => void openLink(s.url)}
            style={({ pressed }) => [
              styles.social,
              {
                borderColor: colors.border,
                backgroundColor: pressed ? colors.accentTint : colors.surface,
                borderRadius: radius.pill,
              },
            ]}
          >
            <Icon name={s.icon} size={20} color="ink" />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function ContactRow({
  icon,
  label,
  onPress,
}: {
  icon: 'mail-outline' | 'call-outline';
  label: string;
  onPress: () => void;
}) {
  const { spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={[styles.row, { gap: spacing.sm, minHeight: 44 }]}
    >
      <Icon name={icon} size={20} color="primary" />
      <Text style={styles.flex}>{label}</Text>
      <Icon name="arrow-forward" size={18} color="muted" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  gridItem: { flexBasis: '47%', flexGrow: 1 },
  social: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
