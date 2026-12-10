import { Image } from 'expo-image';
import { useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Attachment } from '@/api/types';
import { Icon, IconButton, Text, toast } from '@/components/ui';
import { logger } from '@/lib/logger';
import { mediaUrl } from '@/lib/media';
import { useTheme } from '@/theme';
import { darkColors } from '@/theme/colors';

import { ATTACHMENT_ICON, attachmentKind } from './callUtils';

/**
 * T3.3.3 Attachments: images open in the in-app viewer; PDF/DOC open in the phone's own viewer
 * (an in-app PDF viewer needs a native module, added with the e-sign WebView in T3.6).
 */
export function AttachmentList({
  attachments,
  compact = false,
}: {
  attachments: Attachment[];
  compact?: boolean;
}) {
  const { colors, radius, spacing } = useTheme();
  const [viewing, setViewing] = useState<{ uri: string; name: string } | null>(null);
  if (!attachments.length) return null;

  async function open(a: Attachment) {
    const uri = mediaUrl(a.filePath);
    if (!uri) return;
    if (attachmentKind(a) === 'image') {
      setViewing({ uri, name: a.fileName });
      return;
    }
    try {
      await Linking.openURL(uri);
    } catch (e) {
      logger.debug('attachments', 'could not open file', e);
      toast.error('No app on this phone can open this file.');
    }
  }

  return (
    <View style={{ gap: spacing.xs }}>
      {attachments.map((a, i) => {
        const kind = attachmentKind(a);
        return (
          <Pressable
            key={`${a.filePath}-${i}`}
            accessibilityRole="button"
            accessibilityLabel={`Open attachment ${a.fileName}`}
            onPress={() => void open(a)}
            style={({ pressed }) => [
              styles.row,
              {
                gap: spacing.sm,
                padding: compact ? spacing.xs : spacing.sm,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: pressed ? colors.accentTint : colors.background,
              },
            ]}
          >
            <Icon name={ATTACHMENT_ICON[kind]} size={20} color="primary" />
            <Text variant="small" numberOfLines={1} style={styles.flex}>
              {a.fileName || 'Attachment'}
            </Text>
            <Icon name={kind === 'image' ? 'expand-outline' : 'open-outline'} size={16} color="muted" />
          </Pressable>
        );
      })}
      <ImageViewer image={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

function ImageViewer({
  image,
  onClose,
}: {
  image: { uri: string; name: string } | null;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { spacing } = useTheme();
  return (
    <Modal visible={!!image} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.viewer, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={[styles.viewerHeader, { paddingHorizontal: spacing.md, gap: spacing.sm }]}>
          <Text variant="small" numberOfLines={1} style={[styles.flex, styles.viewerText]}>
            {image?.name}
          </Text>
          <IconButton icon="close" accessibilityLabel="Close image" onPress={onClose} size={40} />
        </View>
        {image ? (
          <Image
            source={{ uri: image.uri }}
            style={styles.flex}
            contentFit="contain"
            accessibilityLabel={image.name}
            transition={150}
          />
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  // The viewer is always dark, like the system photo viewer.
  viewer: { flex: 1, backgroundColor: darkColors.background },
  viewerHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  viewerText: { color: darkColors.ink },
});
