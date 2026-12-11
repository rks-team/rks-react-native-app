import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetView,
} from '@gorhom/bottom-sheet';
import {
  forwardRef,
  type ReactNode,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { BackHandler, Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { useTheme } from '@/theme';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Heading, Text } from './Text';

/* ───────────────────────── Bottom sheet ───────────────────────── */

type SheetProps = {
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
};

/**
 * Brand bottom sheet (replaces web dialogs). Content-sized.
 * Open with `ref.current?.present()`, close with `ref.current?.dismiss()`.
 * Android back closes the sheet first (T2.3.5).
 */
export const Sheet = forwardRef<BottomSheetModal, SheetProps>(function Sheet(
  { title, children, onDismiss },
  ref,
) {
  const { colors, radius, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const innerRef = useRef<BottomSheetModal>(null);
  useImperativeHandle(ref, () => innerRef.current as BottomSheetModal);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      innerRef.current?.dismiss();
      return true;
    });
    return () => sub.remove();
  }, [open]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={1}
        style={[props.style, { backgroundColor: colors.overlay }]}
      />
    ),
    [colors.overlay],
  );
  return (
    <BottomSheetModal
      ref={innerRef}
      onChange={(index) => setOpen(index >= 0)}
      onDismiss={() => {
        setOpen(false);
        onDismiss?.();
      }}
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: colors.surface, borderRadius: radius.sheet }}
      handleIndicatorStyle={{ backgroundColor: colors.border, width: 40 }}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      <BottomSheetView
        style={{
          paddingHorizontal: spacing.screen,
          paddingBottom: insets.bottom + spacing.lg,
          gap: spacing.md,
        }}
      >
        {title ? <Heading variant="section">{title}</Heading> : null}
        {children}
      </BottomSheetView>
    </BottomSheetModal>
  );
});

/* ───────────────────────── Confirm dialog ───────────────────────── */

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Centered confirm dialog for irreversible actions (logout, delete account, delete call). */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <Pressable
        accessibilityLabel="Close dialog"
        style={[styles.backdrop, { backgroundColor: colors.overlay, padding: spacing.xl }]}
        onPress={loading ? undefined : onCancel}
      >
        <Pressable
          accessibilityViewIsModal
          style={[
            styles.dialog,
            {
              backgroundColor: colors.surface,
              borderRadius: radius.sheet,
              borderWidth: 1,
              borderColor: colors.border,
              padding: spacing.xl,
              gap: spacing.md,
            },
          ]}
        >
          <Heading variant="section">{title}</Heading>
          {message ? <Text color="muted">{message}</Text> : null}
          <View style={[styles.dialogActions, { gap: spacing.xs, marginTop: spacing.xs }]}>
            <Button title={cancelLabel} variant="secondary" size="sm" onPress={onCancel} disabled={loading} />
            <Button
              title={confirmLabel}
              variant={destructive ? 'destructive' : 'primary'}
              size="sm"
              onPress={onConfirm}
              loading={loading}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/* ───────────────────────── Toast ───────────────────────── */

type ToastKind = 'info' | 'success' | 'error';
type ToastAction = { label: string; onPress: () => void };
type ToastItem = { id: number; kind: ToastKind; message: string; action?: ToastAction };

const useToastStore = create<{
  current: ToastItem | null;
  show: (kind: ToastKind, message: string, action?: ToastAction) => void;
  hide: () => void;
}>((set) => ({
  current: null,
  show: (kind, message, action) => set({ current: { id: Date.now(), kind, message, action } }),
  hide: () => set({ current: null }),
}));

/** Show a brief message. Copy rules (guide §6.6): short, calm, no exclamation marks. */
export const toast = {
  info: (message: string, action?: ToastAction) => useToastStore.getState().show('info', message, action),
  success: (message: string) => useToastStore.getState().show('success', message),
  error: (message: string) => useToastStore.getState().show('error', message),
};

const TOAST_MS = 3500;

/** Mount once near the root. */
export function ToastHost() {
  const { colors, radius, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const current = useToastStore((s) => s.current);
  const hide = useToastStore((s) => s.hide);

  useEffect(() => {
    if (!current) return;
    const t = setTimeout(hide, current.action ? TOAST_MS * 2 : TOAST_MS);
    return () => clearTimeout(t);
  }, [current, hide]);

  if (!current) return null;
  const icon: IconName =
    current.kind === 'success'
      ? 'checkmark-circle'
      : current.kind === 'error'
        ? 'alert-circle'
        : 'information-circle';
  const iconColor =
    current.kind === 'success' ? colors.success : current.kind === 'error' ? colors.error : colors.primary;

  return (
    <View
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, styles.toastLayer, { paddingBottom: insets.bottom + spacing.xl }]}
    >
      <Animated.View key={current.id} entering={FadeInDown.duration(200)} exiting={FadeOutDown.duration(150)}>
        <Pressable
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          onPress={hide}
          style={[
            styles.toast,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.button,
              padding: spacing.md,
              gap: spacing.sm,
              marginHorizontal: spacing.screen,
            },
          ]}
        >
          <Icon name={icon} size={20} rawColor={iconColor} />
          <Text variant="small" style={styles.flex}>
            {current.message}
          </Text>
          {current.action ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => {
                const { onPress } = current.action!;
                hide();
                onPress();
              }}
            >
              <Text variant="button" color="primary">
                {current.action.label}
              </Text>
            </Pressable>
          ) : null}
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center' },
  dialog: { width: '100%', maxWidth: 420, alignSelf: 'center' },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap' },
  toastLayer: { justifyContent: 'flex-end' },
  toast: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  flex: { flex: 1 },
});
