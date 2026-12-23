# RKS Mobile App: Build Guide (React Native / Expo)

> **This file is the single source of truth for building the new RKS mobile app.**
> Development follows this document in order. When a task is finished, tick its box (`[x]`) and add the date.
> When a decision changes, update the relevant section **and** add a line to the [Decision Log](#20-decision-log).

| | |
|---|---|
| Document created | 2026-12-09 |
| Project folder | `full rks/rks_react_native_project` |
| Replaces | `full rks/rks_mobile` (Capacitor + Vite/React web bundle) |
| Backend | `full rks/rks_backend` (Node/Express + MongoDB + Socket.IO), already built |
| Websites | **Not in `full rks`.** Both live in `/Users/safe/Documents/GitHub/`: `rks_frontend` (functional site: login, transactions, `/daily-calls/:id`, Digio `/esign-complete`) and `rks-website` (public marketing site). Website changes (e.g. B20 `assetlinks.json`) go there |
| Design source | `full rks/RKS-Brandbook.pdf` |

### Status legend (used in the task list)

| Mark | Meaning |
|---|---|
| `[ ]` | Not started |
| `[~]` | In progress (write who/when next to it) |
| `[x]` | Done (add date) |
| `⛔ BLOCKED (Bxx)` | Cannot be finished until blocker `Bxx` in [Section 17](#17-blockers--what-we-need-from-the-developer--client) is resolved |

---

## Table of contents

1. [Goals and ground rules](#1-goals-and-ground-rules)
2. [Key decisions](#2-key-decisions)
3. [What the old app is (source analysis)](#3-what-the-old-app-is-source-analysis)
4. [Tech stack](#4-tech-stack)
5. [Project structure and conventions](#5-project-structure-and-conventions)
6. [Design system (from the brandbook)](#6-design-system-from-the-brandbook)
7. [Roles, navigation and screen map](#7-roles-navigation-and-screen-map)
8. [Feature requirements: user](#8-feature-requirements-user)
9. [Feature requirements: admin](#9-feature-requirements-admin)
10. [API reference (backend endpoints used)](#10-api-reference-backend-endpoints-used)
11. [Realtime (Socket.IO)](#11-realtime-socketio)
12. [Push notifications](#12-push-notifications)
13. [Payments (Razorpay)](#13-payments-razorpay)
14. [E-Sign (Digio)](#14-e-sign-digio)
15. [Environments and configuration](#15-environments-and-configuration)
16. [Quality, security and accessibility standards](#16-quality-security-and-accessibility-standards)
17. [Blockers: what we need from the developer / client](#17-blockers--what-we-need-from-the-developer--client)
18. [Backend issues found during analysis](#18-backend-issues-found-during-analysis)
19. [Development phases and task list](#19-development-phases-and-task-list)
20. [Decision log](#20-decision-log)

---

## 1. Goals and ground rules

**Goal:** a native React Native (Expo) app for RKS (Rajesh Kumar Sodhani, SEBI Registered Research Analyst) that replaces the Capacitor app, with **feature parity** for both **users** and **admins**, rebuilt with a clean architecture and the new brand design.

Ground rules:

1. **Feature parity only.** Every feature that exists in `rks_mobile` gets built; no new product features. (Fixing broken or poor *flows* is expected and is not a "new feature".)
2. **Treat it as a new app.** `rks_mobile` is a *requirements source*, not a codebase to copy. Do not port its components, flow logic or styling. Re-design each flow properly.
3. **The backend is the source of truth.** The app never decides prices, access, e-sign state or payment success by itself. It shows what the backend says.
4. **The brandbook rules the UI.** See [Section 6](#6-design-system-from-the-brandbook). No shadows, gradients, emerald colours, confetti or exclamation marks.
5. **Light and dark mode** with a user toggle (System / Light / Dark).
6. **Same store identity.** Android package `com.nxt.rks` (replaces the published app). iOS: this app is the first one to be submitted for review.
7. **Nothing is "done" until it works on a real Android and a real iOS device** against the test backend.

---

## 2. Key decisions

| # | Decision | Status |
|---|---|---|
| D1 | Framework: **Expo** (managed workflow + **development builds**, not Expo Go) with **Expo Router** and **TypeScript (strict)** | Confirmed |
| D2 | Replace the existing app: Android package `com.nxt.rks`, versionCode **> 20** (old app is 1.19 / build 20) | Confirmed |
| D3 | iOS: next submission will be this new app. App Store ID `6840279679` exists in the old code | Confirmed |
| D4 | Scope: 1-to-1 feature parity, **user + admin** in one app (role-based) | Confirmed |
| D5 | Light + dark theme with toggle; default follows the system | Confirmed |
| D6 | E-Sign: Digio **hosted signing page in an in-app WebView**, backend status is the only truth (see [Section 14](#14-e-sign-digio)) | Confirmed (2026-12-09) |
| D7 | Styling: React Native `StyleSheet` + typed theme tokens via a `useTheme()` hook (no Tailwind/NativeWind) | Proposed |
| D8 | Server state: TanStack Query. Small client state (theme, session): Zustand | Proposed |
| D9 | Admin features stay limited to what the old mobile app had (7 admin screens). Quiz admin, popup admin, etc. remain in the `rks_admin` web panel | Confirmed (parity) |
| D10 | **iOS payments happen on the website.** On iOS, unlocking a call or buying a membership opens a new website page (`/ios-checkout`) in Safari, signed in through a one-time handoff code; the user pays there with Razorpay. Android keeps in-app Razorpay unchanged. No Apple In-App Purchase. See [Section 13.1](#131-ios-pay-on-the-website-one-time-handoff-code) | Confirmed (2026-12-17), replaces the 2026-12-16 IAP decision |

---

## 3. What the old app is (source analysis)

`rks_mobile` is **not** a remote-URL webview. It is a **Capacitor 8** shell that bundles a **Lovable-generated Vite + React 18 + Tailwind + shadcn/ui** web app.

| Item | Value |
|---|---|
| App ID / package | `com.nxt.rks`, app name `RKS` |
| Version | `1.19`, build `20` (`src/config/version.ts`, `android/app/build.gradle`) |
| Android | minSdk 24, targetSdk 36; permissions: INTERNET, POST_NOTIFICATIONS, VIBRATE, WAKE_LOCK, RECEIVE_BOOT_COMPLETED |
| iOS App Store ID | `6840279679` (used for the update link) |
| Signing | `full rks/RKS.jks` (Android release keystore) |
| Firebase | `android/app/google-services.json` present |
| Size | ~30 screens, ~14.5k lines of app code (excluding shadcn UI kit) |
| Native plugins | `@capacitor/push-notifications`, `@capacitor/app`, `@capawesome/capacitor-google-sign-in`, `capacitor-razorpay` |
| Web SDKs loaded in `index.html` | Razorpay Checkout JS, Digio SDK v11 |
| Token storage | `localStorage["TOKEN"]` (not secure) |

### Problems in the old app we must **not** carry over

- Login token stored in plain `localStorage`.
- Prices (including 18% GST and coupon discounts) are **calculated on the device** and sent to the backend (see [B01](#18-backend-issues-found-during-analysis)).
- Digio runs inside an iframe through a web script; `environment: 'production'` is hardcoded; the user has to tap "check status" by hand.
- E-sign asks for name and phone again even though the profile has them.
- Push-notification taps use `window.location.href` (a full reload).
- Three separate Socket.IO connections are opened (quiz settings, video quiz visibility, live quiz).
- Back button handling works by searching the DOM for open dialogs.
- Payment code calls `axios` directly with the token, bypassing the API client.
- The splash screen holds the app for at least 2 seconds for no reason.
- `console.log` everywhere, including tokens.
- UI: emerald gradients, shadows and bouncing animations, which the brandbook forbids.

---

## 4. Tech stack

Use the **latest stable Expo SDK at setup time** and the versions Expo recommends (`npx expo install`).

| Concern | Library | Notes |
|---|---|---|
| Framework | Expo (dev builds via EAS) | `expo-dev-client` |
| Navigation | Expo Router + Drawer (`@react-navigation/drawer`) | File-based, typed routes, deep links; side-bar navigation |
| Language | TypeScript strict | `noUncheckedIndexedAccess` on |
| HTTP | axios | One client, interceptors, typed errors |
| Server state | @tanstack/react-query | Caching, refetch on focus / app resume |
| Client state | zustand | Session, theme preference |
| Forms | react-hook-form + zod | Shared schemas per feature |
| Secure storage | expo-secure-store | Auth token |
| Preferences | @react-native-async-storage/async-storage | Theme choice, non-sensitive flags |
| Realtime | socket.io-client | **One** shared connection |
| Push | @react-native-firebase/app + /messaging | FCM on Android + iOS (APNs) |
| Local notifications / channels | @notifee/react-native | `rks_alerts` channel, foreground display |
| Google sign-in | @react-native-google-signin/google-signin | Returns `idToken` → `POST /auth/google` |
| Payments | react-native-razorpay | Needs an Expo config plugin (see T5.2.1) |
| E-Sign | react-native-webview | Digio hosted page |
| Video | expo-video | Video quiz |
| PDFs / links | expo-web-browser (in-app browser); react-native-pdf if inline viewing is required | Call attachments, legal docs |
| Files (admin) | expo-document-picker, expo-image-picker | Call attachments (max 5) |
| Excel export (admin) | xlsx (SheetJS) + expo-file-system + expo-sharing | Users list, unlocked-calls report |
| Images | expo-image | Caching |
| Lists | @shopify/flash-list | Calls, chat, users |
| Bottom sheets | @gorhom/bottom-sheet | Replaces web dialogs |
| Toasts | a lightweight RN toast (e.g. `sonner-native` or `burnt`) | Brand-styled |
| Animation / gestures | react-native-reanimated, react-native-gesture-handler | Subtle only (brand is calm) |
| Fonts | @expo-google-fonts: inter-tight, instrument-serif, inter, jetbrains-mono | |
| App info / updates | expo-application, expo-linking, expo-splash-screen, expo-system-ui | |
| Dates | date-fns + date-fns-tz | All display in **IST** (`Asia/Kolkata`) as in old app |
| Testing | jest-expo, @testing-library/react-native; Maestro for E2E smoke | |
| Lint / format | ESLint (expo config) + Prettier | |
| Builds | EAS Build + EAS Submit | Environment profiles |
| Crash reporting | **Optional**: Sentry (decision needed, see B16) | |

---

## 5. Project structure and conventions

```
rks_react_native_project/
├─ RKS_APP_BUILD_GUIDE.md          ← this file
├─ docs/
│  ├─ api-contract.md               ← Phase 0: exact request/response shapes
│  ├─ flows.md                      ← Phase 0: screen flows (user + admin)
│  └─ theme.md                      ← Phase 1: final tokens incl. dark mode
├─ app/                             ← Expo Router routes (screens only, thin)
│  ├─ _layout.tsx                   ← providers, fonts, splash, theme
│  ├─ (public)/                     ← landing, auth
│  ├─ (user)/(tabs)/                ← user tab bar
│  ├─ (admin)/(tabs)/               ← admin tab bar
│  └─ (shared)/                     ← profile, legal, pdf, esign, etc.
├─ src/
│  ├─ api/                          ← axios client, endpoint functions, types
│  ├─ features/<feature>/           ← hooks, components, schemas per feature
│  ├─ components/ui/                ← design-system components
│  ├─ theme/                        ← tokens, light/dark palettes, typography
│  ├─ services/                     ← socket, push, payments, esign, google auth
│  ├─ store/                        ← zustand stores
│  ├─ lib/                          ← dates (IST), formatting, validation helpers
│  └─ config/                       ← env loading, constants
├─ assets/                          ← fonts (if bundled), icons, logo, splash
├─ app.config.ts                    ← dynamic Expo config per environment
└─ eas.json                         ← build profiles: development / preview / production
```

Conventions:

- Screens in `app/` only compose feature components; logic lives in `src/features`.
- Every API call goes through `src/api`. No `fetch`/`axios` elsewhere.
- Every screen handles **loading, empty, error and offline** states.
- No hard-coded colours or font sizes in components: always theme tokens.
- No `console.log` in committed code; use a small `logger` that is silent in production.
- Copy follows the brand voice ([6.6](#66-voice-and-copy-rules)).
- Commit style: `feat(calls): …`, `fix(auth): …`; one task ID per commit when possible (e.g. `T3.3.2`).

---

## 6. Design system (from the brandbook)

### 6.1 Brand essence

"Calm, credible, research-first." A senior market voice (the "Financial Doctor of Bharat"). The look is **quiet and premium**, so the credentials and the person do the talking. Credentials line: **SEBI REG. INH000011936 · BSE ENLISTED RA #5761**. 36+ years in Indian capital markets.

### 6.2 Colour tokens

**Light theme (from the brandbook, final):**

| Token | Hex | Use |
|---|---|---|
| `background` | `#F8F8F7` | App background (warm white) |
| `surface` | `#FFFFFF` | Cards, sheets |
| `ink` (foreground) | `#0A161E` | Text, **primary buttons** |
| `primary` | `#005B85` | Brand blue: links, active tab, numbers, icons |
| `gold` | `#B69758` | Large display phrases and ornaments **only** (2.6:1 contrast) |
| `accentTint` | `#E7F3F8` | Selected/info backgrounds |
| `goldSoft` | `#F6EEDF` | Notice panels, arch background |
| `muted` | `#5C6870` | Secondary text |
| `border` | `#DCE2E5` | Dividers, card borders |
| `success` | `#009468` | Profit, success states |
| `error` | `#BB1B1B` | Errors, loss, stop-loss |

**Dark theme: APPROVED 2026-12-09.** The brandbook has no dark values; these are derived from it:

| Token | Proposed hex | Reasoning |
|---|---|---|
| `background` | `#070E12` | Brandbook "Dark ground" |
| `surface` | `#0F1B22` | Slightly lifted from background |
| `ink` | `#F8F8F7` | Brand warm white as text |
| `primary` | `#1A97D1` | Brandbook "Dark blue" |
| `gold` | `#C9AC6E` | Gold lifted for dark contrast |
| `accentTint` | `#0E2A38` | Blue tint on dark |
| `goldSoft` | `#2A2418` | Gold tint on dark |
| `muted` | `#93A1A9` | |
| `border` | `#1F2E37` | |
| `success` | `#1DB487` | Lifted for contrast |
| `error` | `#E05252` | Lifted for contrast |
| Primary button | bg `#F8F8F7`, text `#0A161E` | Navy buttons disappear on dark, so invert |

All text pairs must meet **WCAG AA** (4.5:1 body, 3:1 large text); verify in Phase 1.

### 6.3 Typography

| Role | Font | Mobile size / line height | Notes |
|---|---|---|---|
| Display (hero) | Inter Tight 400 | 34 / 38 | Tracking ≈ -0.035em |
| Title (screen titles) | Inter Tight 500 | 26 / 30 | |
| Section | Inter Tight 500 | 20 / 26 | |
| Emotional phrase | Instrument Serif *Italic*, gold | Same size as the line it sits in | **Max one per headline** |
| Body | Inter 400 | 16 / 24 (lead 17 / 26) | |
| Button | Inter 500 | 15 | Title Case |
| Nav / tab label | Inter 500 | 12–13 | |
| Label / index | JetBrains Mono, UPPERCASE | 11, letter-spacing +1.5 | SEBI line, `/01` indexes, status tags |
| Numbers (prices, levels) | Inter with tabular figures, or JetBrains Mono | — | Entry / target / stop-loss |

Brandbook web scale (Hero 76/80, Section 52/57) is scaled down for phones. Support the system font scale (Dynamic Type) up to at least 1.3×.

### 6.4 Shape and components

- **Buttons:** primary = solid **navy** (`ink`), 16px radius, 15px medium label, optional `↗` icon. Secondary = white / translucent with border. **Never blue- or gold-filled buttons.**
- **Pills:** tabs, filters, "Login" and icon buttons are fully round.
- **Cards:** white surface, 1px `border`, radius 16–20, **no shadow**.
- **Arch:** full-round-top arch on `goldSoft` for the founder portrait (landing hero).
- **Ticker:** credentials list with gold `✦` dividers ("Option Calls ✦ Nifty & BankNifty ✦ …").
- **Flat:** no shadows, gradients or glow. Motion is short and calm (150–250ms fades and slides).
- **Spacing scale (proposed, B09):** 4, 8, 12, 16, 20, 24, 32, 40, 56. Screen side padding 20.

### 6.5 Do / Don't

| Do | Don't |
|---|---|
| Navy buttons, 16px radius | Blue or gold filled buttons |
| One gold italic phrase per headline | Small gold text |
| Real portrait in the arch | Stock trader imagery |
| White space and large type | Shadows, gradients, confetti |

### 6.6 Voice and copy rules

- Lead with experience and registration.
- Short sentences, concrete nouns.
- **Title Case** for hero and buttons, sentence case elsewhere.
- Digits for numbers ("36+", "4 steps").
- **Never**: guaranteed returns, "sure-shot", "100%", exclamation marks, urgency tricks. (The old app's "Quiz completed!" style toasts must be rewritten.)

### 6.7 Brand assets

| Asset | Status |
|---|---|
| `RKS Logo 1024.png` (raster) | Available, used for the app icon and splash |
| Vector logo (SVG) | ⛔ Missing (B08) |
| White logo for dark backgrounds | ⛔ Missing (B08); needed for dark mode |
| Founder portrait (high-res, for the arch) | ⛔ Missing (B08) |
| Android adaptive icon (foreground + background) | To be produced from the logo |

---

## 7. Roles, navigation and screen map

### 7.1 Roles

| Role | How detected | Home |
|---|---|---|
| Guest | No valid token | Landing |
| User | `user.role === "user"` from `/auth/me` | User Dashboard |
| Admin | `user.role === "admin"` | Admin Dashboard |

Account states from the backend: `accountStatus` = `active` / `pending_deletion` / `deleted`; `eSignStatus` = `none` / `pending` / `signed`; `provider` = `email` / `google`.

### 7.2 Navigation structure

**Side bar (drawer) navigation for guests and users; bottom tab bar for admins** (client decisions 2026-12-09, 2026-12-16). Items depend on who is signed in. Full detail: `docs/flows.md` §1.

```
Root
├─ Splash (only while fonts + session restore load)
├─ Drawer (guest / user)
│   ├─ Home         → Landing (guest) / Dashboard (user)
│   ├─ Calls        → chat-style feed, replies inline (WhatsApp-style) → Call Details
│   ├─ Plans        → Subscribe → (one-time verification: PAN/DOB + e-sign) → Payment
│   ├─ Live Quiz    (only when enabled)   → Live / History
│   ├─ Weekly Quiz  (only when visible)
│   └─ Profile      → My Memberships → Membership Chat · Verification · Change Email/Phone/Password · Appearance · Support · Legal · Delete Account
├─ Drawer (admin)
│   ├─ Admin        → stats · User Status · Unlocked Calls Report · Plans (Create/Edit/Delete) · Plan Chat
│   ├─ Post Call    → admin calls feed (post/reply/edit/delete)
│   └─ My Profile
├─ Auth screens: Login · Signup · Verify OTP · Forgot/Reset Password · Restore Account
└─ Shared modals: Auth sheet, Investor verification, Payment result, App Launch Popup, Update banner, PDF/Web viewer, E-Sign WebView
```

Old app tab bar for reference: **Home, Calls, Quiz (if enabled), Weekly Quiz (if visible), Plans, My Profile** (user) and **Admin, Post Call, My Profile** (admin). The new drawer keeps the same items.

Guests can browse Landing, Daily Calls (locked state), Plans and legal pages. Any protected action opens the **Auth sheet** and **resumes the action after login** (old `setAuthSuccessCallback` behaviour, rebuilt properly).

Android hardware back: close the drawer / sheet / modal first → go back in the stack → on a drawer root screen, "Press back again to exit" (2s window).

### 7.3 Full screen inventory (parity checklist)

| # | Old route | New screen | Role |
|---|---|---|---|
| 1 | `/` | Landing | Guest/All |
| 2 | Auth modal | Login, Signup, Verify OTP, Forgot Password, Reset Password | Guest |
| 3 | `/dashboard` | User Dashboard | User |
| 4 | `/daily-calls` | Daily Calls | All |
| 5 | `/daily-calls/:id` | Call Details | All |
| 6 | `/membership` | Memberships (plans) | All |
| 7 | `/subscribe/:planName` | Subscribe (KYC/billing + coupon + pay) | User |
| 8 | `/mymemberships` | My Memberships | User |
| 9 | `/membership-chat/:planName` | Membership Chat | User (active member) |
| 10 | `/esign-setup` | E-Sign | User |
| 11 | `/quiz` | Live Quiz (+ History tab) | User (when enabled) |
| 12 | `/video-quiz` | Weekly Video Quiz | User (when visible) |
| 13 | `/profile` | Profile | User/Admin |
| 14 | `/profile/change-email` | Change Email | User/Admin |
| 15 | `/profile/change-phone` | Change Phone | User/Admin |
| 16 | `/profile/change-password` | Change Password | User/Admin (email provider) |
| 17 | `/delete-account` | Delete Account | User |
| 18 | `/contact` | Contact / Support | All |
| 19 | `/annexure-a`, `-b`, `-c` | Annexure A / B / C | All |
| 20 | `/auditreport` | Audit Report | All |
| 21 | `/pdf-viewer` | Document viewer | All |
| 22 | `AppLaunchPopup` | Launch Popup (promo) | All |
| 23 | `UpdateBanner` | Update Available banner | All |
| 24 | `/admin/dashboard` | Admin Dashboard | Admin |
| 25 | `/admin/daily-calls` | Admin Daily Calls | Admin |
| 26 | `/admin/unlocked-calls` | Unlocked Calls Report | Admin |
| 27 | `/admin/user-status` | User Status | Admin |
| 28 | `/admin/create-plan` | Create Plan | Admin |
| 29 | `/admin/edit-plan/:planName` | Edit Plan | Admin |
| 30 | `/admin/chat/:planName` | Admin Plan Chat | Admin |
| 31 | (new) | Settings: Theme toggle | All |

---

## 8. Feature requirements: user

Each feature lists **what it must do**, the **APIs**, **rules**, and **fixes over the old app**. Exact request/response shapes go into `docs/api-contract.md` (Phase 0).

### 8.1 Session and app start

- On launch: show the splash only until fonts are loaded and the session is restored (no artificial delay).
- Read the token from SecureStore → `GET /auth/me` → set user. A 401 means clear the token and continue as guest.
- **Forced logout:** any response `401` with `code` `ACCOUNT_DEACTIVATED` or `TOKEN_REVOKED` → clear the session, go to Landing, show a calm message.
- Refetch `/auth/me` when the app returns to the foreground (role/e-sign/membership changes).

### 8.2 Authentication

| Flow | Steps | API |
|---|---|---|
| Login (email) | email + password | `POST /auth/login` → `{ token, ...user }` |
| Login: pending deletion | 403 with `code: ACCOUNT_PENDING_DELETION`, `deletionScheduledFor` → show "Your account is scheduled for deletion on {date}. Cancel deletion?" | `POST /auth/delete-account/cancel` `{ email, password }` → `{ token, ...user }` |
| Signup | name, email, password (min 6), mobile number → OTP sent to email | `POST /auth/signup` |
| Verify OTP | email + 6-digit OTP → logged in | `POST /auth/verify-otp` → `{ token, ...user }` |
| Forgot password | email → OTP | `POST /auth/forgot-password` |
| Reset password | email + OTP + new password | `POST /auth/reset-password` |
| Google | Native Google sign-in → `idToken` | `POST /auth/google` `{ token: idToken }` ⛔ B04 |
| Logout | Clear token, query cache, socket auth; unregister push ⛔ B12 | — |

Rules: after login, admins go to the Admin Dashboard and users to the Dashboard; if login was triggered by an action (e.g. "Unlock call"), resume that action. The backend currently lets unverified accounts log in and has no resend-OTP endpoint (B18); see `docs/flows.md` §4.3 for the interim flow.

### 8.3 Landing (guest home)

Content in the old app: update banner (if needed), hero / founder intro, credentials (SEBI, BSE), quick stats, "Our Vision", "Market Setup" cards, plan groups ("Cash Super Premium Group", "Option Group", "Nifty & BankNifty"), testimonials/media/videos, social links (LinkedIn, X, Facebook, YouTube, Instagram), login/signup CTAs.
API: `GET /landing` (also returns `appVersion { latestVersion, latestVersionCode, updateUrl, webUrl }`).
Redesign in brand style: arch portrait, ticker, one gold italic phrase per headline.

### 8.4 User Dashboard

API: `GET /dashboard` → the user's memberships, `stats.callsToday`, `recentUpdates` (recent calls).
Shows: greeting, active memberships (with expiry), calls today, recent calls (tap → Call Details), shortcuts (Plans, Calls, Quiz if enabled).

### 8.5 Daily Calls

- List: `GET /daily-calls?search=&limit=50` (guest allowed; `optionalProtect`). Search by title/scrip. Pull to refresh. Pagination: confirm in Phase 0 whether the backend supports pages/cursor beyond `limit`.
- Item types: `CALL` (trade idea) and `MESSAGE` (update/reply, often `replyTo` a call).
- **Locked call** (`isUnlocked: false`): shows title, scrip, publish time, price, "Unlock for ₹X" CTA. Fields hidden.
- **Unlocked call** (`isUnlocked: true`, free if `price === 0`, or purchased): shows title (= scrip), rationale, additional comments, attachments (up to 5: images/PDF/DOC). The backend saves `action/entry/buyMore/target/stopLoss` as empty strings, so the paid content is the rationale + attachments; don't render empty level fields. Attachment URLs follow the file-URL rule in `docs/api-contract.md` §0.1.
- Paging: `limit` + `beforeId` cursor (no total count).
- Details: `GET /daily-calls/:id`; thread/context: `GET /daily-calls/context/:id` (parent call + follow-up messages).
- **Unlock flow:** login required → **e-sign required** (`eSignStatus === 'signed'`, refreshed from `/auth/me`) → **KYC sheet** if PAN or DOB is missing (`PUT /auth/update-kyc`: `panNumber`, `dob`; address/state/PIN are collected at plan checkout and saved by `verify-payment`) → payment ([Section 13](#13-payments-razorpay)) with `callId` → refetch call.
- Push tap with `callId` opens Call Details.
- Times shown in IST.

### 8.6 Memberships (Plans)

- `GET /plans/getAllPlans` (public). Plan: `name`, `description`, `pricing { monthly, quarterly, halfYearly, yearly }` (null = not offered), `coupons[]` (code + per-duration pricing), legacy `coupon`.
- Plan card → **Subscribe** (login → e-sign → form → pay).

### 8.7 Subscribe (checkout)

- Inputs: duration (only offered ones), personal billing details (first/last name, email, mobile, address, state, pin code; DOB/PAN as KYC), **business toggle** → company name + GST number (required when on), coupon code.
- Coupons: plan coupons (code → discounted price for that duration) **and** Weekly-Quiz winner coupons (`type: quizWinner`, % discount with max ₹ cap, `applicableFor`: call/membership/both, expiry) via `POST /video-quiz/validate-coupon`.
- Price breakdown: base, GST 18%, total.
- ⛔ **B01:** the old app computes this on the device and the backend trusts it. The new app must show a price **from the backend** (quote endpoint) once B01 is fixed. Until then, build the UI against the current API and mark the task blocked for release.
- On success: invoice is emailed by the backend; show a success screen → My Memberships.

### 8.8 My Memberships

`GET /memberships` → list with plan name, duration, start, expiry, status (`active`/`expired`/`cancelled`), amount paid. Active ones link to **Membership Chat**. Expired ones link to renew (Subscribe).

### 8.9 Membership Chat (user, read-only)

- `GET /chat/get/:planName?search=&limit=50` (+ older pages via the backend's pagination parameter, confirm in Phase 0).
- Admin broadcast messages per plan, with reply quotes (`replyTo`), "edited" markers, deleted messages hidden/greyed.
- No active subscription → backend error → show "You need an active {plan} membership" with a CTA to the plan.
- Search messages; tap a quoted message to scroll to it; newest at the bottom; load older on scroll up.
- Realtime: old app had none (refetch). Keep refetch on focus + pull to refresh (parity).

### 8.10 E-Sign

See [Section 14](#14-e-sign-digio). Gate for **any purchase** (call unlock or membership).

### 8.11 Live Quiz (only when `quizEnabled`)

- Visibility: `GET /quiz/settings` → `quizEnabled`; live updates via socket `quiz_settings_updated`. Hidden (tab and deep link) when disabled; **fail closed**.
- Live tab: `GET /quiz/active` for the current question; socket `join_quiz` → `new_question_active` (question, options, duration, start time) → countdown → answer via socket `submit_answer` (REST fallback `POST /quiz/submit`) → `answer_confirmed` / `answer_error`. One answer per question; late answers rejected by the server.
- `quiz_availability_changed` → disable instantly.
- History tab: `GET /quiz/history`.

### 8.12 Weekly Video Quiz (only when visible)

- Visibility: `GET /video-quiz/visibility`; socket `video_quiz_visibility_updated` (`videoQuizHidden`, `videoQuizWinnerOnly`).
- `GET /video-quiz/active` → quiz (title, description, `videoUrl`, `thumbnailUrl`, questions with 4 options and `timerSeconds` 5–120, prize info), or the user's previous attempt → scorecard.
- Stages: **No quiz** → **Watch video** → **Rules + Start** (one attempt; video locked once started) → **Questions** (per-question timer, auto-advance on timeout) → **Submit** `POST /video-quiz/submit` (answers with `selectedOption` and `timeTakenSeconds`) → **Scorecard**.
- Prize: the winner gets a coupon (`discountPercentage`, `maxDiscountRupees`, `validityDays`, `applicableFor`), usable at checkout.
- App going to the background mid-quiz: define the behaviour in `docs/flows.md` (timer keeps running server-side vs. client).
- Push `WEEKLY_QUIZ_LIVE` opens this screen.

### 8.13 Profile and account

- Profile header: name, email, phone, role badge, e-sign status.
- Menu: Change Email (`POST /auth/change-email`: new email + password, no OTP), Change Phone (`POST /auth/change-phone`: new phone + password), Change Password (`POST /auth/change-password`). All three are hidden for Google accounts until B19 is fixed, My Memberships, Support/Contact, **Appearance (System/Light/Dark)**, Legal docs, Logout, Delete Account.
- **Delete Account:** password confirmation → `POST /auth/delete-account` → scheduled deletion (grace period; login during the grace period offers cancellation). Google accounts currently cannot delete in-app (old app says "contact support") → ⛔ **B11** (Apple requires in-app deletion).

### 8.14 Contact, legal, documents

- Contact: support details + social links (LinkedIn `rajesh-kumar-sodhani-cpfa-a9b0881a`, X `rajsodhani`, Facebook `rajesh.sodhani`, YouTube `@rajsodhani`, Instagram `rajeshkumarsodhani_26`).
- Annexure A/B/C and Audit Report: static regulatory content (taken from old app source; confirm it is current, B10). Audit Report includes a "request via email" action (`mailto:`).
- Document viewer for PDFs (attachments, legal) via the in-app browser.

### 8.15 App Launch Popup

`GET /popup` → `{ isEnabled, imageUrl, targetUrl, buttonText, title, expiresAt }`. Show on launch and on return to the foreground when enabled and not expired. Image + button → open `targetUrl` (in-app browser for https only). Don't show it again in the same session after it has been dismissed (fixes repeated popups on every resume).

### 8.16 Update banner

From `/landing` `appVersion.latestVersionCode` > installed build (`expo-application`) → banner with "Update" → Play Store (`market://details?id=com.nxt.rks`, web fallback) / App Store (`itms-apps://itunes.apple.com/app/id6840279679`). Old app hid it on iOS; keep it hidden on iOS until the app is live there.
Ops note: the backend's `LATEST_APP_VERSION_CODE` env must be bumped at each release (B13).

---

## 9. Feature requirements: admin

Admin = same app, `role === "admin"`, separate tab group. Every admin screen is guarded (non-admins are redirected).

### 9.1 Admin Dashboard

- `GET /admin/dashboard-stats` → total users, calls posted today, today's revenue from unlocked calls (₹, IST day).
- `GET /plans/getAllPlans` → plan list with **Edit**, **Delete** (`DELETE /plans/delete/:planId`, with confirmation), **Chat** (opens Admin Plan Chat).
- Shortcuts: User Status, Unlocked Calls Report, Create Plan, Post Call.

### 9.2 Admin Daily Calls

- List: `GET /daily-calls/admin/all?search=&limit=50`.
- **Create call:** `POST /daily-calls` (multipart): `type=CALL`, title (also stored as scrip), price (0 = free), rationale, additionalComments, attachments (max 5, ≤10 MB each, jpg/png/gif/pdf/doc/docx). The backend ignores action/entry/target/stop-loss (always empty). It pushes to all users (`type: NEW_CALL`, `callId`).
- Editing with new files **replaces** all existing attachments.
- **Edit:** `PUT /daily-calls/:id` (multipart). **Delete:** `DELETE /daily-calls/:id` (soft delete, confirm).
- **Reply / follow-up message:** `type=MESSAGE`, `replyTo=<callId>`, price 0, the text becomes the title.
- Validation: title and price required for calls.

### 9.3 Unlocked Calls Report

`GET /admin/unlocked-calls-report?fromDate=&toDate=` (IST dates) → purchases (date, user, call, amount, payment id). Client-side search, totals, **Export to Excel** (`UnlockedCalls-{from}-{to}.xlsx`) shared through the share sheet.

### 9.4 User Status

`GET /admin/all-user?page=&limit=20&tab=<subscribed|all>&search=` with infinite scroll; debounced search; **Export all** (`exportAll=true`) to Excel (`SubscribedUsers-{date}.xlsx` / `AllUsers-{date}.xlsx`).

### 9.5 Create / Edit Plan

- Create `POST /plans/createPlan`; load `GET /plans/by-name/:planName`; update `PUT /plans/update/:planId`.
- Fields: name (unique), description, pricing per duration (monthly, quarterly, halfYearly, yearly; empty = not offered), coupons list (code + per-duration discounted prices).

### 9.6 Admin Plan Chat

`GET /chat/get/:planName`, `POST /chat/create` `{ planName, content, replyTo? }`, `PUT /chat/edit/:id`, `DELETE /chat/delete/:id` (soft). Reply, edit, delete via long-press menu; search; same thread UI as 8.9 with a composer.

---

## 10. API reference (backend endpoints used)

Base URL: `EXPO_PUBLIC_API_URL` (old `VITE_BACKEND_URL`). Auth: `Authorization: Bearer <token>`. REST base already includes `/api`. Static files: `<ORIGIN>/uploads/<file>` (rule in `docs/api-contract.md` §0.1). **Full request/response shapes: `docs/api-contract.md`.**

| Area | Method & path | Auth | Used by |
|---|---|---|---|
| Auth | POST `/auth/signup` | – | Signup |
| | POST `/auth/verify-otp` | – | Verify OTP |
| | POST `/auth/login` | – | Login |
| | POST `/auth/google` | – | Google login |
| | POST `/auth/forgot-password` | – | Forgot |
| | POST `/auth/reset-password` | – | Reset |
| | GET `/auth/me` | user | Session |
| | POST `/auth/change-email` | user | Profile |
| | POST `/auth/change-phone` | user | Profile |
| | POST `/auth/change-password` | user | Profile |
| | POST `/auth/fcm-token` `{ token, appVersion, appVersionCode, platform }` | user | Push |
| | PUT `/auth/update-kyc` | user | KYC sheet |
| | POST `/auth/delete-account` `{ password }` | user | Delete |
| | POST `/auth/delete-account/cancel` `{ email, password }` | – | Login |
| Home | GET `/landing` | – | Landing, update banner |
| | GET `/dashboard` | user | Dashboard |
| | GET `/memberships` | user | My Memberships |
| Calls | GET `/daily-calls?search&limit` | optional | Calls |
| | GET `/daily-calls/:id` | optional | Details |
| | GET `/daily-calls/context/:id` | optional | Thread |
| | GET `/daily-calls/admin/all` | admin | Admin calls |
| | POST `/daily-calls` (multipart, ≤5 files) | admin | Post call / reply |
| | PUT `/daily-calls/:id` (multipart) | admin | Edit |
| | DELETE `/daily-calls/:id` | admin | Delete |
| Plans | GET `/plans/getAllPlans` | – | Plans |
| | GET `/plans/by-name/:planName` | admin | Edit plan |
| | POST `/plans/createPlan` | admin | Create plan |
| | PUT `/plans/update/:planId` | admin | Edit plan |
| | DELETE `/plans/delete/:planId` | admin | Admin dashboard |
| Chat | GET `/chat/get/:planName?search&limit` | user (member) / admin | Chats |
| | POST `/chat/create` | admin | Admin chat |
| | PUT `/chat/edit/:messageId` | admin | Admin chat |
| | DELETE `/chat/delete/:messageId` | admin | Admin chat |
| Payment | POST `/payment/create-order` | user | Checkout |
| | POST `/payment/verify-payment` | user (incl. pending deletion) | Checkout |
| E-Sign | POST `/esign/initiate` `{ name, phone }` | user | E-Sign |
| | GET `/esign/status` | user | E-Sign |
| Quiz | GET `/quiz/settings` | – | Visibility |
| | GET `/quiz/active` | optional | Live quiz |
| | GET `/quiz/history` | user | History |
| | POST `/quiz/submit` | user | Fallback submit |
| Video quiz | GET `/video-quiz/visibility` | optional | Visibility |
| | GET `/video-quiz/active` | optional | Video quiz |
| | POST `/video-quiz/submit` | user | Submit |
| | GET `/video-quiz/my-attempt/:quizId` | user | Scorecard |
| | POST `/video-quiz/validate-coupon` | user | Checkout |
| Admin | GET `/admin/dashboard-stats` | admin | Admin dashboard |
| | GET `/admin/all-user` | admin | User status |
| | GET `/admin/unlocked-calls-report` | admin | Report |
| Popup | GET `/popup` | – | Launch popup |

Error shape (normalised by our client): `{ status, code?, message, data? }`. Timeout 15s. Retries: queries only (not mutations).

---

## 11. Realtime (Socket.IO)

**One shared socket** (`EXPO_PUBLIC_SOCKET_URL`), connected while the app is in the foreground, transports `websocket` then `polling`, reconnect with backoff; disconnect in the background.

| Client emits | Server emits | Purpose |
|---|---|---|
| `join_quiz_settings` | `quiz_settings_updated { quizEnabled, updatedAt }` | Show/hide live quiz |
| `join_video_quiz_settings` | `video_quiz_visibility_updated { … }` | Show/hide weekly quiz |
| `join_quiz` | `new_question_active { … }`, `quiz_availability_changed { quizEnabled }` | Live quiz |
| `submit_answer { questionId, selectedOption, … }` | `answer_confirmed { … }` / `answer_error { message }` | Answer |

Admin live-screen events (`join_admin_quiz`, `join_quiz_live_screen`, `admin_live_update`, `live_screen_*`) exist in the backend but are **not** used by the old mobile app → out of scope.
Socket auth for `submit_answer`: confirm in Phase 0 how the backend identifies the user (token in handshake `auth` vs. payload).

---

## 12. Push notifications

- FCM via `expo-notifications` (device FCM token, channels, foreground handling, tap routing) on both platforms (iOS needs APNs ⛔ B05). Decided over RN Firebase + notifee: one Expo module covers it. `google-services.json` (existing Firebase project `rajesh-kumar-sodhani-afb50`) is git-ignored; provide it to EAS as a file secret (`GOOGLE_SERVICES_JSON`).
- Note: on dev-client builds a cold-start tap doesn't reach JS (dev launcher drops it); verified working on a release build.
- Ask for permission **after login** with a short explanation screen first (not on cold start).
- Android channels (same IDs as the old app so the backend keeps working):
  - `rks_alerts`: "Trading Calls & Alerts", high importance, sound, vibration, public on the lock screen.
  - `default`: "General Notifications".
- Register the token: `POST /auth/fcm-token { token, appVersion, appVersionCode, platform }` on login, on token refresh, and on app version change.
- Foreground messages: in-app toast with a "View" action.
- Tap routing (cold start, background and foreground):

| Payload | Opens |
|---|---|
| `data.type === "WEEKLY_QUIZ_LIVE"` | Weekly Video Quiz |
| `data.type === "NEW_CALL"` (or any `data.callId`) | Call Details (`callId`) |
| `data.type === "NEW_MESSAGE"` | Call Details of that message (`callId`); it's a daily-call reply, not plan chat |
| `data.url` | In-app route if it matches a known path, otherwise in-app browser (https only) |
| anything else | Daily Calls |

- Logout: delete the FCM token locally; the backend has no "remove token" endpoint ⛔ B12.

---

## 13. Payments (Razorpay)

Library: `react-native-razorpay` (native SDK; needs a dev build plus an Expo config plugin).

Flow (both call unlock and membership):

1. Pre-checks: logged in → e-signed → KYC/billing complete.
2. `POST /payment/create-order` `{ amount, currency: "INR", planName?, duration?, callId?, couponCode? }` → `{ id, amount, key_id, … }`.
3. Open Razorpay Checkout with `key_id`, `order_id`, prefill (name or company name, email, contact), description ("Membership: {plan}" / "Daily Call Unlock"), brand colour `#0A161E`.
4. On success → `POST /payment/verify-payment` with `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature` + purchase and billing fields (planName, duration, callId, couponCode, amountPaid, isBusiness, companyName, gstNumber, email, mobile, address, state, pinCode, firstName, lastName).
5. Verified → success screen; refetch `/auth/me`, memberships, the call.
6. Cancel / failure → calm message, no retry loop; the user can retry.
7. **App killed between paying and verifying:** keep a pending order in storage and retry verification on next launch (the old app lost these).

⛔ **B01**: the amount must come from the backend, not the device. Test key available (`rzp_test_…` in the old `.env`); live key needed for release (B14).

The steps above are the **Android** flow. iOS uses the website instead (13.1).

### 13.1 iOS: pay on the website (one-time handoff code)

Decided 2026-12-17 (D10). On iOS the app never shows Razorpay. Tapping unlock on a call or buy on a membership sends the user to a **new page on the functional website** (`/Users/safe/Documents/GitHub/rks_frontend`, route `/ios-checkout`; confirm which host serves it, e.g. `https://rajeshkumarsodhani.com/ios-checkout`). The website signs the user in automatically, takes the payment with the existing Razorpay code, and sends them back to the app. Android is unchanged.

**How the website knows who the user is**

Today the website keeps a JWT in `localStorage` under `TOKEN` (`src/context/AuthContext.tsx`, `src/lib/api.tsx`) and calls `/auth/me`; the backend issues 30-day JWTs and checks them as `Bearer` tokens (`src/middleware/auth.middleware.js`, with `tokenVersion` and `accountStatus` checks). So the website only needs a valid JWT for the same user. The app hands it over with a **one-time code**, never the JWT itself:

1. **App:** user taps the unlock / buy button (iOS only).
2. **App → backend:** `POST /api/auth/web-handoff` with the normal `Bearer` JWT and the target: `{ type: "call", id }` or `{ type: "membership", planName, duration? }`.
3. **Backend:** creates a random code (32 bytes, URL-safe), stores only its **SHA-256 hash** with `userId`, `target`, `expiresAt` (60–120 s), `usedAt: null`; returns `{ code }`.
4. **App:** opens `https://<site>/ios-checkout?code=<code>` in **Safari** (`Linking.openURL`), not a WebView.
5. **Website `/ios-checkout`:**
   - reads `code`, then removes it from the address bar at once (`history.replaceState`)
   - `POST /api/auth/web-handoff/redeem` `{ code }` → backend checks the hash exists, is unused and unexpired, marks it used, checks the account is active, and returns a normal JWT (same as login, includes `tokenVersion`) plus the target
   - saves the JWT with the existing `setToken()`; the site is now signed in as that user
   - runs the same pre-checks as the website already does (e-sign via `/esign-setup`, KYC / billing details), then shows the call or membership with the existing Razorpay checkout (server-priced, B01)
6. **After payment:** the existing `verify-payment` unlocks the call / activates the membership. The page shows "Payment complete" and a **Return to app** button that opens `rks://` (the app's scheme in `app.config.ts`).
7. **App:** on returning to the foreground (AppState `active`), refetch `/auth/me`, memberships and the call, so the content appears unlocked.

**Why not put the JWT in the URL:** URLs end up in browser history, server / Vercel logs and `Referer` headers. A 30-day JWT in a leaked link is a month of account access; a used or expired one-time code is worth nothing.

**Security rules**
- Code: single use, 60–120 s lifetime, stored hashed, MongoDB TTL index on `expiresAt` so old codes delete themselves.
- Redeem is `POST` only, rate-limited (per IP), and returns the same error for unknown, used and expired codes.
- `/ios-checkout` sets `Referrer-Policy: no-referrer` and loads no third-party scripts before the code is removed from the URL.
- Only `https` links; the target from the backend (not from the URL) decides what is shown.

**Edge cases**

| Case | What happens |
|---|---|
| Code missing, expired or already used | Show the normal website login (existing AuthDialog), then continue to the same call / membership (target kept in the URL as `?type=&id=`, no secrets) |
| Website already signed in as a **different** user | The code's user wins: replace the stored token |
| Call already unlocked / membership already active | Skip payment: "Already unlocked" + Return to app |
| User closes Safari without paying | Nothing changes; the app stays as it was |
| Account deleted, deactivated or pending deletion | Redeem refuses, like the `protect` middleware |
| User pays but never taps Return to app | The app picks it up on its next foreground refetch |

**App Review risk (India):** outside the US, Apple's guideline 3.1.1 does not allow a button in the app that sends users to pay for digital content elsewhere. A button on each call / membership that opens a website checkout can be rejected. Keep the wording neutral, describe the flow honestly in the review notes, and have the reader-style fallback ready (no purchase button on iOS; users buy on the website directly) if Apple rejects.

---

## 14. E-Sign (Digio)

**Backend (exists):** `POST /esign/initiate { name, phone }` builds the agreement PDF, uploads it to Digio (Aadhaar sign, expires in 10 days), stores `eSignDocumentId`, sets `eSignStatus: pending`, and returns `{ documentId, identifier }` or `{ alreadySigned: true }`. `GET /esign/status` asks Digio and updates the user. `POST /esign/webhook` lets Digio mark completion.

**New app flow:**

1. Triggered only when the user starts a purchase and `eSignStatus !== 'signed'` (always re-read `/auth/me`).
2. Explainer screen: what the agreement is and why (SEBI requirement), with name and phone **pre-filled from the profile** (editable, validated: 10-digit Indian mobile).
3. `POST /esign/initiate` → if `alreadySigned`, continue the purchase.
4. Open Digio's **hosted signing page** in `react-native-webview` with a `redirect_url` we control (e.g. `https://<backend>/esign/done` or an app scheme). ⛔ B03: confirm the hosted URL format, redirect support and sandbox environment with Digio.
5. When the WebView navigates to the redirect URL, or the user closes it → call `GET /esign/status` automatically, then poll briefly (e.g. every 3s for 30s) because the webhook may lag.
6. `signed` → continue the original purchase. `pending` → "We're confirming your signature" with a "Check Again" button. Cancelled → back to the explainer.
7. The Digio environment (sandbox/production) comes from config, never hardcoded.

Backend gap: webhook authenticity is not verified (B02).

---

## 15. Environments and configuration

| Env | API | Socket | Razorpay | Digio | Firebase |
|---|---|---|---|---|---|
| `development` | local / LAN backend | same | test key | sandbox ⛔ B03 | dev project or same |
| `preview` (internal testers) | staging/test backend | same | test key | sandbox | same |
| `production` | live backend | live | **live key** ⛔ B14 | production | production |

- Config via `app.config.ts` + EAS environment variables (`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SOCKET_URL`, `EXPO_PUBLIC_RAZORPAY_KEY_ID`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_DIGIO_ENV`).
- **No secrets in the app** (Razorpay secret, Digio credentials, Firebase admin key stay on the backend). Public keys only.
- Android cleartext HTTP is allowed **only** in `development` (the old app allowed it in production).
- App identity: `com.nxt.rks` (Android package and iOS bundle ID; confirm iOS in B06), name "RKS", version **1.20**, Android versionCode **21** (decided 2026-12-14).

---

## 16. Quality, security and accessibility standards

**Security**
- Token in SecureStore only; never logged.
- HTTPS everywhere outside development.
- Validate every external URL before opening (https only, from known hosts for in-app routes).
- Prevent screenshots on paid content? **Decision needed** (old app didn't; B17).
- Release builds: Hermes, minified; Android R8/proguard rules for Razorpay and Firebase.

**Reliability**
- Every screen: loading skeleton, empty state, error with retry, offline banner.
- Pull to refresh on lists; refetch on focus and app resume.
- Mutations disable their buttons while pending (no double payments or double posts).

**Accessibility**
- Contrast AA in both themes; touch targets ≥ 44pt; `accessibilityLabel` on icon buttons; Dynamic Type up to 1.3× without broken layouts; screen-reader order checked on key flows.

**Performance**
- FlashList for long lists; image caching; cold start < 2.5s on a mid-range Android.

**Testing**
- Unit: API client, price display, date (IST) helpers, notification routing, guards.
- Component: forms (auth, subscribe, admin call).
- E2E smoke (Maestro): login → calls → unlock (test payment) → logout; admin post call.
- Manual device matrix: 1 low-end Android (API 24–28), 1 recent Android (API 34+), 1 iPhone (latest iOS), 1 older iPhone.

---

## 17. Blockers: what we need from the developer / client

Tasks that depend on these are marked `⛔ BLOCKED (Bxx)` in the task list. Work around them where possible (mock, feature flag) so development keeps moving.

| ID | Blocker | What we need | From | Blocks |
|---|---|---|---|---|
| **B01** | **Prices are set by the device** (critical, see 18.1) ✅ **Fixed in backend (uncommitted), awaiting client test**, see `docs/backend-changes.md` | Backend change: compute the amount server-side (plan × duration, coupon, GST) and/or a quote endpoint; reject mismatched amounts | Claude (backend, after client approval) | Release of all purchase flows |
| B02 | Digio webhook not verified ✅ **Fixed in backend (uncommitted), awaiting client test**, see `docs/backend-changes.md` | Backend: verify the Digio webhook signature / allow-list | Claude (backend, after client approval) | E-sign release |
| B03 | Digio setup ✅ **Resolved 2026-12-11**: sandbox creds in `rks-test.env`; client signed with a real Aadhaar OTP in the sandbox  | | |
| B04 | Google sign-in ✅ **Resolved 2026-12-11** (Android): Web, iOS and Android clients exist for `com.nxt.rks` (Play signing `C3:E2…`, a client for `1F:18…`, debug `5E:8F…`). **Note 2026-12-14:** the real Play upload key is `RKS.jks` (alias `key0`, SHA-1 `0A:54:0B:E6…`, confirmed in Play Console and stored in EAS), not `1F:18…`. Play-installed builds are re-signed with `C3:E2…`, so Google sign-in works there; an APK signed with `RKS.jks` and installed directly would need an OAuth client for `0A:54…`. **Before release:** complete Branding and publish the consent screen (now Testing, test users only) | | | |
| B05 | Firebase iOS + APNs ✅ **Keys done 2026-12-16**: iOS app `com.nxt.rks` registered in Firebase, `GoogleService-Info.plist` downloaded (client holds it; add as EAS file secret), APNs key uploaded for development + production. Code gap below still open (T8.4) | Register the iOS app in Firebase → `GoogleService-Info.plist`; APNs auth key (.p8) uploaded to Firebase; confirm `google-services.json` matches `com.nxt.rks`. **Code gap found 2026-12-16:** `src/services/push.ts` uses `getDevicePushTokenAsync()`, which returns a raw APNs token on iOS, but the backend sends through Firebase Admin and needs an FCM token. Fix in T8.4 | Client (keys, steps in §17.1) + Claude (T8.4) | iOS push |
| B06 | Apple account | Apple Developer team access (or EAS credentials), bundle ID confirmation, App Store Connect record. **Previous rejection received 2026-12-16:** iOS App 1.0 (1), submitted 2026-12-03 under team Sodhani Capital Limited, app name "Rajesh Kumar Sodhani". Rejected under **2.1 Information Needed / 2.1.0 App Completeness**, not a policy breach. Before resubmitting, put in App Review Notes: (1) a screen recording from a physical iPhone that starts at app launch and shows signup, login, account deletion and access to paid content; (2) the app's purpose and audience; (3) setup steps plus demo logins for **both user and admin**; (4) external services (Razorpay, Digio, Firebase, Google sign-in, the RKS backend); (5) regional differences or confirmation that there are none; (6) regulatory proof (SEBI registration certificate). Apple's tips also flag 3.1.1 (IAP), so B11c still applies | Client | iOS builds and submission |
| B07 | Google Play | Play Console access, `RKS.jks` passwords + key alias, whether Play App Signing is enabled (upload key vs app signing key) | Client | Android release · **Client will handle Play Console/signing themselves (2026-12-11)** |
| B08 | Brand assets ✅ **Closed 2026-12-11**: client decision, keep the one light PNG logo; no vector or dark logo | | | |
| B09 | Design sign-off ✅ **Approved 2026-12-11** by the client | | | |
| B10 | Legal content ✅ **Closed 2026-12-11**: Annexures and Audit Report removed from the app | | | |
| B11 | Apple App Review risks ✅ **Decided 2026-12-16** by the client: (a) build Sign in with Apple on iOS (T8.3); (b) Google (and Apple) accounts delete in the app, confirmed by a one-time code sent to the account's email (T8.2); (c) ~~Apple In-App Purchase for all purchases on iOS (T8.5)~~ **changed 2026-12-17 (D10):** iOS purchases open the website checkout (§13.1, T8.7); no IAP. Review risk under 3.1.1 accepted by the client. Original question: | Decisions on: (a) **Sign in with Apple** (needed when Google sign-in is offered, guideline 4.8); (b) **in-app account deletion for Google accounts** (5.1.1(v)); (c) whether selling memberships/call unlocks via Razorpay is acceptable on iOS or needs In-App Purchase (3.1.1). Each may need backend work | Client + backend developer | iOS approval |
| B12 | Push token cleanup ✅ **Fixed in backend (uncommitted), awaiting client test**, see `docs/backend-changes.md` | Backend endpoint to remove an FCM token on logout (otherwise logged-out devices keep getting pushes) | Claude (backend, after client approval) | Logout completeness |
| B13 | Version config | Bump `LATEST_APP_VERSION` / `LATEST_APP_VERSION_CODE` on the backend at release | Backend / ops | Update banner |
| B14 | Production keys | Razorpay **live** key, production API/socket URLs, production Digio | Client | Production build |
| B15 | Test accounts | One user and one admin test account on the test backend; test data (plans, calls, a live quiz) | Claude (backend, after client approval) | Phase 3+ testing |
| B16 | Crash reporting | Yes/no for Sentry (or Firebase Crashlytics) | Client | Phase 6 |
| B17 | Screenshot protection ✅ **Decided 2026-12-11**: yes, on Daily Calls, Call Details and Membership Chat (done, T3.3.6) | | | |
| B18 | Signup OTP gaps ✅ **Fixed in backend (uncommitted), awaiting client test**, see `docs/backend-changes.md` | Backend: a **resend OTP** endpoint; let an unverified email sign up again; make login reject unverified accounts (today it doesn't check `isVerified`) | Claude (backend, after client approval) | T3.1.3 resend; signup recovery |
| B19 | Google accounts can't change email/phone ✅ **Fixed in backend (uncommitted), awaiting client test**, see `docs/backend-changes.md` | Backend: `change-email` / `change-phone` require a password and return 500 for Google accounts. Needs an OTP- or session-based path | Claude (backend, after client approval) | T3.8.2 for Google users (hidden until fixed) |
| B20 | **App Links (deferred by client 2026-12-16, do later)**: tapping a `rajeshkumarsodhani.com/daily-calls/<id>` link should open the call in the app when installed, else the website | (1) `android.intentFilters` with `autoVerify` for `https://rajeshkumarsodhani.com` and `https://www.rajeshkumarsodhani.com`, path prefix `/daily-calls/` in `app.config.ts` (new store build); (2) `/.well-known/assetlinks.json` on both hosts (in whichever of `/Users/safe/Documents/GitHub/rks_frontend` or `rks-website` serves `rajeshkumarsodhani.com`; check first), package `com.nxt.rks`, SHA-256 of the **Play app signing key** (Play Console → App integrity), served over https with no redirect; (3) route `/daily-calls/[id]` → `/calls/[id]` in the app; (4) iOS: `associatedDomains` + `apple-app-site-association` with the iOS submission | Client (website deploy, Play fingerprint) + Claude (app) | Shared call links opening the app |
| B21 | EAS access to the Apple team ✅ **Done 2026-12-16**: App Store Connect API key (Admin) created; Key ID, Issuer ID and Team ID held by the client; App Store record bundle ID confirmed `com.nxt.rks` | An App Store Connect API key (Admin or App Manager) **or** an Apple ID invited to the team, so EAS can create certificates and provisioning profiles, build and submit. Confirm the App Store record's bundle ID is `com.nxt.rks` (steps in §17.1) | Client | T0.3.6, T6.2, every iOS build |
| B22 | Sign in with Apple key ✅ **Done 2026-12-16**: capability enabled on `com.nxt.rks`; key (.p8) + Key ID held by the client | "Sign in with Apple" turned on for the App ID `com.nxt.rks`, plus a Sign in with Apple key (.p8) with its Key ID and the Team ID. The backend needs it to revoke Apple tokens when an account is deleted | Client | T8.3 release |
| B23 | SEBI registration certificate | PDF of the SEBI registration (Research Analyst / Investment Adviser) to attach in App Review, as Apple asked for item 6 | Client | T7.2.2 |
| B24 | ⏸ **Not needed while D10 stands (2026-12-17, iOS pays on the website).** In-App Purchase setup (2026-12-16: Paid Apps Agreement status **New**, not yet accepted; needs the Account Holder; pricing/coupon decisions sent to management) | In App Store Connect: Paid Apps Agreement signed, bank and tax details complete; an In-App Purchase key (.p8) for the backend to verify purchases; App Store Server Notifications URL set; products created once T8.5.1 decides the product list | Client | T8.5 |
| B25 | Sign in with Apple for the website (asked 2026-12-18) | A **Services ID** (e.g. `com.nxt.rks.web`) with Sign in with Apple, grouped with the primary App ID `com.nxt.rks`, the website domain(s) and the return URL `https://<website>/auth/apple/callback` (§8.3a step 1). Send the Services ID | Client | T8.3.7 |

### 17.1 iOS: how the client gets each item (B05, B21–B24)

Done by an **Account Holder or Admin** of the Apple Developer team (Sodhani Capital Limited). Send `.p8` files and IDs privately (not by email in plain text, not in git); EAS stores them as secrets. A `.p8` downloads **only once**: keep a safe copy.

1. **B21 EAS access** (pick one):
   - **API key (recommended):** App Store Connect → Users and Access → Integrations → App Store Connect API → Team Keys → "+" → role **Admin** (EAS needs it to create certificates) → download the `.p8`; note the **Key ID** and **Issuer ID**. Also note the **Team ID** (developer.apple.com → Membership).
   - **Or** invite the developer's Apple ID: Users and Access → "+" → role Admin (or App Manager with Certificates/Profiles access); they then sign in with `eas build` / `eas credentials`.
   - Confirm in App Store Connect → the app → App Information that the **Bundle ID** is `com.nxt.rks`.
2. **B22 Sign in with Apple:** developer.apple.com → Certificates, IDs & Profiles → Identifiers → `com.nxt.rks` → tick **Sign In with Apple** → Save. Then Keys → "+" → name "RKS Sign in with Apple" → tick Sign In with Apple → Configure → primary App ID `com.nxt.rks` → Register → download the `.p8`; send the Key ID.
3. **B05 APNs key + Firebase iOS app:**
   - developer.apple.com → Keys → "+" → tick **Apple Push Notifications service (APNs)** → environment "Sandbox & Production" → download the `.p8`, note the Key ID. (One key can carry both APNs and Sign in with Apple, but separate keys are easier to rotate.)
   - Firebase console → project `rajesh-kumar-sodhani-afb50` → Project settings → Add app → iOS → bundle ID `com.nxt.rks`, App Store ID `6840279679` → download **`GoogleService-Info.plist`** (skip the SDK steps).
   - Same project → Project settings → Cloud Messaging → Apple app configuration → **APNs Authentication Key** → upload the APNs `.p8` with Key ID + Team ID.
4. **B23 SEBI certificate:** PDF of the SEBI registration certificate (number, entity name, validity), plus any document linking the registration to Sodhani Capital Limited / Rajesh Kumar Sodhani. Attached in App Review Information.
5. **B24 In-App Purchase:**
   - App Store Connect → Business (Agreements, Tax, and Banking) → sign the **Paid Apps Agreement**, add bank account and tax forms (status must be Active).
   - Users and Access → Integrations → **In-App Purchase** → generate key → download the `.p8`, note the Key ID (the backend uses it with the Issuer ID to verify purchases).
   - The app → App Information → **App Store Server Notifications**: Production + Sandbox URL (we provide the backend URL, T8.5.4), Version 2.
   - Users and Access → Sandbox → Test Accounts: create one sandbox Apple account for testing.
   - Products are created after T8.5.1 decides the list.
6. **B15 demo accounts:** one user (with an active membership and an unlocked call) and one admin on the production backend, for the review notes.

---

## 18. Backend issues found during analysis

Claude fixes these in `rks_backend`, **one change at a time, each approved by the client before it's made**.

1. **B01: Payment amount comes from the client (critical).** `POST /payment/create-order` uses `amount` from the request body. `verify-payment` checks that the order belongs to the user and the plan/duration/callId, but **does not check that the amount matches the plan price, coupon and GST**. A modified client can buy any plan or call for ₹1. GST (18%) and coupon maths currently live in the app. → ✅ fixed (uncommitted).
2. **B02: Digio webhook unauthenticated.** `POST /esign/webhook` marks a user signed for any posted document ID with status `completed`, without verifying the sender. → ✅ fixed (uncommitted).
3. **Plan coupons are public.** `GET /plans/getAllPlans` (no auth) returns `coupons[]` with codes and prices, so anyone can read every coupon code. Suggest a validate-coupon endpoint and hiding codes.
4. **B12: no FCM token removal** endpoint for logout. → ✅ fixed (uncommitted).
5. **Google accounts can't self-delete** (password-only deletion), which is an App Store compliance issue (B11).
6. `/auth/update-kyc` is registered for both PUT and POST (harmless; use PUT).
7. The old app's Digio integration hardcoded `production`; the backend should be able to switch Digio environments via env.
8. **B18:** login doesn't check `isVerified`; no resend-OTP endpoint; an unverified user whose OTP expired can't sign up again (409). → ✅ fixed (uncommitted).
9. **B19:** change-email / change-phone / change-password call `bcrypt.compare` on an undefined password for Google accounts → 500. → ✅ fixed (uncommitted).
10. `PUT /daily-calls/:id` passes `req.body` straight into the update (admin-only, but any field can be overwritten, e.g. `isDeleted`). → ✅ fixed (uncommitted).
11. Search parameters (`/daily-calls`, `/chat/get`) are used as raw regular expressions (special characters can error or be slow); they should be escaped. → ✅ fixed (uncommitted).
12. Plan names are the key for memberships and chat; renaming a plan orphans existing members' access.
13. Push titles/bodies contain emoji and "!" ("New Trading Call Posted! 📢"), against the brand voice. Change them in the backend.
14. Video quiz `announcement` strings contain emoji/"!"; the app will not display them verbatim.
15. `change-password` doesn't bump `tokenVersion`, so other devices stay signed in after a password change.

---

## 19. Development phases and task list

Estimates are rough working days for one developer. Each phase ends with a **demo on real devices**.

### Phase B: Backend fixes (in parallel; client tests locally and commits)

- [x] TB.1 (2026-12-09) B01 server-side pricing: `/payment/quote`, server-priced `create-order`, legacy amount matching, coupon from order notes (+9 tests)
- [x] TB.2 (2026-12-09) B02 Digio webhook confirmed with Digio API; `DIGIO_BASE_URL` env (+1 test)
- [x] TB.3 (2026-12-09) B12 `POST /auth/fcm-token/remove` (+2 tests)
- [x] TB.4 (2026-12-09) B18 `POST /auth/resend-otp`, re-signup for unverified emails, optional `REQUIRE_EMAIL_VERIFICATION` (+2 tests)
- [x] TB.5 (2026-12-09) B19 `POST /auth/action-otp`; Google-safe change-phone/email/password (+3 tests)
- [x] TB.6 (2026-12-09) Escape search regex; protect fields on call edit
- [ ] TB.7 Client tests every change locally (steps in `docs/backend-changes.md`) and commits
- [ ] TB.8 Deploy to the test server, then production (before the new app's purchase flows go live)
- [x] TB.9 Decide the "Not changed" items in `docs/backend-changes.md` (public coupon codes, push copy, Google account deletion, plan rename)

### Phase 0: Specification and project setup (≈3 days)

**0.1 Build guide**
- [x] T0.1.1 Analyse `rks_mobile`, backend routes/models and the brandbook (2026-12-09)
- [x] T0.1.2 Write `RKS_APP_BUILD_GUIDE.md` (this file) (2026-12-09)
- [ ] T0.1.3 Client reviews this guide and answers the decisions/blockers in Section 17

**0.2 Requirements spec (Phase 0a)**
- [x] T0.2.1 (2026-12-09) `docs/api-contract.md`: for every endpoint in Section 10, the exact request body, response JSON, error codes (read from backend controllers)
- [x] T0.2.2 (2026-12-09) `docs/flows.md`: user flows (auth, unlock call, subscribe, e-sign, quizzes, delete account) and admin flows, with improved designs where the old flow was poor
- [x] T0.2.3 (2026-12-09) Confirm open behaviours. Answers: calls/chat page with `limit` + `beforeId`; login doesn't check verification (B18); change-email has no OTP and needs a password (B19); socket auth = `handshake.auth.token`; `NEW_MESSAGE` = daily-call reply → Call Details; weekly quiz timer doesn't pause (flows F5)
- [x] T0.2.4 (2026-12-09) Client sign-off on `flows.md` (answers in flows §18)

**0.3 Project scaffold**
- [x] T0.3.1 (2026-12-09) Create the Expo app (TypeScript, Expo Router) in `rks_react_native_project`
- [x] T0.3.2 (2026-12-09) ESLint + Prettier + strict TS + path aliases + folder structure from Section 5
- [x] T0.3.3 (2026-12-09) `app.config.ts` with environments; `eas.json` profiles (development / preview / production)
- [x] T0.3.4 (2026-12-09) Set package/bundle ID `com.nxt.rks`, app name, version 1.20 (was 2.0.0 until 2026-12-14), versionCode 21
- [x] T0.3.5 (2026-12-09) First development build installed on Android (emulator, API 37; physical phone pending)
- [ ] T0.3.6 First development build on an iOS device ⛔ BLOCKED (B06)
- [x] T0.3.7 (2026-12-09) Git repository initialised, `.gitignore` (no secrets, no keystores)

### Phase 1: Design system (≈4 days)

**1.1 Tokens and theme**
- [x] T1.1.1 (2026-12-09) Colour tokens (light final, dark draft) in `src/theme`
- [x] T1.1.2 (2026-12-09) Typography tokens + load Inter Tight, Instrument Serif Italic, Inter, JetBrains Mono
- [x] T1.1.3 (2026-12-09) Spacing, radius, motion tokens
- [x] T1.1.4 (2026-12-09) `ThemeProvider` + `useTheme()`; System/Light/Dark preference persisted; status bar and navigation bar follow the theme
- [x] T1.1.5 (2026-12-09) Contrast check of all text pairs (AA) in both themes (`npm run check:contrast`; added `successText`; light gold decorative only, see `docs/theme.md`)
- [x] T1.1.6 (2026-12-09) Dark palette approved by client

**1.2 Components**
- [x] T1.2.1 (2026-12-09) Text (variants incl. gold italic phrase, mono label), Heading with phrase support
- [x] T1.2.2 (2026-12-09) Button (primary navy / secondary / ghost / destructive; loading; icon `↗`), IconButton (round)
- [x] T1.2.3 (2026-12-09) Card, Pill / Chip, Badge / Status tag, Divider
- [x] T1.2.4 (2026-12-09) TextInput, PasswordInput, OTPInput, Select / segmented control, Switch, Checkbox
- [x] T1.2.5 (2026-12-09) Bottom sheet, Confirm dialog, Toast
- [x] T1.2.6 (2026-12-09) Screen container (safe area), Header with back, Tab bar
- [x] T1.2.7 (2026-12-09) Skeleton, Empty state, Error state, Offline banner
- [x] T1.2.8 (2026-12-09) Brand pieces: Arch, Credentials ticker, SEBI line, logo component (light/dark)
- [x] T1.2.9 (2026-12-11) Dark-mode logo: not needed (client decision). One light PNG logo everywhere; on a white plate in dark mode
- [x] T1.2.10 (2026-12-09) Component gallery screen (dev only, `/dev/gallery`) to review every component in both themes
- [x] T1.2.11 (2026-12-09) App icon (adaptive + monochrome) + light/dark splash from `RKS Logo 1024.png` (`npm run generate:icons`; redo with the vector logo, B08)
- [x] T1.2.12 (2026-12-11) Design sign-off on the component gallery: approved by the client

### Phase 2: Core plumbing (≈4 days)

**2.1 API layer**
- [x] T2.1.1 (2026-12-09) axios client: base URL from config, bearer token, 15s timeout, normalised errors
- [x] T2.1.2 (2026-12-09) Forced logout on `ACCOUNT_DEACTIVATED` / `TOKEN_REVOKED`
- [x] T2.1.3 (2026-12-09) Typed endpoint functions + TanStack Query setup (focus/resume refetch, retry policy)
- [x] T2.1.4 (2026-12-09) Multipart upload helper (admin attachments)

**2.2 Session**
- [x] T2.2.1 (2026-12-09) SecureStore token storage; session store (zustand)
- [x] T2.2.2 (2026-12-09) Restore session on launch (`/auth/me`) with splash hold
- [x] T2.2.2a (2026-12-15) Animated splash after the native one (`features/splash/AnimatedSplash.tsx`): logo fades in 0.9 → 1, gold line + shine, fades into the app (~1.15s); Reduce Motion = plain fade; launch popup waits for it
- [x] T2.2.3 (2026-12-09) Refetch user on app resume

**2.3 Navigation and guards**
- [x] T2.3.1 (2026-12-09) Route groups: auth / user drawer / admin drawer / shared; drawer content by role
- [x] T2.3.2 (2026-12-09) Role routing (admin vs user home), admin guard
- [x] T2.3.3 (2026-12-09) "Auth required → resume action after login" mechanism
- [x] T2.3.4 (2026-12-09) E-sign guard + KYC guard hooks for purchases
- [x] T2.3.5 (2026-12-09) Android back behaviour (close sheet → back → double-press exit)
- [x] T2.3.6 (2026-12-09) Deep-link scheme + route mapping (for push and popup links)

**2.4 Realtime and app services**

> Phase 2 note (2026-12-09): every drawer and stack route exists with a placeholder body (`src/components/navigation/PlaceholderScreen.tsx`); Phase 3/4 replace the bodies. Drawer comes from `expo-router/drawer` (Expo Router 58 bundles React Navigation; do not install `@react-navigation/*` separately).
- [x] T2.4.1 (2026-12-09) Single Socket.IO service (foreground only, reconnect)
- [x] T2.4.2 (2026-12-09) Quiz visibility store (`/quiz/settings` + `quiz_settings_updated`, fail closed)
- [x] T2.4.3 (2026-12-09) Video quiz visibility store (`/video-quiz/visibility` + socket)
- [x] T2.4.4 (2026-12-09) Network status + offline banner
- [x] T2.4.5 (2026-12-09) IST date helpers; currency formatter (₹)

### Phase 3: User features (≈15 days)

**3.1 Authentication**
- [x] T3.1.1 (2026-12-10) Login (email) + validation + errors. Auth screens are one modal stack in `src/app/(auth)/`; tested end to end against the local backend + test DB with Ethereal email (`docs/email-testing.md`)
- [x] T3.1.2 (2026-12-10) Pending-deletion login → cancel deletion flow
- [x] T3.1.3 (2026-12-10) Signup → Verify OTP (expiry countdown; resend via `/auth/resend-otp`)
- [x] T3.1.4 (2026-12-10) Forgot password → Reset password
- [x] T3.1.5 (2026-12-11) Google sign-in: `@react-native-google-signin/google-signin`, "Continue with Google" on Sign In and Create Account (`src/features/auth/GoogleSignIn.tsx`) → `POST /auth/google`. Android dev build tested: signed in as a Google test user. iOS untested (needs B06). Cloud consent screen still in Testing; publish before release
- [ ] T3.1.6 Sign in with Apple: decided 2026-12-16, tracked as T8.3
- [x] T3.1.7 (2026-12-10) Logout (clear session, cache, socket, push token via `/auth/fcm-token/remove`)

**3.2 Landing and Dashboard**
- [x] T3.2.1 (2026-12-10) Landing (brand hero, arch portrait, credentials ticker, vision, market setup, plan groups, social links). Portrait is `assets/images/rks-portrait.png` from the RKS website for now; swap for the brandbook portrait when B08 arrives. Plan prices and the old "80% success ratio" / "100%" copy are left out (brand voice; live prices are on Plans)
- [x] T3.2.2 Update banner (Android only for now) (built 2026-12-10, `features/home/UpdateBanner.tsx`; correctly hidden today because the backend's `LATEST_APP_VERSION_CODE` (19) is below this build (21); not yet seen showing) **Tested 2026-12-11 (seeded test data):** banner shows "A new version is available. Version 2.0.1" with `LATEST_APP_VERSION_CODE=22` in `rks-test.env`.
- [x] T3.2.3 App Launch Popup, shown on every app open and resume per client decision F7 (built 2026-12-10, `features/home/LaunchPopup.tsx`; not yet seen showing because the popup is disabled in the test DB) **Tested 2026-12-11 (seeded test data):** shows on cold start and again on every resume (also after returning from Chrome); close works. Note: the popup is hidden while `expiresAt` is in the past, which the admin panel clears when scheduled expiry is turned off.
- [x] T3.2.4 (2026-12-10) User Dashboard (tested with the local backend; memberships open `/plan-chat/[planName]`, a placeholder until T3.4.6)

**3.3 Daily Calls**
- [x] T3.3.1 Calls list (search, refresh, locked/unlocked cards, CALL vs MESSAGE). Chat-style inverted FlatList, `beforeId` paging, IST day separators, Jump to latest / New calls, search → jump + highlight.
- [x] T3.3.2 Call details + thread context. Reply quotes jump to the parent in the feed (loads older pages, up to 10, then falls back to Call Details); 404 → "Not available".
- [x] T3.3.3 Attachments. Images open in the in-app viewer; PDF/DOC open in the phone's own viewer for now (an in-app PDF viewer needs a native module, so it comes with the T3.6 WebView rebuild). Not yet seen with real attachments (no test call has any). **Tested 2026-12-11 (seeded test data):** seeded free call with chart.png (opens in the in-app viewer) and research-note.pdf (opens in Chrome, the phone's viewer).
- [x] T3.3.4 KYC sheet (`/auth/update-kyc`). Investor verification screen `/verification`: Step 1 PAN + DOB (DD/MM/YYYY mask; no date picker installed); Step 2 e-sign shown, disabled until T3.6.
- [x] T3.3.5 Unlock call flow (auth → e-sign → KYC → pay → refresh). Tested end to end with Razorpay test mode on Android: checkout sheet (server quote) → Razorpay → verify → call shows Purchased + rationale. The e-sign step itself is T3.6.
- [x] T3.3.6 (2026-12-11) Screenshot protection on Daily Calls, Call Details and Membership Chat (`expo-screen-capture`, `src/lib/screenCapture.ts`, focus-based so it lifts on other screens). Tested on Android: those screens capture black, Profile captures normally. iOS can't block screenshots, only hides recordings

**3.4 Memberships and checkout**
- [x] T3.4.1 Plans list. "From ₹…/month", durations with list prices, Active badge with Open Chat / Renew; Subscribe runs the purchase gate and resumes after sign-in or verification.
- [x] T3.4.2 Subscribe form (duration, billing, business/GST). `/subscribe/[planName]`: duration pills, Individual/Business, prefilled from profile, state picker, GSTIN/PIN/mobile checks. Pay waits for T3.5.
- [x] T3.4.3 Coupons: plan coupons + quiz-winner coupon. Codes are checked through `/payment/quote` (the server decides plan vs winner coupon), and a "Use your quiz reward" chip appears from `/video-quiz/active`. Invalid code tested; a valid plan coupon and a winner coupon not yet tested (no test data). **Tested 2026-12-11 (seeded test data):** plan coupon SEEDTEST10 → ₹900 + ₹162 GST = ₹1,062; quiz reward chip SEEDWIN20 (20%) → ₹800 + ₹144 = ₹944, replacing the plan coupon. Paying with a coupon not run (would redeem the reward).
- [x] T3.4.4 Price breakdown from `POST /payment/quote` (re-quote on duration/coupon change)
- [x] T3.4.5 My Memberships (active/expired, renew). Seen with an active membership after a test payment; the Dashboard shows each plan once (latest expiry) when a renewal stacks a second period.
- [x] T3.4.6 Membership Chat (read-only, search, reply quotes, load older). Messages, day separator and 403 "Members only" seen; reply jumps, search and loading older pages not yet tested (only one test message). **Tested 2026-12-11 (seeded test data):** 45 seeded messages over 3 days: day separators, reply quotes, tapping the #7 quote from #40 loads older pages and jumps to it; search "ZEBRA" finds #7 and jumps to it.
- [x] T3.3/T3.4 realtime: calls feed and plan chat update live from socket events (`daily_call_changed`, `chat_message_changed`, backend change in `docs/backend-changes.md`, uncommitted) and catch up on every reconnect (app back in the foreground). Tested 2026-12-10: a new call and a plan message appeared instantly. Pull-to-refresh added but not confirmed on Android's inverted lists.

**3.5 Payments**
- [x] T3.5.1 Razorpay native module + Expo config plugin; test on Android. `react-native-razorpay` 3.0.0 (new architecture), ProGuard rules via `expo-build-properties`; dev client rebuilt.
- [ ] ~~T3.5.2 Razorpay on iOS~~: dropped 2026-12-16. iOS pays on the website (§13.1, T8.7, decided 2026-12-17); Razorpay stays Android-only in the app
- [x] T3.5.3 Create order → checkout → verify → success/failure screens. `usePay` + `/payment-result`; tested in test mode: cancel (toast), call unlock, plan subscription (result screen, invoice email, renewal extends the expiry).
- [~] T3.5.4 Pending-verification recovery after app kill. Built: payment saved on the device from order to verify, re-verified on app start/resume, dropped after 7 days or if never paid. Not yet tested by killing the app between Razorpay success and verify.
- [ ] T3.5.5 Production go-ahead ⛔ BLOCKED (B14; B01 fix must be committed + deployed)

**3.6 E-Sign**
- [x] T3.6.1 (2026-12-11) Explainer + prefilled form. Step 2 of `/verification`: name (eSignName ‖ name) and Aadhaar-linked mobile (eSignPhone ‖ mobileNumber, last 10 digits, must start 6–9); `POST /esign/initiate`; inline errors; "last signing not completed" notice when pending
- [x] T3.6.2 (2026-12-11) Digio WebView with redirect detection. `/esign` modal (`react-native-webview` 14.0.1) opens the backend's `signingUrl` + our `redirect_url`. Tested end to end by the client in the Digio sandbox with a real Aadhaar OTP; backend confirmed SIGNED
- [x] T3.6.3 (2026-12-11) Status confirmation + polling + resume purchase. Confirmed via `/esign/status` after signing; resume to checkout tested; verification re-checks on focus
- [ ] T3.6.4 Production go-ahead (B02 fix must be committed + deployed)

**3.7 Quizzes**
- [x] T3.7.1 Live Quiz: active question, countdown, answer via socket + REST fallback, errors
- [x] T3.7.2 Live Quiz history
- [x] T3.7.3 Weekly Video Quiz: stages, video player, per-question timer, submit, scorecard
- [x] T3.7.4 Winner coupon display + use at checkout

**3.8 Profile and account**
- [x] T3.8.1 Profile screen + menu
- [x] T3.8.2 Change email / phone / password
- [x] T3.8.3 Appearance (theme toggle)
- [x] T3.8.4 Delete account (email accounts)
- [ ] T3.8.5 Delete account for Google accounts: decided 2026-12-16 (email code), tracked as T8.2
- [x] T3.8.6 Contact / Support + social links
- [x] T3.8.7 (2026-12-11) Annexure A/B/C and Audit Report removed from the app (client decision): menu rows and `src/app/legal` deleted

### Phase 4: Admin features (≈8 days)

- [x] T4.1 Admin drawer + guard
- [x] T4.2 Admin Dashboard (stats, plan list, delete plan with confirm)
- [x] T4.3 Admin Daily Calls: list + search
- [x] T4.4 Post call form (all fields, price, up to 5 attachments via picker)
- [x] T4.5 Edit / delete call; reply message (`MESSAGE`, `replyTo`)
- [x] T4.6 Unlocked Calls Report (IST date range, search, totals, Excel export + share)
- [x] T4.7 User Status (tabs, debounced search, infinite scroll, Excel export all)
- [x] T4.8 Create Plan (pricing per duration, coupons)
- [x] T4.9 Edit Plan
- [x] T4.10 Admin Plan Chat (post, reply, edit, delete, search)
- [x] T4.11 (2026-12-15) Post Call composer, as in 1.19: bottom bar with + (opens Post Call form), message box and send (`type: MESSAGE`, price 0); header + removed; editing a top-level message is titled "Edit Message"

### Phase 5: Native integrations (≈5 days)

**5.1 Push notifications**
- [x] T5.1.1 Firebase setup Android (`google-services.json`, verify package)
- [ ] T5.1.2 Firebase setup iOS + APNs ⛔ BLOCKED (B05)
- [x] T5.1.3 Permission primer screen + request after login
- [x] T5.1.4 Channels `rks_alerts` + `default`
- [x] T5.1.5 Token registration (`/auth/fcm-token` with version + platform), refresh handling
- [x] T5.1.6 Foreground toast + tap routing (cold/background/foreground) per Section 12
- [x] T5.1.7 End-to-end test: admin posts a call → user receives the push → tap opens the call

**5.2 Other native pieces**
- [ ] T5.2.1 Razorpay config plugin hardening (proguard rules, iOS pods)
- [x] T5.2.2 (2026-12-11) Google sign-in native config: config plugin with the iOS URL scheme from EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID; Android needs no extra file
- [ ] T5.2.3 In-app browser / external links / `mailto:` / store links
- [x] T5.2.4 Excel file share sheet (admin)
- [x] T5.2.5 Android permissions match the old app (no extra permissions)

### Phase 6: QA and hardening (≈5 days)

- [ ] T6.1 Parity walkthrough: tick every row of the screen inventory (7.3) on Android
- [ ] T6.2 Same on iOS ⛔ BLOCKED (B06)
- [ ] T6.3 Both themes reviewed on every screen
- [ ] T6.4 Accessibility pass (contrast, labels, font scale 1.3×, touch targets)
- [ ] T6.5 Offline / slow network / server error pass
- [ ] T6.6 Unit + component tests for critical logic; Maestro smoke flows
- [ ] T6.7 Performance pass (cold start, list scrolling, memory)
- [ ] T6.8 Copy review against brand voice (no "!" or guarantees)
- [ ] T6.9 Crash reporting, if decided ⛔ BLOCKED (B16)
- [ ] T6.10 Security pass: no secrets in the bundle, no token logs, https only, cleartext off in prod

### Phase 7: Release (≈3 days + store review time)

**7.1 Android (replace the published app)**
- [ ] T7.1.1 Production config (live API, Razorpay live, Digio production) ⛔ BLOCKED (B14)
- [ ] T7.1.2 Signing with `RKS.jks` / Play App Signing set up in EAS ⛔ BLOCKED (B07)
- [ ] T7.1.3 Internal testing track → closed testing → staged rollout (10% → 50% → 100%)
- [ ] T7.1.4 Verify the upgrade from 1.19 keeps users working (users log in again because storage changed; communicate it)
- [ ] T7.1.5 Bump backend `LATEST_APP_VERSION(_CODE)` ⛔ BLOCKED (B13)

**7.2 iOS (first approved submission)**
- [ ] T7.2.1 Resolve App Review risks: decided 2026-12-16 (B11), work is Phase 8
- [ ] T7.2.2 App Store Connect metadata, privacy nutrition labels, screenshots, review notes (all 6 items Apple asked for, see B06) + demo **user and admin** accounts, the user one with paid content unlocked ⛔ BLOCKED (B15, B23)
- [ ] T7.2.2a Screen recording on a physical iPhone: launch → signup → login → paid content (and buying it on the website checkout with a Razorpay test payment, §13.1) → account deletion
- [ ] T7.2.3 TestFlight internal testing
- [ ] T7.2.4 Submit for review

**7.3 After launch**
- [ ] T7.3.1 Monitor crashes and payment verification failures for 2 weeks
- [ ] T7.3.2 Retire `rks_mobile` (archive the repository, keep it for reference)

### Phase 8: iOS release work (decided 2026-12-16, branch `feature/ios-release` in the app and in `rks_backend`)

Previous submission (iOS App 1.0 (1)) was rejected under 2.1 Information Needed (see B06). Backend changes stay uncommitted for the client to test (as Phase B) and stay compatible with Android 1.19+ and the websites; log each in `docs/backend-changes.md`.

**8.1 iOS basics**
- [x] T8.1.1 (2026-12-17) `ios.config.usesNonExemptEncryption: false`; `ios.buildNumber` bumped per upload (same routine as `versionCode`)
- [~] T8.1.2 iOS Simulator build on this Mac (no Apple account needed): layout, safe areas, keyboard, dark mode, iOS-only bugs. **2026-12-17:** builds and runs (iPhone 17 Simulator, iOS 27, local backend over http on the LAN IP works without ATS changes). Checked as guest: Home, side bar, Plans (data from the local backend), Sign In sheet with keyboard, dark mode. Found: the side bar stays open behind the Sign In sheet (visible on iOS because the sheet doesn't cover the whole screen); close the drawer before opening it. Signed-in screens still to check. Local iOS setup: Homebrew + `brew install cocoapods`; run `pod install` with `LANG=en_US.UTF-8` (CocoaPods 1.17 fails without a UTF-8 locale); `npx expo run:ios --device <UDID>`
- [x] T8.1.3 (2026-12-17, no change needed: Expo generates an app-level `PrivacyInfo.xcprivacy` with UserDefaults CA92.1/C56D.1, FileTimestamp C617.1, SystemBootTime 35F9.1; Firebase/Google, Razorpay, AsyncStorage, React Native and the Expo modules ship their own; expo-video and expo-sharing only use UserDefaults. The App Store privacy labels are separate, T7.2.2) Privacy manifests: check the native libraries ship `PrivacyInfo.xcprivacy`; add app-level entries via `ios.privacyManifests` if needed
- [ ] T8.1.4 First EAS development build on a real iPhone (= T0.3.6); B21 done

**8.2 Account deletion for Google (and Apple) accounts, email code (B11b)**
- [x] T8.2.1 (2026-12-17, uncommitted, 3 tests) Backend: `POST /auth/delete-account` accepts `{ otp }` from `POST /auth/action-otp` for accounts without a password; email accounts keep the password path (Android 1.19+ unchanged)
- [x] T8.2.2 (2026-12-17, uncommitted, 4 tests; `POST /auth/google` with `restoreDeletion: true`, app asks first) Backend: restore a pending deletion for Google/Apple accounts by signing in again with Google/Apple (today `cancelAccountDeletion` needs email + password)
- [x] T8.2.3 (2026-12-17; Google sign-in during the window opens Restore Account with the ID token in memory) App: Delete Account screen sends a code and asks for it (replaces "contact support"); restore offered on Google/Apple sign-in during the 48 h window
- [~] T8.2.4 Tests (backend `npm test`: 54 pass) + device test. **Simulator passed 2026-12-18** (Google account safe.fintech3105): Delete Account → Send Code → code from the email → deleted, signed out, `pending_deletion` 48 h; Continue with Google → Restore your account → Restore Account → signed in, `active`. Google sign-in itself works on iOS. Fixed on the way: `GoogleSignIn.tsx` treated every backend error as a Google error (the library's `isErrorWithCode` matches any error with a `code`), so "scheduled for deletion" and "uses a password" showed "Google sign-in did not work"; the picker and the backend call now have separate error handling. Still to do: real iPhone (step 5)

**8.3 Sign in with Apple (B11a), iOS + website (not Android)**

**8.3a Website Sign in with Apple (T8.3.7), process agreed 2026-12-18.** The iOS app and the website share one Apple "group" (primary App ID `com.nxt.rks`), so a person gets the same Apple ID (`sub`) and the same relay email on both and lands in the same RKS account.
1. Client (B25), developer.apple.com → Identifiers → "+" → **Services IDs** → e.g. `com.nxt.rks.web`, description "RKS Website" → tick Sign In with Apple → Configure: primary App ID `com.nxt.rks`; Domains: the website's live domain(s) (e.g. `www.rajeshkumarsodhani.com` and the `rks_frontend` host); Return URL: `https://<website>/auth/apple/callback` (https only, no localhost). The existing key `T726UJ6FK6` works for the website too
2. Backend: `POST /auth/apple` accepts the identity token audience `com.nxt.rks` **or** the Services ID (`APPLE_CLIENT_IDS`); the code exchange and revoke use the `client_id` the token was issued to, plus `redirect_uri` for web codes. Tests
3. Website (`rks_frontend`): Apple's JS SDK (`appleid.auth.js`) in popup mode with the Services ID, scope `name email`, `state` against CSRF → `POST /auth/apple` with the id token, code and name (first time only). "Continue with Apple" next to Google on login and signup, Apple's black/white button style. Handle the same responses as the app (`EMAIL_USES_PASSWORD`, `EMAIL_USES_GOOGLE`, `ACCOUNT_PENDING_DELETION` → restore, `ACCOUNT_DELETED`); hide relay emails like the app (T8.3.5); Apple accounts have no password (no change email / password)
4. Test on a public https address listed in the Services ID (a Vercel preview domain or a tunnel), since Apple refuses localhost. Check: sign in on the web with the same Apple ID used on the iPhone → same account
5. Android: no Apple button (decided 2026-12-18). Apple accounts can't sign in on Android; support answer: use the iPhone or the website
- [x] T8.3.1 (2026-12-18, uncommitted, 7 tests + 8 token tests; `src/config/appleAuth.js`, details in `docs/backend-changes.md`) Backend: `provider` enum gains `apple`, `appleId` field + partial unique index (like `googleId`); `POST /auth/apple` verifies the Apple identity token (Apple JWKS, `aud` = `com.nxt.rks`), handles "Hide My Email" relay addresses and name sent only on first sign-in, same pending-deletion handling as Google
- [x] T8.3.2 (2026-12-18, uncommitted, 1 test; code → refresh token stored at sign-in, revoked in the background when deletion is requested; env `APPLE_KEY_ID` `T726UJ6FK6` + `APPLE_KEY_PATH`, Apple accepted the client secret) Backend: on account deletion, revoke the Apple token via Apple's REST API; B22 done
- [x] T8.3.3 (2026-12-18: `src/features/auth/AppleSignIn.tsx`, "Continue with Apple" under Google on Sign In / Create Account, black on light and white on dark, 52 pt, 16 radius; Restore Account handles Apple; Profile / Change Phone treat Apple like Google. **Simulator passed 2026-12-18** (Apple ID with Hide My Email): sign in, delete with the emailed code, restore by signing in with Apple again; still to do on a real iPhone (step 5)) App: `expo-apple-authentication`, `ios.usesAppleSignIn: true`, Apple button on Sign In and Create Account (iOS only, Apple's button style)
- [x] T8.3.5 (2026-12-18, `src/features/auth/appleEmail.ts`) Apple users who hid their email see no email: sidebar and Profile show nothing; "code sent to" / "invoice sent to" messages say "your email". Users who shared their real email still see it. Admin screens show the stored relay address
- [x] T8.3.6 (2026-12-18; backend `/admin/all-user` adds `provider`, `eSignName`, `eSignPhone`, uncommitted) Admin User Status: "Apple" badge, phone falls back to the e-sign phone, e-sign name shown; user detail adds Signed in with / E-sign name / E-sign phone; Excel export adds the same columns. The admin website (`rks_admin`) follows later: `docs/admin-website-changes.md`
- [ ] T8.3.7 Sign in with Apple on the website (`rks_frontend`), not on Android (decided 2026-12-18). Steps in §8.3a below ⛔ BLOCKED (B25)
- [x] T8.3.4 (2026-12-23: sender registered with Apple, SPF passed; delivery to a relay address not yet tested) (postponed to the production release, decided 2026-12-18; client step: developer.apple.com → Services → Sign in with Apple for Email Communication → register the sender email/domain used in production SMTP, SPF required) Relay emails: confirm OTP / invoice emails reach `privaterelay.appleid.com` (sender domain registered with Apple)

**8.4 iOS push token (B05)**
Decided 2026-12-17: **the backend sends iOS pushes straight to Apple (APNs)**; the app keeps the raw APNs token from expo-notifications. Not React Native Firebase: v27 needs dynamic frameworks for every pod and clashes with expo-notifications' tap handling. Details in `docs/backend-changes.md` ("iOS push straight to Apple").
- [x] T8.4.1 (2026-12-17) App: iOS registers its APNs token with `pushService: 'apns'` and `apnsEnvironment` (`expo-application`; no profile → production on a device, development in the Simulator); `pushData` reads the APNs payload (`trigger.payload`) on iOS so taps open the call. Android path unchanged
- [x] T8.4.2 (2026-12-17) Backend (uncommitted): `src/config/apns.js` (HTTP/2 + ES256 provider token, sandbox/production host per token, dead-token cleanup), `sendMulticastNotification` routes `apns` tokens to Apple and the rest to FCM; `fcmTokenDetails.pushService/apnsEnvironment`; 7 tests (48 total pass). Env `APNS_KEY_ID`, `APNS_TEAM_ID` (`9JJ82NJS58`), `APNS_KEY_P8`/`APNS_KEY_PATH`; key accepted by Apple on both hosts
- [~] T8.4.3 **Simulator passed 2026-12-17** (iPhone 17, iOS 27, local backend, user anujtiwari31135): token saved as `pushService: apns`, `apnsEnvironment: development`; Apple accepted every send; in the foreground the in-app toast shows, in the background the system banner shows, and tapping the banner opened the pushed call. **2026-12-18** (Apple relay test user): pushes reach it after adding its address to `PUSH_TEST_EMAILS` (local backend only pushes to test emails outside production); live calls/messages update on Calls and now also on Home (Home had no live listener; shared rooms are now reference-counted in `src/services/socket.ts`). Still to do on a real iPhone (step 5, production APNs from TestFlight): admin posts a call → push → tap opens the call; B05 keys + B21 done

**8.5 ~~Apple In-App Purchase (B11c), iOS only~~: superseded 2026-12-17 by 8.7 (D10). Kept for reference; do not build.**
- [ ] ~~T8.5.1~~ Decide the product model with the client: (a) memberships as auto-renewable or non-renewing subscriptions (one product per plan × duration); (b) call unlocks have admin-set prices, but IAP needs products made in advance, so use price-tier consumables (e.g. "Call unlock ₹499") and map each call's price to a tier; (c) coupons don't apply on iOS (Apple offer codes instead?); (d) prices come from Apple's INR price points; tax and invoicing are handled under Apple's agreement (client's accountant to confirm)
- [ ] ~~T8.5.2~~ App: IAP library (check current Expo SDK 58 options), purchase flow on iOS replacing Razorpay, pending-transaction recovery, "Restore purchases"
- [ ] ~~T8.5.3~~ Backend: verify transactions with the App Store Server API ⛔ BLOCKED (B24), grant the same membership / call unlock as Razorpay, store the original transaction ID (no double grants)
- [ ] ~~T8.5.4~~ Backend: App Store Server Notifications V2 endpoint (renewals, expiry, refunds)
- [ ] ~~T8.5.5~~ Sandbox testing on a real iPhone with a sandbox Apple account

**8.6 Resubmission**
- [ ] T8.6.1 TestFlight internal build, full regression on iPhone (user + admin)
- [ ] T8.6.2 Recording + review notes (T7.2.2, T7.2.2a), SEBI certificate attached (B23), then resubmit in the existing App Store record

**8.7 iOS web checkout (D10, §13.1), iOS only; Android unchanged**
- [x] T8.7.1 (2026-12-19, tested locally; 5-minute single-use code, hashed, target checked by the price quote, 10 redeems/min per IP) Backend: `WebHandoff` model (`codeHash`, `userId`, `target`, `expiresAt` with TTL index, `usedAt`); `POST /auth/web-handoff` (protected) returns a one-time code for a call or membership target; `POST /auth/web-handoff/redeem` (public, rate-limited) returns a normal JWT + target; same active-account and `tokenVersion` rules as `protect`. Uncommitted, logged in `docs/backend-changes.md`
- [x] T8.7.2 (2026-12-19, 13 tests in `webHandoff.controller.test.js`, in `npm test`, 83/83 pass) Backend tests: valid redeem, reuse refused, expired refused, unknown refused, deactivated account refused, target comes from the stored record
- [x] T8.7.3 (2026-12-19, branch `feature/ios-checkout` in rks_frontend, committed (aa81a5f, a1d4f89), not pushed; client asked: after paying, the call is shown on the website; Return to app → `rks://calls` (call) or `rks://plan-chat/<plan>` (membership); tested locally: code login + strip, call quote + Razorpay test checkout opens, reused code → login, membership → `/subscribe` with duration preselected, success screen → `rks://`. Not yet tested: e-sign redirect, KYC modal, a completed payment (T8.7.6)) Website (`rks_frontend`): new `/ios-checkout` page: read and strip the code, redeem, `setToken()`, e-sign / KYC pre-checks, existing Razorpay checkout for the target, "Already unlocked" state, success screen with Return to app (`rks://`); fallback to normal login when the code fails; `Referrer-Policy: no-referrer`
- [x] T8.7.4 (2026-12-19, tested in the Simulator: Unlock Call → Safari checkout signed in; Subscribe → duration picker + "Continue on Website" → website form with that duration; Cancel → back to the app. `src/features/payments/webCheckout.ts`; setting `EXPO_PUBLIC_CHECKOUT_URL` (local: `http://localhost:8082`, Simulator only); **production value still needed in EAS env**) App (open `<website>/ios-checkout?code=<code>&type=call&callId=<id>` or `&type=membership&plan=<name>&duration=<monthly|quarterly|halfYearly|yearly>`; the target in the URL is the fallback when the code fails): on iOS, the call unlock and membership buy buttons request a handoff code and open Safari (`Linking.openURL`); Razorpay hidden on iOS; neutral button text; error message if the code request fails
- [x] T8.7.5 (2026-12-19, `useRefreshAfterWebCheckout` in the root layout: for 30 min after a website checkout opens, every return to the app (foreground or rks:// link, counted once) refetches /auth/me, dashboard, memberships, calls feed + call details and plan chats; tested in the Simulator via Metro log; not yet seen after a real payment) App: refetch `/auth/me`, memberships and the open call when the app returns to the foreground (and on `rks://` return)
- [x] T8.7.9 Phone-only Apple Accounts (found 2026-12-19: no `email` claim at all, so sign-in failed with APPLE_EMAIL_MISSING). **Decided 2026-12-21:** create the account without an email and ask for one only when a feature needs it (paying: the invoice is emailed). Backend: `email` optional for Apple, `unique_active_email_v2` index (run `migrateUserIndexes.js` per database), `POST /auth/add-email` + `/verify`, `EMAIL_REQUIRED` on create-order / web-handoff / action-otp, delete account and change phone confirm with a fresh Apple token. App: Add Email screen (`/account/add-email`) in the purchase gate and Profile; Delete Account / Change Phone use "Confirm with Apple" for these accounts; admin screens show "No email". See `docs/backend-changes.md`.
  - [x] (2026-12-21) Real iPhone, phone-only Apple ID: sign-up works; Add Email from Profile works (code + save); Apple's name is saved (it arrives only on the first sign-in after Settings → Sign in with Apple → RKS → Stop Using, which can take a few minutes to apply); call unlock via the website checkout paid with Razorpay test, invoice emailed
  - [x] (2026-12-21) Unlock on an account with no email opens Add Email first, then checkout; Change Phone and Delete Account with "Confirm with Apple" work
- [x] T8.7.8 (2026-12-23: live, merged into `rks_frontend` main; EAS production value set) **Was pending (client, 2026-12-19):** production checkout website is `https://try.rajeshkumarsodhani.com` (already in backend CORS). Deploy `rks_frontend` branch `feature/ios-checkout` there (not to the live main branch), then set `EXPO_PUBLIC_CHECKOUT_URL=https://try.rajeshkumarsodhani.com` in EAS env for preview + production
- [x] T8.7.6 (2026-12-21, all passed) End-to-end on a real iPhone against the test backend: call unlock and membership purchase with a Razorpay test payment, return to app, content unlocked; expired / reused code falls back to login
  - [x] (2026-12-21) Call unlock: app → Safari `/ios-checkout?type=call&callId=…` → Razorpay test payment → unlocked, invoice emailed
  - [x] (2026-12-21) Return to the app shows the call unlocked; membership purchase works and shows in My Memberships; expired and reused codes ask the user to log in
- [x] T8.7.10 Apple review demo accounts (isDemo: read-only demo admin, locked demo user, seedDemoAccounts.js). Tested on test DB 2026-12-22. Run the seed on production at release; see docs/release-and-demo-accounts.md
- [ ] T8.7.7 Review notes: describe the website checkout honestly; have the reader-style fallback (no purchase button on iOS) ready if Apple rejects under 3.1.1

**Rough total:** ≈ 47 working days of development, plus store review time and time waiting on blockers.

---

## 20. Decision log

| Date | Decision | By |
|---|---|---|
| 2026-12-09 | Rebuild in Expo; replace `com.nxt.rks`; user + admin; 1-to-1 feature parity; light/dark toggle; treat as a new app | Client |
| 2026-12-09 | E-Sign via Digio hosted page in WebView, backend status as truth | Client |
| 2026-12-09 | Version 2.0.0, Android versionCode 21 | Client |
| 2026-12-14 | Version changed to 1.20 (versionCode 21); versionCode now set in `app.config.ts` (`appVersionSource: local`), bumped by hand per release | Client |
| 2026-12-09 | Backend fixes (B01, B02, B12, B18, B19, …) are done by Claude in `rks_backend`, each change approved by the client first | Client |
| 2026-12-09 | Flow decisions F1–F11 (`docs/flows.md` §18): side-bar navigation; two separate quiz items; one-time verification (PAN/DOB + e-sign); popup on every open; WhatsApp-style inline replies; prices from backend | Client |
| 2026-12-09 | Dark palette (§6.2) approved | Client |
| 2026-12-09 | Backend fixes start now, in parallel; **no commits**, client tests locally | Client |
| 2026-12-09 | Admin call form = title, price, rationale, comments, attachments (backend ignores level fields) | From backend analysis |
| 2026-12-11 | E-sign uses Digio's hosted gateway URL with an access token (`generate_access_token: true`) in a WebView; sandbox via `rks-test.env` | From sandbox test |
| 2026-12-11 | E-sign stays Aadhaar OTP only (no electronic/drawn signature) | Client |
| 2026-12-11 | One light PNG logo everywhere; no vector or dark-mode logo (B08 closed) | Client |
| 2026-12-11 | Remove Annexure A/B/C and Audit Report from the app (B10 closed) | Client |
| 2026-12-11 | Screenshot protection on Daily Calls, Call Details and Membership Chat (B17) | Client |
| 2026-12-11 | Design sign-off (component gallery) approved; B07 Play setup done by the client | Client |
| 2026-12-11 | Device-test fixes: Android back returns to the previous side-bar screen (then Home, then "press back again to exit"); swipe right anywhere opens the side bar; drawer footer shows only Sign Out + SEBI line (theme lives in Profile); custom wheel date picker for date of birth; an open Digio signing page is reopened if Android closes the app (45 min) | Client |
| 2026-12-15 | 1.20 internal-test feedback: admin message composer back on Post Call (1.19 layout); animated logo-reveal splash; page caching (persisted query cache) deferred | Client |
| 2026-12-15 | Next Play internal-testing upload is 1.21 (versionCode 22): composer, splash, auto-close verification | Client |
| 2026-12-16 | After 1.21 (23) went live on Play: admins use a bottom tab bar (Admin, Post Call, My Profile) instead of the side bar; users keep the side bar | Client |
| 2026-12-16 | Admin Post Call: tapping a call adds Copy Link (title + `rajeshkumarsodhani.com/daily-calls/<id>`, as in 1.19) and Share; call Title field is multi-line; prod launcher name is "Rajesh Sodhani" | Client |
| 2026-12-16 | iOS: Apple In-App Purchase for all iOS purchases (no Razorpay, no web link); Sign in with Apple on iOS; Google/Apple accounts delete with an email code; fix the iOS push token. Work on branch `feature/ios-release` (app + backend), Phase 8. Previous iOS rejection was 2.1 Information Needed | Client |
| 2026-12-16 | App Links (open shared call links in the app) deferred, logged as B20. Forms get a keyboard-aware scroll; attachment upload failures say the file may be too large; "+" on Post Call offers Post Call or Message with files | Client |
| 2026-12-16 | Play upload **1.22 (versionCode 24)** built on EAS (production profile): admin tabs, Copy Link/Share, multi-line title, auth placeholders, keyboard-aware forms, Message with files, launcher name "Rajesh Sodhani". After it is live: backend `LATEST_APP_VERSION=1.22`, `LATEST_APP_VERSION_CODE=24` (B13) | Client |
| 2026-12-17 | iOS payments move to the website (D10): iOS opens a new `rks_frontend` page `/ios-checkout` in Safari, signed in with a one-time handoff code (§13.1, Phase 8.7); Android keeps in-app Razorpay. Replaces the 2026-12-16 Apple In-App Purchase decision (B11c, T8.5 superseded, B24 on hold). Client accepts the App Review risk under 3.1.1 | Client |
| 2026-12-17 | iOS work order, tested in the Xcode iOS Simulator first (local backend + app in the Simulator): (1) local setup + iOS basics (T8.1.1–T8.1.3), (2) push (T8.4), (3) account deletion (T8.2) then Sign in with Apple (T8.3), (4) website payment (T8.7), (5) deploy, real-iPhone test (T8.1.4, T8.6.1), recording, review notes, submit (T8.6.2) | Client |
| 2026-12-17 | iOS push: backend sends straight to Apple (APNs) with the existing APNs key; the app keeps the raw APNs token (no React Native Firebase). T8.4.1/T8.4.2 done | Client |
| 2026-12-18 | Sign in with Apple: "Hide My Email" relay addresses are accepted as the account email (Apple guideline 4.8 forbids requiring the real one); users identified by `appleId`, the relay email (unique) and KYC / e-sign details. Apple users who hid their email see no email in the app; admins see the relay address with an "Apple" badge, phone and e-sign name. Admin website changes are logged in `docs/admin-website-changes.md` for later. Relay email delivery (T8.3.4) is done at the production release. Apple sign-in comes to the website (T8.3.7), not Android | Client |
| | | |
| 2026-12-21 | Phone-only Apple Accounts: create the account without an email; ask for one only when needed (payments), via Add Email with a code (T8.7.9) | Client |
