# Backend changes for the new app (uncommitted, for local testing)

> Made on 2026-12-09 in `rks_backend`. **Nothing is committed.** The client tests locally and commits.
> Every change is **backward compatible** with the live Android app (1.19) and the web apps (`rks_user`, `rks_frontend`) unless noted.
> Automated tests: `cd rks_backend && npm test` → 41 tests, all passing (23 existing + 18 new).

## Files

| File | Change |
|---|---|
| `src/utils/pricing.js` | **New.** Server-side pricing (B01) |
| `src/utils/pricing.test.js` | **New.** 9 tests |
| `src/utils/escapeRegex.js` | **New.** Escape search text |
| `src/controllers/payment.controller.js` | `getQuote` added; `createOrder` prices on the server; `verifyPayment` takes the coupon from the order |
| `src/routes/payment.routes.js` | `POST /payment/quote` |
| `src/controllers/esign.controller.js` | Webhook confirmed with Digio (B02); `DIGIO_BASE_URL` env; initiate returns a hosted `signingUrl` (2026-12-11) |
| `src/controllers/auth.controller.js` | Resend OTP + re-signup (B18), optional verified-login, action OTP + Google fixes (B19), remove FCM token (B12) |
| `src/routes/auth.routes.js` | `POST /auth/resend-otp`, `POST /auth/action-otp`, `POST /auth/fcm-token/remove` |
| `src/controllers/dailyCall.controller.js` | Search escaped; edit can't change protected fields |
| `src/controllers/chat.controller.js` | Search escaped |
| `src/controllers/authFixes.test.js` | **New.** 7 tests |
| `src/controllers/paymentCompatibility.test.js` | Webhook tests updated + forged-webhook test + signing URL test |
| `package.json` | New test files added to `npm test` |
| `src/controllers/videoQuiz.controller.js` | Weekly quiz: a 0-score attempt can't win (2026-12-12) |
| `src/utils/syncMobileNumber.js` | **New.** Fill an empty `mobileNumber` from the e-sign phone or checkout (2026-12-12) |
| `src/scripts/backfillMobileFromESign.js` | **New.** One-time backfill of `mobileNumber` for users who already signed (2026-12-12) |
| `src/controllers/esign.controller.js` (2026-12-12) | On signed (status check and webhook), copy `eSignPhone` into an empty `mobileNumber` |
| `src/controllers/payment.controller.js` (2026-12-12) | `create-order` accepts optional `mobileNumber` and saves it when the profile has none |

## New environment variables (all optional)

| Variable | Default | Purpose |
|---|---|---|
| `DIGIO_BASE_URL` | `https://api.digio.in` | Set to Digio's sandbox API URL for testing e-sign |
| `DIGIO_GATEWAY_URL` | sandbox gateway `https://ext.digio.in` when `DIGIO_BASE_URL` is the sandbox, else `https://app.digio.in` | Override the hosted signing page host |
| `REQUIRE_EMAIL_VERIFICATION` | off | `true` = unverified email accounts can't log in (they get a code). **Keep off until the old app is retired**, because 1.19 can't handle that response |

---

## B01: Prices are decided by the server

**What changed**
- `POST /api/payment/quote` (signed in) → `{ success, quote: { kind, planName, duration, callId, currency, base, discount, discountedBase, gst, total, coupon } }`.
  Body: `{ planName, duration }` or `{ callId }`, plus optional `couponCode` (a plan coupon **or** a quiz-winner coupon; the server works out which).
- `POST /api/payment/create-order` now computes the amount itself.
  - **New app:** sends no `amount`.
  - **Old clients** still send `amount`. It's accepted only if it matches a real price for that request: full price, any plan-coupon price for that duration, or the winner-coupon price. Matching allows ±₹1 for old rounding. Anything else → `400 { code: 'PRICE_MISMATCH' }`.
  - Order notes now include `couponCode`, `couponType` and `pricedBy: 'server'`.
- `verify-payment`: for server-priced orders, the coupon is read from the order (not the request), and only quiz-winner coupons are redeemed.
- New errors (`{ code, message }`): `PLAN_NOT_FOUND`, `INVALID_DURATION`, `DURATION_NOT_OFFERED`, `CALL_NOT_FOUND`, `CALL_FREE`, `ALREADY_UNLOCKED` (409), `COUPON_INVALID`, `COUPON_REDEEMED`, `COUPON_EXPIRED`, `COUPON_NOT_APPLICABLE`, `PRICE_MISMATCH`.

**How to test** (Razorpay test key)
1. Old app or web: buy a plan at full price, then with a plan coupon, then with a quiz-winner coupon, then unlock a call. All must still work.
2. With Postman/curl, call `create-order` with `"amount": 1` for a plan → expect `400 PRICE_MISMATCH`.
3. `POST /payment/quote` with `{ "planName": "<plan>", "duration": "monthly" }` → check base, GST and total.
4. Unlock a call you already own → `409 ALREADY_UNLOCKED`.

## B02: E-sign webhook can't be faked

**What changed:** on a "completed" webhook, the server now asks Digio (with our API credentials) whether the document is really signed before marking the user. If Digio says no, it's ignored. If Digio can't be reached, it returns 500 so Digio retries. `/esign/status` uses the same check. All Digio URLs use `DIGIO_BASE_URL`.

**How to test:** POST a fake `{ "payload": { "document": { "id": "<some user's eSignDocumentId>", "agreement_status": "completed" } } }` to `/api/esign/webhook`. The user must **stay** `pending`. A real signing still flips to `signed`.

## E-sign hosted signing page (2026-12-11)

**What changed:** `POST /api/esign/initiate` asks Digio for an access token (`generate_access_token: true`) and returns two new fields next to the existing ones:
- `signingUrl`: `<gateway>/#/gateway/login/<documentId>/<txnId>/<phone>?token_id=<GWT…>`. The new app opens it in a WebView and adds `&redirect_url=…`.
- `accessTokenValidTill`: the token lasts about 1 hour; after that the app calls initiate again.

`documentId` and `identifier` are unchanged, so the old app (Digio SDK) keeps working.

**How to test (sandbox):** start the backend with `rks-test.env` (it has the Digio sandbox creds and `DIGIO_BASE_URL=https://ext.digio.in:444`). Call initiate as a user who hasn't signed → the response has `signingUrl` starting with `https://ext.digio.in/`; opening it in a browser shows the agreement and "Sign Now". With the normal `.env` (production), the URL starts with `https://app.digio.in/`.

## B12: Logout stops push notifications

`POST /api/auth/fcm-token/remove { token }` (signed in) removes that device token.
**Test:** register a token, call remove, post a call. That device must not get the push.

## B18: Signup code problems

- `POST /api/auth/resend-otp { email }` (public): sends a new code to an unverified email account. Same reply whether or not the email exists. Limited to one per 30 s → `429 { code: 'OTP_RATE_LIMITED', retryAfterSeconds }`.
- Signing up again with an email that **never verified** now updates the details and sends a new code (before: 409, user stuck).
- Optional: `REQUIRE_EMAIL_VERIFICATION=true` makes login of unverified accounts return `403 { code: 'EMAIL_NOT_VERIFIED', email }` and send a code.

**Test:** sign up, wait out or ignore the code, call resend → new email; sign up again with the same email → new code, no 409.

## B19: Google accounts and password-only actions

- `POST /api/auth/action-otp` (signed in): emails a 6-digit code to the user (30 s cooldown).
- `change-phone`: Google accounts send `{ newPhone, otp }` instead of a password.
- `change-email`: Google accounts get `400 { code: 'GOOGLE_EMAIL_LOCKED' }`. Their email is their Google identity; changing it would break Google sign-in.
- `change-password`: Google accounts get `400 { code: 'NO_PASSWORD' }` (before: 500 crash).

**Test:** as a Google user, change-password → 400 (not 500); action-otp → email; change-phone with that code → phone updated; reuse the code → rejected.

## Realtime calls feed and plan chat (socket events)

New `src/utils/feedSocket.js`, started from `index.js` next to the quiz socket (same connection and token auth). Events carry only ids, never content; apps refetch through the REST endpoints, so locking and membership rules still apply.

| Client sends | Who may join | Server sends |
|---|---|---|
| `join_daily_calls` / `leave_daily_calls` | anyone (guests see locked cards) | `daily_call_changed { id, action }` after create / update / delete in `dailyCall.controller.js` |
| `join_plan_chat { planName }` / `leave_plan_chat { planName }` | admin, or an active member of that plan (same check as `GET /chat/get/:planName`); otherwise `plan_chat_error { planName, message }` | `chat_message_changed { planName, id, action }` after create / edit / delete in `chat.controller.js`, to that plan's room only |

`action` is `created`, `updated` or `deleted`. The old app ignores these events.

**Test:** restart the backend. Open Calls in the new app, post a call from the admin side → it appears within a second without reopening. Open a plan chat as a member, post a message for that plan → it appears. As a non-member, the chat stays "Members only" and gets no events.

## Weekly quiz: a 0-score attempt could win (2026-12-12)

**Bug:** `endQuiz` picked the top attempt by score, then time, with no minimum score. If the only player (or every player) scored 0 (all wrong or unanswered), that attempt still won and got the coupon. Scoring itself was correct.

**What changed:** `endQuiz` only considers attempts with `totalScore >= 1` (`MIN_WINNING_SCORE` at the top of the controller). If none qualify, the quiz ends with no winner and no coupon. The response message says so. The leaderboard is unchanged: everyone who played is still listed. The new app shows "No winner this week". The web admin already hides the winner card when there is none.

**Existing wrong winner:** a quiz that already ended keeps its saved winner (re-ending an ended quiz changes nothing, by design). To take back that coupon, clear `winner` on that quiz document in MongoDB. The coupon check only accepts the code when the quiz has that user as winner, so clearing it cancels the coupon.

**How to test:** start a quiz, have one user answer everything wrong (or let every timer run out), end it → no winner, no coupon; the app shows "No winner this week". Repeat with one correct answer → that user wins.

## Mobile number from e-sign (2026-12-12)

**Problem:** Google accounts have no `mobileNumber`, so checkout asked for one, even after e-sign, where they had already entered their Aadhaar-linked phone (saved only as `eSignPhone`). A number typed at checkout was only passed to Razorpay, so it was asked for again every time.

**What changed** (all through `src/utils/syncMobileNumber.js`):
- When e-sign becomes `signed` (`GET /esign/status` or the Digio webhook), an empty `mobileNumber` is set to `eSignPhone`. `GET /esign/status` for an already-signed user does the same, so existing users are filled in the next time the app checks.
- `POST /payment/create-order` accepts an optional `mobileNumber` and saves it the same way.
- Rules everywhere: the number must be a valid 10-digit Indian mobile, an existing `mobileNumber` is **never overwritten**, and a number another non-deleted account already uses is skipped, the same rule as change-phone. A failure here never blocks signing or payment.
- `eSignPhone` stays as it is: it's the number on the signed agreement. Users change their contact number from Profile → Change phone as before, and that doesn't touch `eSignPhone`.

**Backfill for users who already signed:** dry run first, then apply:
```
node src/scripts/backfillMobileFromESign.js
node src/scripts/backfillMobileFromESign.js --apply
```
It lists each user it sets or skips. Running it again changes nothing.

**Production checklist (dry run against the live database on 2026-12-14: 13 candidates):**
- Expect **10 updated, 3 skipped** with `--apply`. The dry run said 11 because it doesn't count the duplicate below.
- **Duplicate e-sign phone 8200688875:** `yashpatel90799@gmail.com` and `jayambey7766@gmail.com`. The first one processed gets it, and the other is skipped. This may be one person with two Google accounts. Decide which account should have it and set it by hand if needed.
- **Skipped because another account already uses the number:** `safe.fintech3105@gmail.com` (7877501132) and `pravinmalpani2@gmail.com` (9016131346). Their mobile number stays empty and checkout keeps asking. A number they type is saved only if it's free. Check whether the other account is the same person (for example an older email signup).
- After `--apply`, run the dry run again: it should list only the skipped accounts and update nothing.

**Old app / web:** they don't send `mobileNumber` to create-order, so they behave as before. They also benefit: a Google user who signs now gets a profile mobile number.

**How to test:** as a Google user with no mobile, complete e-sign → `/auth/me` shows `mobileNumber` equal to the e-sign phone; checkout no longer asks for it. With a second account that already uses that number, sign → `mobileNumber` stays empty (a warning is logged) and checkout asks; the typed number is saved if it's free.

## Hardening

- Search text in `/daily-calls`, `/daily-calls/admin/all`, `/chat/get/:plan` is matched literally (a search like `NIFTY (50` no longer errors).
- `PUT /daily-calls/:id` ignores `_id`, `isDeleted`, `createdAt`, `updatedAt`, `__v` and `attachments` in the body (files still replace attachments).

## Not changed (needs your decision)

**Decided 2026-12-14:**
- Coupon codes: keep public until the old app is retired and the web apps use `/payment/quote`, then hide them.
- Push copy: change to brand voice (no "!", no emoji).
- Google account deletion: confirm with an email code (`action-otp`), then the same scheduled deletion and grace period.
- Plan rename: memberships and chat will reference the plan ID (one-time DB migration).

| Item | Why not yet |
|---|---|
| Plan coupon codes are public in `GET /plans/getAllPlans` | The old app and web apps check coupons on the device and need the list. Hide them once those clients use `/payment/quote` |
| Push texts with emoji / "!" ("New Trading Call Posted! 📢") | Copy change visible to current users. Say the word and I'll change them to brand voice |
| `change-password` doesn't sign out other devices | The old app would sign the user out on the same device (it doesn't receive a new token) |
| Google account deletion (App Store 5.1.1(v)) | Needs a product decision (email-code confirmation is now possible via `action-otp`) |
| Plan rename orphans memberships/chat | Needs a migration decision |
