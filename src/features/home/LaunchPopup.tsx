import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { usePathname } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { homeApi, queryKeys } from '@/api/endpoints';
import type { LaunchPopup as Popup } from '@/api/types';
import { Button, Heading, IconButton } from '@/components/ui';
import { openLink } from '@/lib/links';
import { mediaUrl } from '@/lib/media';
import { useTheme } from '@/theme';

/** Never on top of a payment, e-sign or a quiz screen; it appears once the user leaves that screen. */
const BLOCKED_PREFIXES = ['/checkout', '/subscribe', '/esign', '/verification', '/live-quiz', '/weekly-quiz'];

function shouldShow(p: Popup | undefined): p is Popup {
  if (!p?.isEnabled || !p.imageUrl || !p.targetUrl) return false;
  if (p.expiresAt && new Date(p.expiresAt).getTime() <= Date.now()) return false;
  return true;
}

/**
 * T3.2.3 App Launch Popup (flows §15, client decision F7): checked on every app open.
 * The query refetches on cold start and whenever the app returns to the foreground (TanStack
 * focusManager, wired in queryClient). Each successful fetch is a new "open"; dismissing hides
 * that fetch only. Mount once in the root layout.
 */
export function LaunchPopupHost() {
  const pathname = usePathname();
  const [dismissedAt, setDismissedAt] = useState(0);
  const { data, dataUpdatedAt } = useQuery({
    queryKey: queryKeys.popup,
    queryFn: homeApi.popup,
    staleTime: 0,
    refetchOnWindowFocus: 'always',
    retry: false,
  });

  const blocked = BLOCKED_PREFIXES.some((p) => pathname.startsWith(p));
  if (blocked || !shouldShow(data) || dataUpdatedAt === dismissedAt) return null;

  const close = () => setDismissedAt(dataUpdatedAt);
  return (
    <PopupCard
      popup={data}
      onClose={close}
      onOpen={() => {
        close();
        void openLink(data.targetUrl);
      }}
    />
  );
}

function PopupCard({ popup, onClose, onOpen }: { popup: Popup; onClose: () => void; onOpen: () => void }) {
  const { colors, radius, spacing } = useTheme();
  const { width, height } = useWindowDimensions();
  const [ratio, setRatio] = useState(4 / 5);
  const cardWidth = Math.min(width - spacing.xl * 2, 420);
  const imageWidth = cardWidth - spacing.md * 2;
  // Keep the whole card on screen: cap the image height.
  const imageHeight = Math.min(imageWidth / ratio, height * 0.55);
  const uri = mediaUrl(popup.imageUrl);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable
        accessibilityLabel="Close"
        onPress={onClose}
        style={[styles.backdrop, { backgroundColor: colors.overlay, padding: spacing.xl }]}
      >
        <Pressable
          accessibilityViewIsModal
          style={{
            width: cardWidth,
            backgroundColor: colors.surface,
            borderRadius: radius.sheet,
            borderWidth: 1,
            borderColor: colors.border,
            padding: spacing.md,
            gap: spacing.md,
          }}
        >
          <View style={styles.closeRow}>
            <IconButton icon="close" accessibilityLabel="Close" size={36} onPress={onClose} />
          </View>
          {uri ? (
            <Pressable
              accessibilityRole="imagebutton"
              accessibilityLabel={popup.title || popup.buttonText}
              onPress={onOpen}
            >
              <Image
                source={{ uri }}
                style={{ width: imageWidth, height: imageHeight, borderRadius: radius.md }}
                contentFit="contain"
                transition={150}
                onLoad={(e) => {
                  const { width: w, height: h } = e.source;
                  if (w && h) setRatio(w / h);
                }}
              />
            </Pressable>
          ) : null}
          {popup.title ? <Heading variant="section">{popup.title}</Heading> : null}
          <Button title={popup.buttonText || 'Learn More'} arrow fullWidth onPress={onOpen} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  closeRow: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: -8 },
});
