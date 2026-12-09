import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { type ColorTokens, type TypographyVariant, useTheme } from '@/theme';

export type TextProps = RNTextProps & {
  variant?: TypographyVariant;
  color?: keyof ColorTokens;
  align?: 'left' | 'center' | 'right';
};

/** Themed text. Defaults: body variant, ink colour. */
export function Text({ variant = 'body', color = 'ink', align, style, ...rest }: TextProps) {
  const { typography, colors } = useTheme();
  return (
    <RNText
      {...rest}
      style={[typography[variant], { color: colors[color] }, align && { textAlign: align }, style]}
    />
  );
}

type HeadingProps = Omit<TextProps, 'children'> & {
  variant?: 'display' | 'title' | 'section';
  /** Plain text before the phrase. */
  children?: string;
  /** The one gold Instrument Serif italic phrase (max one per headline, guide §6.3). */
  phrase?: string;
  /** Plain text after the phrase. */
  after?: string;
};

/**
 * Headline with an optional gold italic phrase:
 * `<Heading phrase="Bharat">Financial Doctor of</Heading>`
 */
export function Heading({ variant = 'title', children, phrase, after, ...rest }: HeadingProps) {
  const { fontFamily } = useTheme();
  return (
    <Text accessibilityRole="header" variant={variant} {...rest}>
      {children}
      {phrase ? (
        <>
          {children ? ' ' : ''}
          <Text
            variant={variant}
            color="gold"
            style={{ fontFamily: fontFamily.serifItalic, letterSpacing: 0 }}
          >
            {phrase}
          </Text>
        </>
      ) : null}
      {after}
    </Text>
  );
}

/** Mono uppercase label: SEBI line, `/01` indexes, status tags. */
export function Label(props: Omit<TextProps, 'variant'>) {
  return <Text color="muted" {...props} variant="label" />;
}
