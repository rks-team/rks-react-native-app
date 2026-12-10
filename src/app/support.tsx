import { View } from 'react-native';

import { Header, Heading, Label, Screen, SebiLine, Text } from '@/components/ui';
import { CONTACT, SOCIAL_LINKS } from '@/features/home/content';
import { MenuGroup, MenuRow } from '@/features/profile/MenuRow';
import { openLink } from '@/lib/links';
import { useTheme } from '@/theme';

/** T3.8.6 Contact & Support (flows §11.4). Contact details to be confirmed by the client (B10). */
export default function SupportScreen() {
  const { spacing } = useTheme();
  return (
    <Screen
      edges={['bottom']}
      header={<Header title="Contact & Support" back />}
      contentStyle={{ gap: spacing.lg }}
    >
      <View style={{ gap: spacing.xs }}>
        <Heading variant="title" phrase="help">
          We’re here to
        </Heading>
        <Text color="muted">Questions about calls, plans, payments or your account? Write or call us.</Text>
      </View>
      <MenuGroup>
        <MenuRow
          icon="mail-outline"
          label="Email"
          detail={CONTACT.email}
          onPress={() => void openLink(`mailto:${CONTACT.email}`)}
        />
        <MenuRow
          icon="call-outline"
          label="Phone"
          detail={CONTACT.phone}
          onPress={() => void openLink(CONTACT.phoneHref)}
        />
      </MenuGroup>
      <View style={{ gap: spacing.xs }}>
        <Label>Follow</Label>
        <MenuGroup>
          {SOCIAL_LINKS.map((s) => (
            <MenuRow key={s.label} icon={s.icon} label={s.label} onPress={() => void openLink(s.url)} />
          ))}
        </MenuGroup>
      </View>
      <SebiLine />
    </Screen>
  );
}
