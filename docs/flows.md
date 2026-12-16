# RKS App: Screen Flows (user + admin)

> Phase 0, task **T0.2.2**. Written 2026-12-09.
> Describes **how** every existing feature works in the new app. Where the old app's flow was poor, the new flow is marked **[Redesign]** with the reason.
> API details live in [`api-contract.md`](./api-contract.md); feature list and rules live in [`../RKS_APP_BUILD_GUIDE.md`](../RKS_APP_BUILD_GUIDE.md).
> **Signed off by the client on 2026-12-09** (answers recorded in §18).

Notation: `→` next step · `⟂` branch · `[API]` backend call · `(sheet)` bottom sheet · `(modal)` full-screen modal.

---

## 1. Navigation map

**Decision (client, 2026-12-09): side bar (drawer) instead of a bottom tab bar.** The drawer opens from a menu button in the header (and by swiping from the left edge). The header shows the current screen's title, the RKS logo, and an optional screen action on the right (e.g. search).
Drawer layout: logo + user block at the top (name/email, or "Sign In" for guests) → menu items → footer (Appearance shortcut, app version, SEBI line).

### 1.1 Guest and user drawer

| Item | Guest | User | Shown when |
|---|---|---|---|
| **Home** | Landing | Dashboard | always |
| **Calls** | Calls feed (locked cards) | Calls feed | always |
| **Plans** | Plans list | Plans list (+ "Active" badges) | always |
| **Live Quiz** | Live Quiz (sign-in prompt to answer) | Live Quiz | `quizEnabled` (live updates) |
| **Weekly Quiz** | Weekly Quiz (sign-in prompt to play) | Weekly Quiz | video quiz `visible` (live updates) |
| **Profile** | Appearance, Support, Legal + "Sign In" | Profile | always |

Live Quiz and Weekly Quiz are **two separate features and two separate items** (client decision). Each appears or disappears as the admin turns it on or off.
Guests can open Profile for Appearance, Support and Legal instead of hitting a login wall (approved).

### 1.2 Admin bottom tabs

**Decision (client, 2026-12-16): admins get a bottom tab bar instead of the side bar; users and guests keep the side bar.** Header shows the screen title only (no menu button). Android back: previous tab → Admin → "press back again to exit".

| Tab | Content |
|---|---|
| **Admin** | Admin Dashboard: stats, plan list (Create / Edit / Delete / Chat), shortcuts to User Status and Unlocked Calls Report |
| **Post Call** | Admin calls feed + post / reply / edit / delete |
| **My Profile** | Profile (no Delete Account; admins can't self-delete) |

Same structure as the old app (client decision). Plan management stays inside Admin.

### 1.3 Stack screens (pushed on top of drawer screens)

Call Details · Subscribe · Checkout result · E-Sign · Membership Chat · My Memberships · Change Email · Change Phone · Change Password · Delete Account · Support · Document viewer · Admin: Post/Edit Call, Create/Edit Plan, Plan Chat, User Status, User detail, Unlocked Calls Report.

---

## 2. App start and session

```
Launch
 → native splash (logo on brand background, no artificial delay)
 → load fonts + read token from SecureStore + read theme preference
 ⟂ no token → Guest → Home(Landing)
 ⟂ token   → [API] GET /auth/me
     ⟂ 200 → role admin → Admin Dashboard · role user → Dashboard
     ⟂ 401 (any) → clear session → Guest → Landing
     ⟂ network error → keep the cached user (last /auth/me, stored non-sensitively), show the offline banner, retry on reconnect
 → hide splash
 → after the first screen: Launch Popup check (§15) · Update banner check (§16) · push registration if logged in (§14)
```

- On every **app resume** (background → foreground): refetch `/auth/me`, quiz visibility, and the visible screen's data.
- **Forced logout** (any API response 401 with `ACCOUNT_DEACTIVATED` / `TOKEN_REVOKED`): clear token, query cache and socket auth → Landing → toast "You've been signed out. Please sign in again."
- **[Redesign]** The old app held a 2s splash and kept the token in `localStorage`. The new app uses the native splash, holds it only while loading, and stores the token in SecureStore.

---

## 3. Auth gate: "sign in to continue"

Any protected action by a guest (unlock a call, subscribe, play a quiz, open chat) does this:

```
Action tapped
 → Auth sheet (Sign in · Create account · Continue with Google)
 → success → sheet closes → the SAME action continues automatically
 → cancel → stay where you were, nothing happens
```

The pending action is kept in memory as `{ type, params }` (e.g. `{ type: 'unlockCall', callId }`), not as a function, so it survives the sheet switching between login, signup and OTP.

---

## 4. Authentication flows

### 4.1 Sign in (email)

```
Email + Password → [Sign In]
 → [API] POST /auth/login
 ⟂ 200 → save token + user → register push → resume pending action OR go to role home
 ⟂ 401 "No account found" → inline under email + link "Create an account"
 ⟂ 401 "Invalid password" → inline under password + link "Forgot password?"
 ⟂ 403 Google-linked → message + [Continue with Google] button
 ⟂ 403 ACCOUNT_PENDING_DELETION → §4.6 Restore account
 ⟂ 403 ACCOUNT_DELETED → "This account was deleted." (no actions)
 ⟂ 403 EMAIL_NOT_VERIFIED (only if the backend enables it) → Verify Email screen (a code was already sent)
```
Validation: email format; password required. Show/hide password toggle. Keyboard "next" moves from email to password; "go" submits.

### 4.2 Create account

```
Name · Email · Mobile (10 digits, +91 shown as a prefix) · Password (min 6) → [Create Account]
 → [API] POST /auth/signup
 ⟂ 201 → Verify Email screen (email shown, editable via "Change email" = back)
 ⟂ 409 email exists → "An account already uses this email." + [Sign In]
 ⟂ 409 Google → "This email signs in with Google." + [Continue with Google]
 ⟂ 409 pending deletion → §4.6
 ⟂ 500 email failed → "We couldn't send the code. Check the email address and try again."
```

### 4.3 Verify email (OTP)

```
6-digit OTP input (auto-submit on 6th digit, paste supported, SMS/email autofill hints)
 → [API] POST /auth/verify-otp
 ⟂ 200 → signed in → resume pending action OR Dashboard
 ⟂ 400 invalid → "That code doesn't match. Try again."
 ⟂ 400 expired → see below
```
Resend (B18 fixed in backend): "Code valid for 10 minutes" countdown · [Resend Code] enabled after 30 s → [API] POST /auth/resend-otp → "A new code has been sent." (429 → show the wait time).
Expired code → "Your code expired." + [Resend Code]. Signing up again with the same unverified email also works.

### 4.4 Forgot / reset password

```
Forgot: Email → [Send Code] → [API] POST /auth/forgot-password → always "If an account exists, we've sent a code."
 → Reset: OTP + New password + Confirm → [API] POST /auth/reset-password
 ⟂ 200 → "Password updated. Sign in with your new password." → Sign In (email prefilled)
 ⟂ 400/404 → inline error
```
**[Redesign]** One continuous flow (email → code + new password on one screen) instead of separate dialogs.

### 4.5 Continue with Google

```
[Continue with Google] → native Google account picker → ID token (web client ID audience)
 → [API] POST /auth/google { token }
 ⟂ 200 → signed in (new users are created automatically)
 ⟂ 409 password account → "This email uses a password. Sign in with email."
 ⟂ 403 pending deletion → "Your account is scheduled for deletion. Contact support to restore it." (backend limitation)
 ⟂ user cancels the picker → nothing
```
Google users have **no mobile number**, so the first purchase collects it in Checkout (§7.3).

### 4.6 Restore an account scheduled for deletion

```
Triggered by login 403 ACCOUNT_PENDING_DELETION (email + password already typed)
 → screen: "Your account will be deleted on {date, IST}. Restore it to keep using RKS."
   [Restore Account] [Not Now]
 → [API] POST /auth/delete-account/cancel { email, password }
 ⟂ 200 → signed in → toast "Your account has been restored."
 ⟂ 410 → "The restore window has ended."
```
The password stays in memory only for this step and is never persisted (the old app kept it in context state).

### 4.7 Sign out

```
Profile → [Sign Out] → confirm sheet → [API] POST /auth/fcm-token/remove { token } (best effort) → delete FCM token on device
 → clear SecureStore token, query cache, pending payment for other users → reconnect socket as guest → Landing
```

---

## 5. Home

### 5.1 Landing (guest)

Sections, in order (brand layout):
1. **Hero**: "Master Your Financial Future *With Confidence*" (gold italic phrase), founder portrait in the **arch** ⛔ B08, SEBI line in mono label style, [Explore Plans ↗] (navy) + [Sign In] (secondary).
2. **Credentials ticker**: "36+ Years ✦ SEBI Registered RA ✦ Option Calls ✦ Nifty & BankNifty ✦ …"
3. **Latest calls**: from `/landing.calls` (3 items, title + "Unlock ₹X") → tap → Call Details.
4. **Our Vision** (text from the old app).
5. **Market Setup** cards (old content).
6. **Plan groups**: Cash Super Premium Group, Option Group, Nifty & BankNifty → Plans.
7. **Follow**: social links (LinkedIn, X, Facebook, YouTube, Instagram) → in-app browser.
8. **Footer**: SEBI reg + BSE RA numbers, link to Support. (Annexures and Audit Report removed from the app, client decision 2026-12-11.)

The update banner (§16) sits above the hero when needed.

### 5.2 Dashboard (user)

```
[API] GET /dashboard (+ pull to refresh)
Header: "Good {morning/afternoon/evening}, {first name}" (IST)
Card: Today: {callsToday} calls posted → Calls
Section "Your memberships": each active plan → expiry date ("Renews/ends 12 Jan 2027"), tap → Membership Chat
  empty → "You don't have an active plan." [Explore Plans]
Section "Recent calls": 3 items → Call Details · [See All] → Calls
Shortcuts: Weekly Quiz / Live Quiz (only if visible), My Memberships
```

---

## 6. Calls

### 6.1 Calls feed (user and guest), chat-style like WhatsApp/Telegram

The feed reads like a channel: **oldest at the top, newest at the bottom**, opening scrolled to the latest item (same as the old app).

```
[API] GET /daily-calls?limit=10 → shown oldest→newest, scrolled to the bottom
Scroll up → load older pages with beforeId = oldest loaded id (keeps the scroll position)
New items (pull/refresh, push, return to app) appear at the bottom; if the user is scrolled up → "↓ New calls" pill
"Jump to latest" button when scrolled away from the bottom
Search (header icon, debounced 400ms) → [API] GET /daily-calls?search=…&limit=50 → results list → tap → jumps to it in the feed (§6.3)
Day separators ("Today", "Yesterday", "12 Jan") in IST
```
Item types (bubbles from RKS):
- **CALL, locked**: title, time, lock icon, "Unlock for ₹{price} + GST" button → §7 purchase.
- **CALL, unlocked/free**: title, rationale (expandable), attachments, "Free" / "Purchased" tag; tap → Call Details.
- **MESSAGE (reply/update)**: shown **inline in the main feed** with a **quoted preview of the parent call** at the top of the bubble (like a WhatsApp reply). Tapping the quote **jumps to the parent in the same feed** (§6.3).

### 6.2 Call details

```
[API] GET /daily-calls/:id
Unlocked: title (scrip) · posted time · rationale (selectable text) · additional comments · attachments list
          (tap → PDF/image in the in-app viewer; DOC/DOCX → system share/open)
Locked:   title · time · price breakdown preview "₹{price} + 18% GST" · [Unlock Call] → §7 Purchase pipeline (type: call)
```
After unlock: the screen refetches and reveals the content (with a short fade).

### 6.3 Jump to a call inside the feed (reply quote, search result, push)

Client decision: replies stay inside the main feed, and jumping works like WhatsApp/Telegram.

```
Jump(targetId)
 → target already loaded → scroll to it + highlight for 1.5s
 → not loaded → [API] GET /daily-calls/context/{targetId} (target + 2 older + 2 newer)
     → merge those items into the feed in date order, scroll to the target, highlight
     → the feed now has a "gap" between the merged slice and the latest items:
       scrolling down from the slice loads newer items until the gap closes; "Jump to latest" drops the slice and reloads the newest page
```
The feed is a merged, de-duplicated set ordered by `publishedAt`, so items are never duplicated or misordered (the old app's splice bug).

### 6.4 Push tap → call

`NEW_CALL` → Call Details. `NEW_MESSAGE` → Call Details of `callId` (the message itself; its parent is reachable via the chip).

---

## 7. Purchase pipeline (shared by call unlock and plan subscription)

Every purchase needs a **one-time investor verification**: PAN + date of birth **and** the signed agreement (e-sign). Each user does it **once**; after that, purchases go straight to checkout.

```
Start(purchase = { kind: 'call', callId } | { kind: 'plan', planName, duration? })
 1. Signed in?                         no → §3 Auth gate → continue
 2. [API] GET /auth/me                 fresh panNumber, dob, eSignStatus
 3. Verified? (PAN && DOB && eSignStatus === 'signed')
       no → §7.2 Investor verification (one time) → continue on completion
 4. Checkout                           call → Call checkout sheet (§7.4) · plan → Subscribe screen (§7.3)
 5. Pay                                §7.5
 6. Result                             §7.6
```

### 7.2 Investor verification (one time)

One guided flow, shown only to users who haven't finished it, with progress "Step 1 of 2" / "Step 2 of 2". Completed steps are skipped automatically, so a user who already has PAN/DOB starts at step 2.

```
Intro (first time only): "Before your first purchase. SEBI rules require us to verify investors once.
                          2 steps, about 3 minutes." [Start]
Step 1: PAN & date of birth
   PAN (auto-uppercase, format ABCDE1234F) · Date of birth (date picker, not in the future)
   → [API] PUT /auth/update-kyc → saved
Step 2: Sign the investor agreement (e-sign, §8)
   → signed
Done: "You're verified. You won't need to do this again." → continues the purchase automatically
```
- If the user leaves halfway, progress is kept on the server (PAN/DOB saved; e-sign `pending`), and the next purchase resumes at the right step.
- Profile shows a **Verification** row: "Verified" ✓, or "Complete verification" → opens this flow without a purchase.
- **[Redesign]** The old app ran e-sign and KYC as two unrelated checks in different places, in the opposite order, with no sense of progress.

### 7.3 Subscribe (plan checkout screen)

```
Plan header (name, description)
Duration: segmented options for durations with a price (Monthly · Quarterly · Half-yearly · Yearly)
Billing: [Individual | Business]
  Individual: first name, last name, email, mobile, address, state (picker of Indian states), PIN (6 digits)   (PAN/DOB from KYC)
  Business:   company name, GSTIN (15-char format), email, mobile, address, state, PIN
  Prefilled from the profile (address/state/pin saved by the backend after a successful payment)
Coupon: [Apply] → [API] POST /payment/quote with the code (plan coupon or quiz-winner coupon; the backend decides which)
  winner coupon available → shown as a suggestion chip "Use your quiz reward: {n}% off"
Summary: Base · Discount · GST 18% · Total, always from [API] POST /payment/quote (B01 fix), re-quoted when duration or coupon changes
[Pay ₹{total}]
```

### 7.4 Call checkout sheet

```
Call title · summary from [API] POST /payment/quote { callId, couponCode? } (Base · Discount · GST · Total) · winner coupon chip if applicable
[Pay ₹{total}]
```
Billing fields are not asked for call unlocks (parity with the old app: the profile name, email and mobile are used).
If the user has no mobile number (Google accounts) → ask for it here (required by Razorpay prefill and the invoice).

### 7.5 Pay

```
[API] POST /payment/create-order { planName/duration | callId, couponCode? }   (no amount: the backend prices the order, B01)
 → save PendingPayment { orderId, purchase, billing, couponCode, userId, createdAt } to storage
 → Razorpay native checkout (key_id from order, order_id, prefill, theme colour #0A161E)
 ⟂ success → [API] POST /payment/verify-payment { razorpay_*, purchase, billing, couponCode }
     ⟂ 200/201 → clear PendingPayment → Result: success
     ⟂ 4xx → clear PendingPayment → Result: failed (show backend message + "If money was deducted, it will be refunded by Razorpay or contact support with Payment ID {id}")
     ⟂ 5xx / network → keep PendingPayment → Result: "Confirming your payment…" → retry with backoff (3×) → then "We'll keep checking"
 ⟂ user cancelled → clear PendingPayment → back to checkout, toast "Payment cancelled."
 ⟂ Razorpay error → clear PendingPayment → back to checkout with the error message
```
**On every app start**, if a PendingPayment exists for the signed-in user → retry verify silently → on success, toast "Your payment for {item} is confirmed." Drop it after 7 days.
**[Redesign]** The old app lost the purchase if the app was killed between paying and verifying.

### 7.6 Result screens

- **Success, plan**: "Your {plan} membership is active until {date}." [Open Plan Chat] [Done]. The invoice is emailed.
- **Success, call**: returns to Call Details, now unlocked, with toast "Call unlocked. Invoice sent to {email}."
- **Failed / pending**: as above. Never show a success state before the backend confirms.

---

## 8. E-Sign ⛔ B03 (sandbox), B02 (prod)

```
Entry: step 2 of Investor verification (§7.2)
 → Explainer screen
   Title: "Sign the investor agreement"
   Body: one-time SEBI-required agreement, signed with Aadhaar OTP via Digio, takes ~2 minutes
   Name (prefill: eSignName || name) · Mobile linked to Aadhaar (prefill: eSignPhone || mobileNumber, 10 digits)
   [Continue to Sign]
 → [API] POST /esign/initiate { name, phone }
   ⟂ alreadySigned → refresh /auth/me → Done
   ⟂ 400/500 → inline error, stay
 → (modal) Digio hosted page in WebView (backend returns signingUrl with an access token and picks sandbox/production; app adds redirect_url)
   header: "Secure signing by Digio" + [Close]
 → WebView reaches redirect_url OR user taps Close
 → "Confirming your signature…" → [API] GET /esign/status, then poll every 3s up to 30s
   ⟂ signed: true → refresh /auth/me → verification Done screen → continue the purchase
   ⟂ still pending after 30s → "We haven't received confirmation yet." [Check Again] [Sign Again]
       Sign Again = new initiate (a new Digio document)
   ⟂ 400 "No pending document" → back to the explainer
```
The Digio SDK callback is never trusted; only `/esign/status` decides.

---

## 9. Plans and memberships

### 9.1 Plans screen

```
[API] GET /plans/getAllPlans (+ /memberships when signed in)
Plan card: name · description · "From ₹{lowest price}/month-equivalent" · durations offered
  · badge "Active until {date}" if the user has it → card buttons: [Open Chat] [Renew]
  · else [Subscribe] → §7 pipeline (kind: plan; duration is chosen on the Subscribe screen)
```

### 9.2 My Memberships (Profile → My Memberships)

```
[API] GET /memberships
Active: plan · duration · start → expiry (IST) · amount paid (₹ = paise/100) · [Open Chat] [Renew]
Expired/Cancelled: greyed · [Renew]
Empty: "No memberships yet." [Explore Plans]
```

### 9.3 Membership Chat (user, read-only)

```
[API] GET /chat/get/{plan}?limit=30 → newest at the bottom → scroll up loads older (beforeId = oldest loaded)
403 → "This chat is for active {plan} members." [Renew]
Message bubble (admin author): content · time · "edited" tag · deleted → "This message was deleted." (muted)
Reply quote inside bubble → tap → scroll to the original if loaded (else load older until found, max 5 pages)
Search icon → search mode (limit 50, results list → tap → jump)
Refresh: pull to refresh + on focus + every 60s while open
```

---

## 10. Quizzes (two separate features)

Live Quiz and Weekly Quiz are **separate drawer items** (client decision), each shown only while it is enabled/visible:
```
Live Quiz item   visible if quizEnabled           (GET /quiz/settings + socket quiz_settings_updated)
Weekly Quiz item visible if videoQuiz.visible     (GET /video-quiz/visibility + socket video_quiz_visibility_updated → refetch)
If the user is inside a quiz that gets disabled → "This quiz has been closed." → Home
Guests: can open both screens; answering/playing → §3 Auth gate
```

### 10.1 Live Quiz

```
Enter Live → socket emit join_quiz (re-join on reconnect) + [API] GET /quiz/active
 ⟂ no active question → "Waiting for the next question" (calm idle state) + link to History
 ⟂ active → Question card:
     question text · 2–4 options · countdown ring (remainingSeconds, then local tick)
     userHasAnswered → show the chosen option, "Answer recorded", no changes allowed
 → tap option → optimistic "Submitting…" → socket submit_answer { questionId, selectedOptionIndex }
     ⟂ answer_confirmed → "Answer recorded in {t}s"
     ⟂ answer_error → message (e.g. "Time's up for this question.") 
     ⟂ no socket ack in 3s → REST fallback POST /quiz/submit
 → new_question_active → replace the card (with a short transition)
 → countdown hits 0 → lock options, "Time's up. Results appear in History."
History segment: [API] GET /quiz/history → list: question · your answer (correct/incorrect) · correct option · time
```
**[Redesign]** The correct/incorrect result is not shown live (socket parity), only in History. Copy rewritten without "!".

### 10.2 Weekly Video Quiz

States from `GET /video-quiz/active`:

```
A. Hidden / none     → "No weekly quiz right now. New challenges appear here when they're ready."
B. Live, not attempted:
   Intro: title · description · prize ("Top scorer wins {n}% off {calls/memberships}, valid {days} days")
   → [Watch Video] → video player (expo-video, full controls, landscape allowed)
   → Rules sheet: one attempt · {N} questions · timer per question · video locked once you start · leaving the app doesn't pause the timer
   → [Start Quiz] (confirm) 
   → Question i/N: text · 4 options · per-question countdown (timerSeconds)
       tap option → [Next] (or auto-advance on timeout with selectedOption = null)
       time per question = wall-clock (Date.now) difference, so backgrounding still counts
   → after the last question → [API] POST /video-quiz/submit (retry on network failure; answers kept in memory + storage until success)
   → Scorecard
C. Live, attempted   → Scorecard: score {s}/{N}, total time, per-question review (your answer, correct answer, explanation), "Results are announced when the quiz ends."
D. Ended             → Results: winner name (your own copy, not the backend's emoji announcement), leaderboard (rank, name, score),
                       your attempt review if attempted
                       winner = you → Reward card: code · {n}% off · applicable for · expires {date} · redeemed? · [Use on Plans] / [Use on Calls]
```
**Background behaviour (decided):** the quiz does **not** pause. If the app is killed mid-quiz, on reopen the saved answers are submitted and the remaining questions count as unanswered. This matches server rules (one attempt, time capped).
Push `WEEKLY_QUIZ_LIVE` → Weekly Quiz screen.

---

## 11. Profile and account

```
Header: name · email · mobile · role tag (ADMIN)
Verification: "Verified" ✓ or "Complete verification" → §7.2 (users only)
Account:   My Memberships (users) · Change Email* · Change Phone* · Change Password*
Settings:  Appearance (System / Light / Dark) · Notifications (open system settings if denied)
Support:   Contact & Support
Danger:    Sign Out · Delete Account (users only)
Footer:    App version {version} ({build}) · SEBI line
* Google accounts: Change Password hidden; Change Email hidden (the email is their Google sign-in); Change Phone confirms with an emailed code instead of a password (B19)
```

### 11.1 Change email / phone / password

```
Change Email:    New email · Current password → [API] POST /auth/change-email → refresh /auth/me → toast
Change Phone:    New mobile (10 digits) · Current password → [API] POST /auth/change-phone → refresh → toast
Google accounts: [Send Code] → [API] POST /auth/action-otp → enter the 6-digit code instead of the password
Change Password: Current · New (min 6) · Confirm → [API] POST /auth/change-password → toast "Password updated."
```
**[Redesign]** The old forms asked for the *old* email/phone as well (optional on the backend). Dropped, since the user is already signed in.

### 11.2 Delete account (email accounts)

```
Explainer: what is deleted, 48-hour restore window, active memberships are not refunded (confirm wording with client, B10)
Password → [Delete Account] (destructive) → confirm sheet "Delete your account?"
 → [API] POST /auth/delete-account
 ⟂ 200 → local sign-out → Landing → notice "Your account will be deleted on {date}. Sign in before then to restore it."
 ⟂ 401 Incorrect password → inline (no forced logout)
Google accounts: explainer + [Contact Support] ⛔ B11
```

### 11.3 Appearance

Three-option selector, applied instantly and stored in AsyncStorage. "System" follows OS changes live.

### 11.4 Support and legal

- Contact & Support: email / phone (from the old Contact page; confirm, B10), social links, address if applicable.
- Annexure A/B/C and Audit Report: removed from the app (client decision 2026-12-11).

---

## 12. Admin flows

### 12.1 Dashboard

```
[API] GET /admin/dashboard-stats (pull to refresh)
Stat cards: Total users → User Status · Calls posted today → Post Call · Today's call revenue ₹ → Unlocked Calls Report
Plans section: plan list (name, prices) → row actions Edit · Chat · Delete · [+ Create Plan] (§12.3)
```

### 12.2 Post Call (admin calls feed)

```
Feed: [API] GET /daily-calls/admin/all?limit=10 (+beforeId paging, search limit=50), chat-style like §6.1 (newest at the bottom, replies inline with quotes, jump-to-parent)
Item: title · type · price (Free/₹) · purchases {n} · revenue ₹{x} · attachments · replyTo chip
Long-press / ⋯ menu: Reply · Edit · Delete
[+ Post Call] → Post Call screen
```
**Post Call** (`type=CALL`):
```
Title / scrip (required) · Price ₹ (required, 0 = free; numeric keypad) · Rationale (multiline) · Additional comments
Attachments: [Add] → document picker / photo picker; max 5, ≤10 MB each, jpg/png/gif/pdf/doc/docx (validated before upload)
[Publish] → confirm sheet "This notifies all users." → [API] POST /daily-calls (multipart, upload progress) → feed refresh
```
**Reply** (`type=MESSAGE`, `replyTo`, `price=0`): sheet with a text field (+ optional attachments) → [Send] → notifies all users.
**Edit**: same form prefilled. Note shown: "Adding files replaces existing attachments." → [API] PUT.
**Delete**: confirm → [API] DELETE → remove from the list.

### 12.3 Admin plans

```
Admin Dashboard → Plans section: list (name, prices per duration) → row actions: Edit · Chat · Delete
[+ Create Plan] → form:
  Name · Description (multiline) · Prices: Monthly / Quarterly / Half-yearly / Yearly (empty = not offered; at least one required)
  Coupons: repeatable rows { CODE (uppercase), discounted price per offered duration } [+ Add Coupon] [Remove]
  → [API] POST /plans/createPlan | PUT /plans/update/{id}
Edit: when the name changes → warning "Existing members and chat stay under the old name." (backend keys by name)
Delete: confirm with the plan name typed in → [API] DELETE → 400 (active subscribers) shown verbatim
```

### 12.4 Admin plan chat

Same thread UI as §9.3, plus:
```
Composer at the bottom → [API] POST /chat/create { planName, content, replyTo? }
Swipe right on a message (or menu) → Reply (quoted above the composer)
Long-press own/any message → Edit (inline in the composer) · Delete (confirm) → PUT / DELETE
```

### 12.5 User Status

```
Segments: Subscribed · Not subscribed · All   (counts in the segment labels)
Search (debounced, server-side) → [API] GET /admin/all-user?page&limit=20&tab&search → infinite scroll (hasMore)
Row: name · email · mobile · latest plan + status chip · total paid ₹
Tap → User detail (read-only): profile/KYC fields, memberships list, unlocked calls list, totals
[Export] → [API] …&exportAll=true → build .xlsx (SheetJS) → share sheet
  file names: SubscribedUsers-{IST date}.xlsx / AllUsers-{IST date}.xlsx / NonSubscribedUsers-{IST date}.xlsx
```

### 12.6 Unlocked Calls Report

```
Date range (default: today IST; presets Today · 7 days · This month · Custom)
[API] GET /admin/unlocked-calls-report?fromDate&toDate
Summary cards: Revenue · Taxable · GST · Purchases · Unique buyers
List: date/time · user · call · gross ₹ · payment id (copyable); local search
[Export] → UnlockedCalls-{from}-{to}.xlsx → share sheet
```

---

## 13. Calls/quiz realtime connection

One socket for the whole app (see contract §13):
- Connect when the app is in the foreground (guest or with token); disconnect in the background.
- On connect: `join_quiz_settings`, `join_video_quiz_settings`; `join_quiz` only while the Live screen is open.
- On login/logout: reconnect with the new auth.

---

## 14. Push notifications

Decided by dev (client left it to us): ask **in context**, not on first launch, which gives a higher opt-in rate and is what Apple's guidelines recommend.
```
Ask after the first successful sign-in (first time only):
 → Primer sheet: "Get notified when a new call is posted." [Turn On] [Not Now]
 → [Turn On] → OS permission prompt (Android 13+ / iOS). Android 12 and below: granted automatically, no prompt
 → granted → FCM token → [API] POST /auth/fcm-token { token, appVersion, appVersionCode, platform }
 → [Not Now] → re-offer once, the next time the user opens Calls after 3 days; always available in Profile → Notifications
 → denied at OS level → Profile → Notifications shows "Turned off" + [Open Settings]
Token refresh / app update → re-register.
Foreground message → in-app toast with [View].
Tap routing (cold start, background, foreground):
  NEW_CALL / NEW_MESSAGE (callId) → Calls feed, jumped to that item (§6.3)
  WEEKLY_QUIZ_LIVE → Weekly Quiz
  data.url → known in-app route or in-app browser (https only)
  else → Calls
Tap while signed out → open the target; protected content shows the auth gate.
```

---

## 15. Launch popup

Client decision: same as the old app, **shown every time the app is opened** (cold start **and** return to the foreground).
```
On app open / resume → [API] GET /popup → show if isEnabled && imageUrl && targetUrl
 (modal card) image (aspect-fit) · title · [buttonText ↗] · close (X)
 button → targetUrl: https → in-app browser; app route → navigate
Not shown on top of: an active payment, e-sign, or a running quiz (shown on the next open instead)
```

---

## 16. Update banner

```
[API] GET /landing (also used on Dashboard start) → appVersion.latestVersionCode > installed build (expo-application)
 → slim banner at the top of Home: "A new version is available." [Update]
 → Android: market://details?id=com.nxt.rks (fallback to the Play web URL) · iOS: hidden until the App Store listing is live
 dismiss → hidden until the next cold start
```

---

## 17. Cross-cutting behaviour

| Topic | Behaviour |
|---|---|
| Android back | Close the drawer / open sheet / modal → pop the stack → on a drawer root screen: "Press back again to exit" (2s) |
| Offline | Top banner "You're offline"; cached data stays visible; mutations disabled with explanation |
| Loading | Skeletons matching the layout; no full-screen spinners except the payment/e-sign confirmation |
| Errors | Inline for forms; card with [Try Again] for screens; toasts only for background events |
| Empty states | Calm sentence + one action (brand voice, no exclamation marks) |
| Dates | IST everywhere; relative ("2h ago") under 24h, then "12 Jan, 3:15 pm" |
| Money | "₹1,499" (en-IN grouping); GST always shown separately before paying |
| Pull to refresh | All lists and Dashboard |
| Haptics | Light on option select (quiz), success on payment confirmed |
| Text | Title Case on buttons and hero; sentence case elsewhere; never "guaranteed", "100%", "sure-shot" |

---

## 18. Decisions (client answers, 2026-12-09)

| # | Decision | Status |
|---|---|---|
| F1 | Live Quiz and Weekly Quiz stay **two separate items**, each shown only when enabled/visible | Client |
| F2 | **Side bar (drawer)** instead of a bottom bar. User: Home/Dashboard · Calls · Plans · (Live Quiz) · (Weekly Quiz) · Profile. Admin: Admin · Post Call · My Profile | Client |
| F3 | Guests can open Profile for Appearance / Support / Legal | Approved |
| F4 | One purchase pipeline; **one-time investor verification** (PAN + DOB, then e-sign) as a 2-step guided flow; pending-payment confirmation on next launch | Client |
| F5 | Weekly quiz timer does not pause in the background | Approved |
| F6 | Push permission asked after first sign-in with a primer (dev's choice, delegated by client) | Decided |
| F7 | Launch popup shown **every time the app opens** (cold start + resume), as in the old app | Client |
| F8 | Change email/phone ask only for the new value + password | Approved |
| F9 | Live quiz shows right/wrong only in History | Approved |
| F10 | Replies are **inline in the main feed** with a quoted parent; tapping jumps to the parent in the same feed (WhatsApp/Telegram style) | Client |
| F11 | Prices always come from the backend (`/payment/quote`); the app never computes amounts | B01 fix |
