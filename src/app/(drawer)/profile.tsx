import * as Application from 'expo-application';
import { type Href, router } from 'expo-router';
import * as Updates from 'expo-updates';
import { Linking, View } from 'react-native';

import {
  Badge,
  Button,
  Card,
  EmptyState,
  Heading,
  Label,
  Screen,
  SebiLine,
  SegmentedControl,
  Text,
} from '@/components/ui';
import { useSignOut } from '@/features/auth/useSignOut';
import { PRIVACY_POLICY_URL } from '@/features/home/content';
import { MenuGroup, MenuRow } from '@/features/profile/MenuRow';
import { VERIFICATION_ROUTE, verificationStatus } from '@/features/purchase/usePurchaseGate';
import { openLink } from '@/lib/links';
import { useIsSignedIn, useUser } from '@/store/sessionStore';
import { type ThemePreference, useThemeStore } from '@/store/themeStore';
import { useTheme } from '@/theme';
import { visibleEmail } from '@/features/auth/appleEmail';

/** Short code of the OTA update in use; empty when the app runs the code it was built with. */
const OTA_LABEL =
  Updates.isEnabled && !Updates.isEmbeddedLaunch && Updates.updateId
    ? ` · update ${Updates.updateId.slice(0, 8)}`
    : '';

/** T3.8.1 Profile (flows §11). */
export default function ProfileScreen() {
  const { spacing } = useTheme();
  const signedIn = useIsSignedIn();
  const user = useUser();
  const signOut = useSignOut();
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);

  const isAdmin = user?.role === 'admin';
  // Google and Apple accounts have no password, and their email is their sign-in identity.
  const isGoogle = user?.provider === 'google' || user?.provider === 'apple';
  const verified = verificationStatus(user).verified;
  const go = (href: string) => () => router.push(href as Href);

  return (
    <Screen edges={['bottom']} contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxxl }}>
      {signedIn && user ? (
        <View style={{ gap: spacing.xxs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Heading variant="title" style={{ flexShrink: 1 }}>
              {user.name}
            </Heading>
            {isAdmin ? <Badge label="Admin" tone="info" /> : null}
          </View>
          {visibleEmail(user) ? <Text color="muted">{visibleEmail(user)}</Text> : null}
          {user.mobileNumber ? (
            <Text color="muted">+91 {user.mobileNumber.replace(/\D/g, '').slice(-10)}</Text>
          ) : null}
        </View>
      ) : (
        <Card padded={false}>
          <EmptyState
            icon="person-circle-outline"
            title="You're browsing as a guest"
            message="Sign in to see your memberships and account."
            actionLabel="Sign In"
            onAction={go('/sign-in')}
          />
        </Card>
      )}

      {/*
        "Verified investor" card hidden from the UI for now. The functionality works fine
        (verification status, the Verified badge); only this card's UI is commented out.
        To restore it, put this block back in place of the unverified-only row below:

      {signedIn && !isAdmin ? (
        <MenuGroup>
          <MenuRow
            icon={verified ? 'shield-checkmark' : 'shield-outline'}
            label={verified ? 'Verified investor' : 'Complete verification'}
            detail={
              verified
                ? 'PAN, date of birth and agreement are done'
                : 'Needed once before your first purchase'
            }
            onPress={verified ? undefined : go(VERIFICATION_ROUTE as string)}
            trailing={verified ? <Badge label="Verified" tone="success" /> : undefined}
          />
        </MenuGroup>
      ) : null}
      */}
      {signedIn && !isAdmin && !verified ? (
        <MenuGroup>
          <MenuRow
            icon="shield-outline"
            label="Complete verification"
            detail="Needed once before your first purchase"
            onPress={go(VERIFICATION_ROUTE as string)}
          />
        </MenuGroup>
      ) : null}

      {signedIn ? (
        <View style={{ gap: spacing.xs }}>
          <Label>Account</Label>
          <MenuGroup>
            {!isAdmin ? (
              <MenuRow icon="layers-outline" label="My Memberships" onPress={go('/memberships')} />
            ) : null}
            {!isGoogle ? (
              <MenuRow icon="mail-outline" label="Change Email" onPress={go('/account/change-email')} />
            ) : null}
            {/* T8.7.9: Apple accounts whose Apple ID shared no email (phone-only) */}
            {!user?.email ? (
              <MenuRow
                icon="mail-outline"
                label="Add Email"
                detail="Needed for payment invoices"
                onPress={go('/account/add-email')}
              />
            ) : null}
            <MenuRow icon="call-outline" label="Change Phone" onPress={go('/account/change-phone')} />
            {!isGoogle ? (
              <MenuRow icon="key-outline" label="Change Password" onPress={go('/account/change-password')} />
            ) : null}
          </MenuGroup>
        </View>
      ) : null}

      <View style={{ gap: spacing.xs }}>
        <Label>Settings</Label>
        <Card style={{ gap: spacing.sm }}>
          <Text>Appearance</Text>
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
        </Card>
        <MenuGroup>
          <MenuRow
            icon="notifications-outline"
            label="Notifications"
            detail="Manage in your phone's settings"
            onPress={() => void Linking.openSettings()}
          />
        </MenuGroup>
      </View>

      <View style={{ gap: spacing.xs }}>
        <Label>Support</Label>
        <MenuGroup>
          <MenuRow icon="help-buoy-outline" label="Contact & Support" onPress={go('/support')} />
          <MenuRow
            icon="document-text-outline"
            label="Privacy Policy"
            onPress={() => void openLink(PRIVACY_POLICY_URL)}
          />
        </MenuGroup>
      </View>

      {signedIn ? (
        <View style={{ gap: spacing.sm }}>
          <Button
            title="Sign Out"
            variant="secondary"
            icon="log-out-outline"
            fullWidth
            onPress={signOut.ask}
          />
          {!isAdmin ? (
            <Button title="Delete Account" variant="ghost" fullWidth onPress={go('/account/delete')} />
          ) : null}
        </View>
      ) : null}

      <View style={{ gap: spacing.xs, alignItems: 'center' }}>
        <Text variant="small" color="muted">
          Version {Application.nativeApplicationVersion ?? '—'} ({Application.nativeBuildVersion ?? '—'})
          {OTA_LABEL}
        </Text>
        <SebiLine />
      </View>
      {signOut.dialog}
    </Screen>
  );
}
