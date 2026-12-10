import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Card, EmptyState, Header, Heading, Label, Screen, SebiLine, Text } from '@/components/ui';
import { CONTACT } from '@/features/home/content';
import { openLink } from '@/lib/links';
import { useTheme } from '@/theme';

const TITLES: Record<string, string> = {
  'annexure-a': 'Annexure A',
  'annexure-b': 'Annexure B',
  'annexure-c': 'Annexure C',
  'audit-report': 'Audit Report',
};

/** Audit status as published in the old app (confirm it is current, B10). */
const AUDIT_ROWS = [
  { year: '2024-25', completed: 'Yes', adverse: 'Yes' },
  { year: '2025-26', completed: 'Yes', adverse: 'No' },
];

/**
 * T3.8.7 Legal documents (flows §11.4). The old app's Annexure pages only held placeholder text,
 * so they show a notice until the client sends the final copy (B10).
 */
export default function LegalScreen() {
  const { doc = '' } = useLocalSearchParams<{ doc: string }>();
  const { spacing } = useTheme();
  const title = TITLES[doc] ?? 'Document';

  return (
    <Screen edges={['bottom']} header={<Header title={title} back />} contentStyle={{ gap: spacing.lg }}>
      <View style={{ gap: spacing.xs }}>
        <Label>{doc === 'audit-report' ? 'Compliance audit' : 'Statutory disclosure'}</Label>
        <Heading variant="title">{title}</Heading>
      </View>
      {doc === 'audit-report' ? (
        <AuditReport />
      ) : (
        <Card padded={false}>
          <EmptyState
            icon="document-text-outline"
            title="Being updated"
            message={`The ${title} text is being finalised. For a copy, write to ${CONTACT.email}.`}
          />
        </Card>
      )}
      <SebiLine />
    </Screen>
  );
}

function AuditReport() {
  const { colors, spacing } = useTheme();
  const cell = { paddingVertical: spacing.sm, paddingHorizontal: spacing.xs };
  return (
    <View style={{ gap: spacing.md }}>
      <Card padded={false}>
        <View
          style={[styles.row, { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border }]}
        >
          <Text variant="label" color="muted" style={[styles.c1, cell]}>
            Year
          </Text>
          <Text variant="label" color="muted" style={[styles.c2, cell]}>
            Audit done
          </Text>
          <Text variant="label" color="muted" style={[styles.c2, cell]}>
            Adverse comments
          </Text>
        </View>
        {AUDIT_ROWS.map((r) => (
          <View key={r.year} style={styles.row}>
            <Text variant="number" style={[styles.c1, cell]}>
              {r.year}
            </Text>
            <Text style={[styles.c2, cell]}>{r.completed}</Text>
            <Text style={[styles.c2, cell]}>{r.adverse}</Text>
          </View>
        ))}
      </Card>
      <Text color="muted">You can request the full audit report by email.</Text>
      <Button
        title="Request Report"
        icon="mail-outline"
        variant="secondary"
        fullWidth
        onPress={() =>
          void openLink(
            `mailto:${CONTACT.email}?subject=${encodeURIComponent('Request for Audit Report')}&body=${encodeURIComponent(
              'Hello,\n\nI would like to request the latest audit report.\n',
            )}`,
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  c1: { flex: 1 },
  c2: { flex: 1.2 },
});
