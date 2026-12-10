import { type ComponentRef, forwardRef, useRef, useState } from 'react';
import {
  Pressable,
  Switch as RNSwitch,
  TextInput as RNTextInput,
  type TextInputProps as RNTextInputProps,
  StyleSheet,
  View,
} from 'react-native';

import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type InputRef = ComponentRef<typeof RNTextInput>;

type FieldProps = {
  label?: string;
  hint?: string;
  error?: string;
};

export type TextInputProps = RNTextInputProps &
  FieldProps & {
    leftIcon?: IconName;
    /** Fixed text before the value, e.g. "+91". */
    prefix?: string;
    right?: React.ReactNode;
  };

/** Labelled text field with hint and error text. Errors are announced to screen readers. */
export const TextInput = forwardRef<InputRef, TextInputProps>(function TextInput(
  { label, hint, error, leftIcon, prefix, right, editable = true, style, onFocus, onBlur, ...rest },
  ref,
) {
  const { colors, radius, spacing, typography } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.error : focused ? colors.primary : colors.border;

  return (
    <View style={{ gap: spacing.xxs }}>
      {label ? (
        <Text variant="small" color="ink" style={{ fontFamily: typography.bodyMedium.fontFamily }}>
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.field,
          {
            borderColor,
            borderWidth: focused || error ? 1.5 : 1,
            borderRadius: radius.button,
            backgroundColor: editable ? colors.surface : colors.background,
            paddingHorizontal: spacing.md,
            gap: spacing.xs,
          },
        ]}
      >
        {leftIcon ? <Icon name={leftIcon} size={20} color="muted" /> : null}
        {prefix ? (
          <Text color="muted" importantForAccessibility="no">
            {prefix}
          </Text>
        ) : null}
        <RNTextInput
          ref={ref}
          editable={editable}
          placeholderTextColor={colors.muted}
          selectionColor={colors.primary}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[typography.body, styles.input, { color: colors.ink }, style]}
          {...rest}
        />
        {right}
      </View>
      {error ? (
        <Text variant="small" color="error" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" color="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

/** Password field with show/hide toggle. */
export const PasswordInput = forwardRef<InputRef, Omit<TextInputProps, 'secureTextEntry' | 'right'>>(
  function PasswordInput(props, ref) {
    const [visible, setVisible] = useState(false);
    return (
      <TextInput
        ref={ref}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="password"
        autoComplete="password"
        {...props}
        secureTextEntry={!visible}
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Hide password' : 'Show password'}
            hitSlop={12}
            onPress={() => setVisible((v) => !v)}
          >
            <Icon name={visible ? 'eye-off-outline' : 'eye-outline'} size={20} color="muted" />
          </Pressable>
        }
      />
    );
  },
);

type OTPInputProps = {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  error?: string;
  autoFocus?: boolean;
};

/**
 * One-time code input: a single hidden TextInput drives N boxes, so paste and SMS autofill work.
 */
export function OTPInput({ value, onChange, length = 6, error, autoFocus = true }: OTPInputProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const inputRef = useRef<InputRef>(null);
  const [focused, setFocused] = useState(false);
  const digits = value.split('');

  return (
    <View style={{ gap: spacing.xs }}>
      <Pressable
        accessibilityLabel={`One-time code, ${length} digits`}
        onPress={() => inputRef.current?.focus()}
        style={[styles.otpRow, { gap: spacing.xs }]}
      >
        {Array.from({ length }, (_, i) => {
          const active = focused && i === Math.min(value.length, length - 1);
          return (
            <View
              key={i}
              style={[
                styles.otpBox,
                {
                  borderRadius: radius.md,
                  backgroundColor: colors.surface,
                  borderColor: error ? colors.error : active ? colors.primary : colors.border,
                  borderWidth: active || error ? 1.5 : 1,
                },
              ]}
            >
              <Text variant="section" style={{ fontFamily: typography.number.fontFamily }}>
                {digits[i] ?? ''}
              </Text>
            </View>
          );
        })}
      </Pressable>
      <RNTextInput
        ref={inputRef}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
        maxLength={length}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.hiddenInput}
        caretHidden
      />
      {error ? (
        <Text variant="small" color="error" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

type SegmentedProps<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  fullWidth?: boolean;
};

/** Pill segmented control (theme picker, monthly/yearly, active/expired). */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  fullWidth,
}: SegmentedProps<T>) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.segment,
        {
          borderColor: colors.border,
          backgroundColor: colors.surface,
          borderRadius: radius.pill,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
      ]}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.value)}
            style={[
              styles.segmentItem,
              {
                flex: fullWidth ? 1 : undefined,
                paddingHorizontal: spacing.md,
                borderRadius: radius.pill,
                backgroundColor: active ? colors.buttonPrimaryBg : 'transparent',
              },
            ]}
          >
            <Text variant="button" style={{ color: active ? colors.buttonPrimaryText : colors.ink }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type ToggleProps = {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  description?: string;
  disabled?: boolean;
};

/** Labelled switch row; the whole row is the touch target. */
export function Switch({ label, value, onChange, description, disabled }: ToggleProps) {
  const { colors, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      onPress={() => onChange(!value)}
      disabled={disabled}
      style={[styles.toggleRow, { gap: spacing.sm, opacity: disabled ? 0.5 : 1 }]}
    >
      <View style={styles.flex}>
        <Text>{label}</Text>
        {description ? (
          <Text variant="small" color="muted">
            {description}
          </Text>
        ) : null}
      </View>
      <RNSwitch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor={colors.surface}
        ios_backgroundColor={colors.border}
        importantForAccessibility="no-hide-descendants"
      />
    </Pressable>
  );
}

/** Checkbox row (terms acceptance, GST invoice). */
export function Checkbox({ label, value, onChange, disabled }: Omit<ToggleProps, 'description'>) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value, disabled }}
      onPress={() => onChange(!value)}
      disabled={disabled}
      hitSlop={6}
      style={[
        styles.toggleRow,
        { gap: spacing.sm, opacity: disabled ? 0.5 : 1, justifyContent: 'flex-start' },
      ]}
    >
      <View
        style={[
          styles.checkbox,
          {
            borderRadius: radius.sm / 2 + 2,
            borderColor: value ? colors.buttonPrimaryBg : colors.muted,
            backgroundColor: value ? colors.buttonPrimaryBg : 'transparent',
          },
        ]}
      >
        {value ? <Icon name="checkmark" size={16} rawColor={colors.buttonPrimaryText} /> : null}
      </View>
      <Text style={styles.flex}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  input: { flex: 1, paddingVertical: 12 },
  otpRow: { flexDirection: 'row', justifyContent: 'center' },
  otpBox: { width: 48, height: 56, alignItems: 'center', justifyContent: 'center' },
  hiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  segment: { flexDirection: 'row', borderWidth: 1, padding: 4 },
  segmentItem: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  flex: { flex: 1 },
  checkbox: { width: 22, height: 22, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
