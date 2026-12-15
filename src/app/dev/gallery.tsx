import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { Redirect } from 'expo-router';
import { type ReactNode, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Arch,
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  Divider,
  EmptyState,
  ErrorState,
  Header,
  Heading,
  IconButton,
  InfoRow,
  Label,
  Logo,
  OfflineBanner,
  DatePickerField,
  OTPInput,
  PasswordInput,
  Pill,
  Screen,
  SebiLine,
  SectionHeader,
  SegmentedControl,
  Sheet,
  SkeletonCard,
  Switch,
  TabBar,
  Text,
  TextInput,
  Ticker,
  toast,
} from '@/components/ui';
import type { ThemePreference } from '@/store/themeStore';
import { useTheme } from '@/theme';

/** T1.2.10: dev-only gallery of every design-system component, for review in both themes. */
export default function GalleryScreen() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Gallery />;
}

function Gallery() {
  const { preference, setPreference, spacing } = useTheme();
  const sheetRef = useRef<BottomSheetModal>(null);
  const [dob, setDob] = useState('');
  const [dialog, setDialog] = useState(false);
  const [otp, setOtp] = useState('12');
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('monthly');
  const [push, setPush] = useState(true);
  const [terms, setTerms] = useState(false);
  const [filter, setFilter] = useState('all');
  const [tab, setTab] = useState('calls');

  return (
    <Screen
      header={
        <Header
          title="Component Gallery"
          right={
            <IconButton
              icon="color-palette-outline"
              accessibilityLabel="Cycle theme"
              size={40}
              onPress={() => setPreference(preference === 'dark' ? 'light' : 'dark')}
            />
          }
        />
      }
    >
      <SegmentedControl<ThemePreference>
        fullWidth
        value={preference}
        onChange={setPreference}
        options={[
          { value: 'system', label: 'System' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
      />

      <Section title="Typography" index="/01">
        <Heading variant="display" phrase="Bharat">
          Financial Doctor of
        </Heading>
        <Heading phrase="clarity" after=" every morning.">
          Research-first calls, with
        </Heading>
        <Heading variant="section">Section title</Heading>
        <Text variant="lead">Lead paragraph. 36+ years in Indian capital markets.</Text>
        <Text>Body text. Short sentences, concrete nouns.</Text>
        <Text variant="small" color="muted">
          Small secondary text for captions and hints.
        </Text>
        <Label>/02 · Status label</Label>
        <Text variant="number" color="primary">
          ₹ 24,580.50 · 1,23,456
        </Text>
      </Section>

      <Section title="Buttons" index="/02">
        <Button title="Unlock Call" arrow fullWidth onPress={() => toast.success('Call unlocked.')} />
        <Button title="View Plans" variant="secondary" fullWidth icon="layers-outline" />
        <View style={[styles.row, { gap: spacing.xs }]}>
          <Button title="Ghost" variant="ghost" size="sm" />
          <Button title="Delete" variant="destructive" size="sm" />
          <Button title="Loading" loading size="sm" />
          <Button title="Disabled" disabled size="sm" />
        </View>
        <View style={[styles.row, { gap: spacing.xs }]}>
          <IconButton icon="notifications-outline" accessibilityLabel="Notifications" />
          <IconButton icon="search" accessibilityLabel="Search" variant="plain" />
          <IconButton icon="add" accessibilityLabel="Add" variant="filled" />
        </View>
      </Section>

      <Section title="Cards, pills, badges" index="/03">
        <View style={[styles.row, { gap: spacing.xs }]}>
          {['all', 'calls', 'messages'].map((f) => (
            <Pill
              key={f}
              label={f[0]!.toUpperCase() + f.slice(1)}
              selected={filter === f}
              onPress={() => setFilter(f)}
            />
          ))}
        </View>
        <Card style={{ gap: spacing.xs }}>
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <Label>NIFTY · OPTION CALL</Label>
            <Badge label="Active" tone="info" />
          </View>
          <Heading variant="section">NIFTY 24500 CE</Heading>
          <Divider spacing={spacing.xxs} />
          <InfoRow label="Entry" value="₹ 142.00" />
          <InfoRow label="Target" value="₹ 180.00" valueColor="successText" />
          <InfoRow label="Stop-loss" value="₹ 120.00" valueColor="error" />
        </Card>
        <View style={[styles.row, { gap: spacing.xs }]}>
          <Badge label="Neutral" />
          <Badge label="Target hit" tone="success" />
          <Badge label="SL hit" tone="error" />
          <Badge label="Notice" tone="notice" />
        </View>
        <Card tone="notice">
          <Text>Notice panel on goldSoft for important information.</Text>
        </Card>
        <Card tone="info">
          <Text>Info panel on accent tint.</Text>
        </Card>
      </Section>

      <Section title="Inputs" index="/04">
        <TextInput
          label="Email"
          placeholder="you@example.com"
          leftIcon="mail-outline"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <PasswordInput label="Password" placeholder="At least 8 characters" />
        <DatePickerField label="Date of birth" value={dob} onChange={setDob} />
        <TextInput
          label="Phone"
          placeholder="10-digit mobile"
          error="Enter a valid 10-digit number."
          keyboardType="phone-pad"
        />
        <TextInput
          label="PAN"
          value="ABCDE1234F"
          editable={false}
          hint="Contact support to change your PAN."
        />
        <OTPInput value={otp} onChange={setOtp} autoFocus={false} />
        <SegmentedControl
          value={billing}
          onChange={setBilling}
          options={[
            { value: 'monthly', label: 'Monthly' },
            { value: 'yearly', label: 'Yearly' },
          ]}
        />
        <Switch
          label="Push notifications"
          description="New calls and replies"
          value={push}
          onChange={setPush}
        />
        <Checkbox label="I accept the terms and the risk disclosure" value={terms} onChange={setTerms} />
      </Section>

      <Section title="Overlays" index="/05">
        <View style={[styles.row, { gap: spacing.xs }]}>
          <Button
            title="Open Sheet"
            variant="secondary"
            size="sm"
            onPress={() => sheetRef.current?.present()}
          />
          <Button title="Confirm Dialog" variant="secondary" size="sm" onPress={() => setDialog(true)} />
        </View>
        <View style={[styles.row, { gap: spacing.xs }]}>
          <Button title="Info Toast" variant="ghost" size="sm" onPress={() => toast.info('Plans updated.')} />
          <Button
            title="Error Toast"
            variant="ghost"
            size="sm"
            onPress={() => toast.error('Payment could not be verified.')}
          />
        </View>
      </Section>

      <Section title="States" index="/06">
        <SkeletonCard />
        <Card padded={false}>
          <EmptyState
            title="No calls yet today"
            message="New calls appear here as soon as they are published."
          />
        </Card>
        <Card padded={false}>
          <ErrorState onAction={() => toast.info('Retrying.')} />
        </Card>
        <OfflineBanner forceVisible />
      </Section>

      <Section title="Brand" index="/07">
        <View style={styles.center}>
          <Logo size={96} />
        </View>
        <SebiLine />
        <Ticker />
        <Arch width={200}>
          <Text variant="small" color="muted" style={{ marginBottom: spacing.xxl }}>
            Portrait (B08)
          </Text>
        </Arch>
      </Section>

      <Section title="Tab bar" index="/08">
        <Card padded={false} style={{ overflow: 'hidden' }}>
          <TabBar
            activeKey={tab}
            onPress={setTab}
            items={[
              { key: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
              { key: 'calls', label: 'Calls', icon: 'pulse-outline', activeIcon: 'pulse', badge: 3 },
              { key: 'plans', label: 'Plans', icon: 'layers-outline', activeIcon: 'layers' },
              { key: 'profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
            ]}
          />
        </Card>
      </Section>

      <Sheet ref={sheetRef} title="Complete your KYC">
        <Text color="muted">We need your PAN before you can unlock calls. This is a SEBI requirement.</Text>
        <TextInput label="PAN" placeholder="ABCDE1234F" autoCapitalize="characters" />
        <Button title="Save And Continue" fullWidth onPress={() => sheetRef.current?.dismiss()} />
      </Sheet>

      <ConfirmDialog
        visible={dialog}
        title="Log out?"
        message="You will need to sign in again to see your calls."
        confirmLabel="Log Out"
        destructive
        onCancel={() => setDialog(false)}
        onConfirm={() => {
          setDialog(false);
          toast.info('Logged out.');
        }}
      />
    </Screen>
  );
}

function Section({ title, index, children }: { title: string; index: string; children: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
      <SectionHeader title={title} index={index} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  center: { alignItems: 'center' },
});
