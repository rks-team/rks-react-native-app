import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useMutation } from '@tanstack/react-query';
import { type Href, router } from 'expo-router';
import { BottomTabBarHeightContext } from 'expo-router/tabs';
import { useContext, useRef, useState } from 'react';
import { ActivityIndicator, TextInput as RNTextInput, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { adminApi } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import { IconButton, Sheet, toast, useIsOffline } from '@/components/ui';
import { invalidateAdminCalls } from '@/features/admin/adminCache';
import { MenuGroup, MenuRow } from '@/features/profile/MenuRow';
import { useTheme } from '@/theme';

const SEND_SIZE = 44;

/**
 * Admin composer under the Post Call feed (client request 2026-12-15, same as the 1.19 app):
 * "+" asks Post Call (call form) or Message with files (client request 2026-12-16); the text box sends a plain update (`type: MESSAGE`, price 0)
 * to every user's Calls feed.
 */
export function MessageComposer({ onSent }: { onSent?: () => void }) {
  const { colors, radius, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  // Above the admin tab bar, the tab bar already covers the system bottom inset.
  const inTabs = !!useContext(BottomTabBarHeightContext);
  const offline = useIsOffline();
  const [text, setText] = useState('');
  const newSheet = useRef<BottomSheetModal>(null);
  const open = (href: string) => {
    newSheet.current?.dismiss();
    router.push(href as Href);
  };

  const send = useMutation({
    mutationFn: (title: string) =>
      adminApi.createCall({ type: 'MESSAGE', title, price: 0, rationale: '', additionalComments: '' }, []),
    onSuccess: () => {
      setText('');
      invalidateAdminCalls();
      toast.success('Message sent.');
      onSent?.();
    },
    onError: (e) => toast.error(toApiError(e).message),
  });

  const message = text.trim();
  const canSend = !!message && !send.isPending && !offline;

  return (
    <>
      <View
        style={[
          styles.bar,
          {
            borderColor: colors.border,
            backgroundColor: colors.surface,
            paddingHorizontal: spacing.sm,
            paddingTop: spacing.sm,
            paddingBottom: spacing.sm + (inTabs ? 0 : insets.bottom),
            gap: spacing.sm,
          },
        ]}
      >
        <IconButton
          icon="add"
          accessibilityLabel="Post a call or send files"
          size={SEND_SIZE}
          onPress={() => newSheet.current?.present()}
        />
        <RNTextInput
          value={text}
          onChangeText={setText}
          placeholder="Type a message..."
          placeholderTextColor={colors.muted}
          multiline
          editable={!send.isPending}
          accessibilityLabel="Message to all users"
          style={[
            typography.body,
            styles.input,
            {
              color: colors.ink,
              borderColor: colors.border,
              borderRadius: radius.button,
              paddingHorizontal: spacing.md,
              paddingTop: spacing.sm,
              paddingBottom: spacing.sm,
              backgroundColor: colors.background,
            },
          ]}
        />
        {send.isPending ? (
          <View
            accessibilityLabel="Sending"
            style={[styles.sending, { backgroundColor: colors.buttonPrimaryBg }]}
          >
            <ActivityIndicator color={colors.buttonPrimaryText} />
          </View>
        ) : (
          <IconButton
            icon="send"
            variant="filled"
            accessibilityLabel="Send message"
            size={SEND_SIZE}
            disabled={!canSend}
            onPress={() => send.mutate(message)}
          />
        )}
      </View>
      <Sheet ref={newSheet} title="New">
        <MenuGroup>
          <MenuRow icon="pulse-outline" label="Post Call" onPress={() => open('/admin/call-form')} />
          <MenuRow
            icon="attach-outline"
            label="Message with files"
            detail="Image, PDF or Word"
            onPress={() => open('/admin/call-form?kind=message')}
          />
        </MenuGroup>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-end', borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, minHeight: SEND_SIZE, maxHeight: 128, textAlignVertical: 'center' },
  sending: {
    width: SEND_SIZE,
    height: SEND_SIZE,
    borderRadius: SEND_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
