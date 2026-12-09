import type { TextStyle } from 'react-native';

/**
 * Font family names as registered by `useBrandFonts` (see fonts.ts).
 * Keys match the @expo-google-fonts export names so registration and use stay in sync.
 */
export const fontFamily = {
  displayRegular: 'InterTight_400Regular',
  displayMedium: 'InterTight_500Medium',
  serifItalic: 'InstrumentSerif_400Regular_Italic',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
  mono: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
} as const;

/** Type scale (guide §6.3), scaled down from the brandbook web scale for phones. */
export const typography = {
  display: {
    fontFamily: fontFamily.displayRegular,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -1.2, // ≈ -0.035em
  },
  title: { fontFamily: fontFamily.displayMedium, fontSize: 26, lineHeight: 30, letterSpacing: -0.5 },
  section: { fontFamily: fontFamily.displayMedium, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  lead: { fontFamily: fontFamily.body, fontSize: 17, lineHeight: 26 },
  body: { fontFamily: fontFamily.body, fontSize: 16, lineHeight: 24 },
  bodyMedium: { fontFamily: fontFamily.bodyMedium, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: fontFamily.body, fontSize: 14, lineHeight: 20 },
  button: { fontFamily: fontFamily.bodyMedium, fontSize: 15, lineHeight: 20 },
  nav: { fontFamily: fontFamily.bodyMedium, fontSize: 12, lineHeight: 16 },
  label: {
    fontFamily: fontFamily.mono,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  number: { fontFamily: fontFamily.bodyMedium, fontSize: 16, lineHeight: 24, fontVariant: ['tabular-nums'] },
} satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;

/** Support Dynamic Type / system font scale up to this factor (guide §6.3). */
export const maxFontScale = 1.3;
