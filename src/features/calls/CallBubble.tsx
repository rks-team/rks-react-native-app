import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { DailyCall } from '@/api/types';
import { Badge, Button, Icon, Label, Text } from '@/components/ui';
import { formatDayLabel, formatRupees, formatTime } from '@/lib/format';
import { useTheme } from '@/theme';

import { AttachmentList } from './Attachments';
import { isFree, unlockLabel } from './callUtils';

type Props = {
  call: DailyCall;
  highlighted?: boolean;
  onOpen: (id: string) => void;
  onUnlock: (id: string) => void;
  onJump: (id: string) => void;
};

/** One item in the calls feed (flows §6.1): locked call, unlocked call, or reply/update message. */
export const CallBubble = memo(function CallBubble({ call, highlighted, onOpen, onUnlock, onJump }: Props) {
  const { colors, radius, spacing } = useTheme();
  const id = call.id ?? call._id ?? '';
  const isMessage = call.type === 'MESSAGE';
  const locked = !call.isUnlocked;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${isMessage ? 'Update' : 'Call'}: ${call.title}${locked ? ', locked' : ''}. Open details.`}
      onPress={() => onOpen(id)}
      style={({ pressed }) => [
        styles.bubble,
        {
          backgroundColor: highlighted ? colors.accentTint : colors.surface,
          borderColor: highlighted ? colors.primary : colors.border,
          borderRadius: radius.card,
          borderTopLeftRadius: radius.sm / 2,
          padding: spacing.md,
          gap: spacing.sm,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      {call.replyTo ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`In reply to ${call.replyTo.title}. Jump to it.`}
          onPress={() => onJump(call.replyTo!.id)}
          hitSlop={4}
          style={{
            borderLeftWidth: 3,
            borderLeftColor: colors.primary,
            backgroundColor: colors.accentTint,
            borderRadius: radius.sm,
            paddingVertical: spacing.xxs,
            paddingHorizontal: spacing.sm,
          }}
        >
          <Text variant="small" color="primary" numberOfLines={1}>
            {call.replyTo.title}
          </Text>
        </Pressable>
      ) : null}

      <View style={[styles.row, { gap: spacing.xs }]}>
        <Label>{isMessage ? 'Update' : 'Call'}</Label>
        {!isMessage && call.isUnlocked && call.purchaseCount === undefined ? (
          <Badge label={call.isPurchased && !isFree(call) ? 'Purchased' : 'Free'} tone="success" />
        ) : null}
        <View style={styles.flex} />
        {locked ? <Icon name="lock-closed-outline" size={16} color="muted" /> : null}
      </View>

      <Text variant="bodyMedium">{call.title}</Text>

      {!locked && call.rationale ? (
        <Text color="muted" numberOfLines={4}>
          {call.rationale}
        </Text>
      ) : null}

      {!locked && call.attachments.length ? <AttachmentList attachments={call.attachments} compact /> : null}

      {locked ? (
        <Button title={unlockLabel(call)} size="sm" icon="lock-open-outline" onPress={() => onUnlock(id)} />
      ) : null}

      {call.purchaseCount !== undefined && !isMessage ? (
        <Text variant="small" color="muted">
          {isFree(call) ? 'Free' : `₹${call.price}`} · {call.purchaseCount} bought ·{' '}
          {formatRupees(call.totalRevenue ?? 0)}
        </Text>
      ) : null}
      <Text variant="small" color="muted" align="right">
        {formatTime(call.publishedAt)}
      </Text>
    </Pressable>
  );
});

/** Day separator in IST ("Today", "Yesterday", "Tue, 8 Dec"). */
export function DaySeparator({ date }: { date: string }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={[styles.separator, { marginVertical: spacing.sm }]}>
      <View
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.pill,
          paddingHorizontal: spacing.sm,
          paddingVertical: 2,
        }}
      >
        <Text variant="small" color="muted">
          {formatDayLabel(date)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: { borderWidth: 1, maxWidth: '92%', alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  separator: { alignItems: 'center' },
});
