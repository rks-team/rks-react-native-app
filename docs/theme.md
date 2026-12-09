# Theme (Phase 1)

Source of truth for the values is `src/theme/`; this page explains how to use them.

## Usage

```tsx
const { colors, typography, spacing, radius, isDark } = useTheme();
<Text style={[typography.body, { color: colors.ink }]}>…</Text>
```

No raw hex values or font sizes in components.

## Files

| File | Contents |
|---|---|
| `src/theme/colors.ts` | `lightColors`, `darkColors` (guide §6.2) |
| `src/theme/typography.ts` | `fontFamily`, `typography` variants, `maxFontScale` (1.3) |
| `src/theme/tokens.ts` | `spacing`, `radius`, `motion`, `borderWidth` |
| `src/theme/fonts.ts` | `useBrandFonts()` (Inter Tight, Instrument Serif Italic, Inter, JetBrains Mono) |
| `src/theme/ThemeProvider.tsx` | `ThemeProvider`, `useTheme()`; drives status bar, Android nav bar, root background |
| `src/store/themeStore.ts` | `system` / `light` / `dark` preference, persisted in AsyncStorage (`rks.theme`) |

## Tokens added beyond the guide table

| Token | Light | Dark | Why |
|---|---|---|---|
| `successText` | `#007A56` | `#1DB487` | Brand `success` `#009468` is 3.86:1 on white, below AA for small text. Use `success` for icons, fills and large numbers; `successText` for small text. |
| `buttonPrimaryBg` / `buttonPrimaryText` | `#0A161E` / `#F8F8F7` | `#F8F8F7` / `#0A161E` | Navy button, inverted on dark (guide §6.2). |
| `overlay` | navy 45% | black 60% | Sheet and dialog backdrop. |

## Contrast (T1.1.5)

`npm run check:contrast` checks every text/background pair in both themes against WCAG AA.
All required pairs pass. Light `gold` (2.6:1) is decorative only by brandbook design: use it for
large display phrases and ornaments, never for information-carrying or small text.

## Font scale

`Text` and `TextInput` default to `maxFontSizeMultiplier = 1.3`: the system font size is respected up to 1.3×.

## Components (T1.2)

All design-system components live in `src/components/ui` and are exported from `@/components/ui`.
Open **Component Gallery** from the setup screen (dev builds only, route `/dev/gallery`) to review them in both themes.

| Group | Components |
|---|---|
| Text | `Text` (variant, colour token), `Heading` (`phrase` = the one gold italic phrase), `Label` (mono uppercase) |
| Actions | `Button` (primary / secondary / ghost / destructive, `loading`, `arrow` for `↗`, `icon`), `IconButton` (round, needs `accessibilityLabel`) |
| Surfaces | `Card` (default / info / notice, optional `onPress`), `Pill`, `Badge`, `Divider`, `InfoRow` |
| Inputs | `TextInput` (label, hint, error), `PasswordInput`, `OTPInput` (paste + SMS autofill), `SegmentedControl`, `Switch`, `Checkbox` |
| Overlays | `Sheet` (`@gorhom/bottom-sheet`; `ref.present()` / `dismiss()`), `ConfirmDialog`, `toast.info/success/error()` + `ToastHost` (mounted in the root layout) |
| Layout | `Screen` (safe area, padding 20, scroll, pull-to-refresh, footer), `Header`, `SectionHeader` (`/01` index), `TabBar` (presentational; wired to routes in Phase 2) |
| States | `Skeleton`, `SkeletonCard`, `EmptyState`, `ErrorState`, `OfflineBanner` + `useIsOffline()` (wired globally in T2.4.4) |
| Brand | `Logo` (white plate in dark mode until B08), `SebiLine`, `Ticker`, `Arch` |

Icons: Ionicons via `Icon`, outline style. `onAccent` (`#FFFFFF`) is the only colour for text on saturated fills.
