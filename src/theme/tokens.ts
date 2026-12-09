/** Spacing scale (guide §6.4, proposed pending B09). */
export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
  huge: 56,
  /** Horizontal screen padding. */
  screen: 20,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  /** Buttons and inputs. */
  button: 16,
  /** Cards (16–20). */
  card: 18,
  sheet: 24,
  /** Pills, chips, round icon buttons. */
  pill: 999,
} as const;

/** Motion: short and calm (150–250ms fades and slides). */
export const motion = {
  fast: 150,
  normal: 200,
  slow: 250,
} as const;

export const borderWidth = 1;
