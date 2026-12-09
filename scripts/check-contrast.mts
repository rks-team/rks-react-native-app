/**
 * T1.1.5: WCAG contrast check of every text/background pair in both themes.
 * Run: npm run check:contrast   (exits 1 if a required pair fails)
 */
import { type ColorTokens, darkColors, lightColors } from '../src/theme/colors.ts';

type Pair = { fg: keyof ColorTokens; bg: keyof ColorTokens; min: number; note: string; decorative?: boolean };

const AA_BODY = 4.5;
const AA_LARGE = 3;

const pairs: Pair[] = [
  { fg: 'ink', bg: 'background', min: AA_BODY, note: 'body text' },
  { fg: 'ink', bg: 'surface', min: AA_BODY, note: 'card text' },
  { fg: 'ink', bg: 'accentTint', min: AA_BODY, note: 'selected/info panel' },
  { fg: 'ink', bg: 'goldSoft', min: AA_BODY, note: 'notice panel' },
  { fg: 'muted', bg: 'background', min: AA_BODY, note: 'secondary text' },
  { fg: 'muted', bg: 'surface', min: AA_BODY, note: 'secondary text on card' },
  { fg: 'primary', bg: 'background', min: AA_BODY, note: 'links, numbers' },
  { fg: 'primary', bg: 'surface', min: AA_BODY, note: 'links on card' },
  { fg: 'primary', bg: 'accentTint', min: AA_BODY, note: 'active chip' },
  { fg: 'successText', bg: 'surface', min: AA_BODY, note: 'profit text' },
  { fg: 'successText', bg: 'background', min: AA_BODY, note: 'success text' },
  { fg: 'success', bg: 'surface', min: AA_LARGE, note: 'profit icon / large number' },
  { fg: 'error', bg: 'surface', min: AA_BODY, note: 'loss / error' },
  { fg: 'error', bg: 'background', min: AA_BODY, note: 'field error' },
  { fg: 'buttonPrimaryText', bg: 'buttonPrimaryBg', min: AA_BODY, note: 'primary button' },
  { fg: 'gold', bg: 'background', min: AA_LARGE, note: 'display phrase', decorative: true },
  { fg: 'gold', bg: 'goldSoft', min: AA_LARGE, note: 'arch ornament', decorative: true },
];

function luminance(hex: string): number {
  const n = hex.replace('#', '');
  const channels = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [
    number,
    number,
    number,
  ];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

let failures = 0;
for (const [name, colors] of [
  ['light', lightColors],
  ['dark', darkColors],
] as const) {
  console.log(`\n${name.toUpperCase()}`);
  for (const p of pairs) {
    const ratio = contrast(colors[p.fg], colors[p.bg]);
    const ok = ratio >= p.min;
    if (!ok && !p.decorative) failures++;
    console.log(
      `${ok ? 'PASS' : p.decorative ? 'INFO' : 'FAIL'}  ${ratio.toFixed(2).padStart(5)}:1 (min ${p.min})  ${p.fg} on ${p.bg}  — ${p.note}`,
    );
  }
}
console.log(failures ? `\n${failures} pair(s) fail` : '\nAll pairs pass');
process.exit(failures ? 1 : 0);
