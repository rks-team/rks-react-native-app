import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { useTheme } from '@/theme';

import { Button } from './Button';
import { Icon } from './Icon';
import { Heading, Text } from './Text';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ITEM_H = 44;
const VISIBLE = 5;
const PAD = Math.floor(VISIBLE / 2) * ITEM_H;

type Parts = { day: number; month: number; year: number }; // month 1-12

const pad2 = (n: number) => String(n).padStart(2, '0');
const daysIn = (month: number, year: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** "DD/MM/YYYY" → parts, or null. */
function parse(value: string): Parts | null {
  const m = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const p = { day: Number(m[1]), month: Number(m[2]), year: Number(m[3]) };
  if (p.month < 1 || p.month > 12 || p.day < 1 || p.day > daysIn(p.month, p.year)) return null;
  return p;
}

const format = (p: Parts) => `${pad2(p.day)}/${pad2(p.month)}/${p.year}`;

/** One snapping wheel column. */
function Wheel({
  items,
  index,
  onChange,
  label,
  flex = 1,
}: {
  items: string[];
  index: number;
  onChange: (i: number) => void;
  label: string;
  flex?: number;
}) {
  const { colors } = useTheme();
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  // While the wheel is moving, the row under the band; otherwise the selected value.
  const [moving, setMoving] = useState<number | null>(null);
  const current = moving ?? index;

  // Keep the wheel in place when the list or the value changes from outside (e.g. days in a month).
  useEffect(() => {
    ref.current?.scrollTo({ y: index * ITEM_H, animated: false });
  }, [index, items.length]);

  function settle(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const i = Math.max(0, Math.min(items.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
    setMoving(null);
    if (i !== index) onChange(i);
  }

  return (
    <View style={{ flex, height: ITEM_H * VISIBLE }} accessibilityLabel={`${label}: ${items[current]}`}>
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H}
        decelerationRate="fast"
        contentOffset={{ x: 0, y: index * ITEM_H }}
        contentContainerStyle={{ paddingVertical: PAD }}
        onScroll={(e) => setMoving(Math.round(e.nativeEvent.contentOffset.y / ITEM_H))}
        scrollEventThrottle={32}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={(e) => {
          // No momentum (slow drag): settle now. With momentum, onMomentumScrollEnd follows.
          if (Math.abs(e.nativeEvent.velocity?.y ?? 0) < 0.05) settle(e);
        }}
        nestedScrollEnabled
      >
        {items.map((item, i) => (
          <Pressable
            key={item}
            onPress={() => {
              ref.current?.scrollTo({ y: i * ITEM_H, animated: true });
              setMoving(null);
              onChange(i);
            }}
            style={styles.item}
          >
            <Text
              variant={i === current ? 'bodyMedium' : 'body'}
              style={{ color: i === current ? colors.ink : colors.muted, opacity: i === current ? 1 : 0.6 }}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

type DatePickerFieldProps = {
  label: string;
  /** "DD/MM/YYYY" or "" */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  placeholder?: string;
  /** Latest selectable date (default today). */
  maxDate?: Date;
  minYear?: number;
  /** Shown first when there is no value yet. */
  initial?: Parts;
};

/**
 * Brand date picker (client request 2026-12-11): a field that opens a dialog with
 * day / month / year wheels. Value is "DD/MM/YYYY", same as the typed format it replaces.
 */
export function DatePickerField({
  label,
  value,
  onChange,
  error,
  hint,
  placeholder = 'DD/MM/YYYY',
  maxDate = new Date(),
  minYear = 1920,
  initial,
}: DatePickerFieldProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const [open, setOpen] = useState(false);
  const maxYear = maxDate.getFullYear();
  const start = parse(value) ?? initial ?? { day: 1, month: 1, year: Math.max(minYear, maxYear - 30) };
  const [draft, setDraft] = useState<Parts>(start);

  const years = useMemo(() => {
    const list: string[] = [];
    for (let y = maxYear; y >= minYear; y--) list.push(String(y));
    return list;
  }, [maxYear, minYear]);
  const dayCount = daysIn(draft.month, draft.year);
  const days = useMemo(() => Array.from({ length: dayCount }, (_, i) => pad2(i + 1)), [dayCount]);

  function update(next: Partial<Parts>) {
    setDraft((d) => {
      const merged = { ...d, ...next };
      return { ...merged, day: Math.min(merged.day, daysIn(merged.month, merged.year)) };
    });
  }

  const draftDate = new Date(draft.year, draft.month - 1, draft.day);
  const tooLate = draftDate.getTime() > maxDate.getTime();

  function show() {
    setDraft(start);
    setOpen(true);
  }

  return (
    <View style={{ gap: spacing.xxs }}>
      <Text variant="small" color="ink" style={{ fontFamily: typography.bodyMedium.fontFamily }}>
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}${value ? `, ${value}` : ''}`}
        accessibilityHint={error ?? hint ?? 'Opens a date picker'}
        onPress={show}
        style={[
          styles.field,
          {
            borderColor: error ? colors.error : open ? colors.primary : colors.border,
            borderWidth: error || open ? 1.5 : 1,
            borderRadius: radius.button,
            backgroundColor: colors.surface,
            paddingHorizontal: spacing.md,
            gap: spacing.xs,
          },
        ]}
      >
        <Icon name="calendar-outline" size={20} color="muted" />
        <Text style={[typography.body, { flex: 1, color: value ? colors.ink : colors.muted }]}>
          {value || placeholder}
        </Text>
        <Icon name="chevron-down" size={18} color="muted" />
      </Pressable>
      {error ? (
        <Text variant="small" color="error" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" color="muted">
          {hint}
        </Text>
      ) : null}

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
          onPress={() => setOpen(false)}
        >
          <Pressable
            style={[
              styles.dialog,
              {
                backgroundColor: colors.surface,
                borderRadius: radius.sheet,
                padding: spacing.lg,
                gap: spacing.md,
              },
            ]}
            onPress={() => null}
          >
            <Heading variant="section">{label}</Heading>
            <View style={styles.wheels}>
              <View
                pointerEvents="none"
                style={[
                  styles.band,
                  { top: PAD, backgroundColor: colors.accentTint, borderRadius: radius.md },
                ]}
              />
              <Wheel
                label="Day"
                items={days}
                index={draft.day - 1}
                onChange={(i) => update({ day: i + 1 })}
              />
              <Wheel
                label="Month"
                items={MONTHS}
                index={draft.month - 1}
                onChange={(i) => update({ month: i + 1 })}
                flex={1.2}
              />
              <Wheel
                label="Year"
                items={years}
                index={Math.max(0, maxYear - draft.year)}
                onChange={(i) => update({ year: maxYear - i })}
                flex={1.3}
              />
            </View>
            {tooLate ? (
              <Text variant="small" color="error">
                Pick a date that is not in the future.
              </Text>
            ) : null}
            <View style={[styles.actions, { gap: spacing.sm }]}>
              <View style={{ flex: 1 }}>
                <Button title="Cancel" variant="secondary" fullWidth onPress={() => setOpen(false)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title="Done"
                  fullWidth
                  disabled={tooLate}
                  onPress={() => {
                    onChange(format(draft));
                    setOpen(false);
                  }}
                />
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  backdrop: { flex: 1, justifyContent: 'center', padding: 24 },
  dialog: { width: '100%', maxWidth: 420, alignSelf: 'center' },
  wheels: { flexDirection: 'row', position: 'relative' },
  band: { position: 'absolute', left: 0, right: 0, height: ITEM_H },
  item: { height: ITEM_H, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row' },
});
