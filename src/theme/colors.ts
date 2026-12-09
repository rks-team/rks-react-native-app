/**
 * Colour tokens (guide §6.2). Light is final from the brandbook; dark was approved 2026-12-09.
 * Components must use these tokens, never raw hex values.
 */
export type ColorTokens = {
  background: string;
  surface: string;
  ink: string;
  primary: string;
  /** Decorative only (large display phrase, ornaments). Light gold is 2.6:1 by brandbook design. */
  gold: string;
  accentTint: string;
  goldSoft: string;
  muted: string;
  border: string;
  /** Icons, fills, large numbers (3:1). */
  success: string;
  /** Small success/profit text: AA 4.5:1 on every light surface. */
  successText: string;
  error: string;
  /** Primary button: navy on light, inverted (warm white) on dark. */
  buttonPrimaryBg: string;
  buttonPrimaryText: string;
  /** Text/icons on saturated fills (error badge) and the logo plate. */
  onAccent: string;
  /** Translucent backdrop behind sheets and dialogs. */
  overlay: string;
};

export const lightColors: ColorTokens = {
  background: '#F8F8F7',
  surface: '#FFFFFF',
  ink: '#0A161E',
  primary: '#005B85',
  gold: '#B69758',
  accentTint: '#E7F3F8',
  goldSoft: '#F6EEDF',
  muted: '#5C6870',
  border: '#DCE2E5',
  success: '#009468',
  successText: '#007A56',
  error: '#BB1B1B',
  buttonPrimaryBg: '#0A161E',
  buttonPrimaryText: '#F8F8F7',
  onAccent: '#FFFFFF',
  overlay: 'rgba(10, 22, 30, 0.45)',
};

export const darkColors: ColorTokens = {
  background: '#070E12',
  surface: '#0F1B22',
  ink: '#F8F8F7',
  primary: '#1A97D1',
  gold: '#C9AC6E',
  accentTint: '#0E2A38',
  goldSoft: '#2A2418',
  muted: '#93A1A9',
  border: '#1F2E37',
  success: '#1DB487',
  successText: '#1DB487',
  error: '#E05252',
  buttonPrimaryBg: '#F8F8F7',
  buttonPrimaryText: '#0A161E',
  onAccent: '#FFFFFF',
  overlay: 'rgba(0, 0, 0, 0.6)',
};
