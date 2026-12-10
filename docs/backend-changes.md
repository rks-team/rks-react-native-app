# Backend changes for the new app (uncommitted, for local testing)

> Made on 2026-12-09 in `rks_backend`. **Nothing is committed.** The client tests locally and commits.
> Every change is **backward compatible** with the live Android app (1.19) and the web apps (`rks_user`, `rks_frontend`) unless noted.
> Automated tests: `cd rks_backend && npm test` → 40 tests, all passing (23 existing + 17 new).

## Files

| File | Change |
|---|---|
| `src/utils/pricing.js` | **New.** Server-side pricing (B01) |
| `src/utils/pricing.test.js` | **New.** 9 tests |
| `src/utils/escapeRegex.js` | **New.** Escape search text |
| `src/controllers/payment.controller.js` | `getQuote` added; `createOrder` prices on the server; `verifyPayment` takes the coupon from the order |
| `src/routes/payment.routes.js` | `POST /payment/quote` |
| `src/controllers/esign.controller.js` | Webhook confirmed with Digio (B02); `DIGIO_BASE_URL` env |
| `src/controllers/auth.controller.js` | Resend OTP + re-signup (B18), optional verified-login, action OTP + Google fixes (B19), remove FCM token (B12) |
| `src/routes/auth.routes.js` | `POST /auth/resend-otp`, `POST /auth/action-otp`, `POST /auth/fcm-token/remove` |
| `src/controllers/dailyCall.controller.js` | Search escaped; edit can't change protected fields |
| `src/controllers/chat.controller.js` | Search escaped |
| `src/controllers/authFixes.test.js` | **New.** 7 tests |
| `src/controllers/paymentCompatibility.test.js` | Webhook tests updated + forged-webhook test |
| `package.json` | New test files added to `npm test` |

## New environment variables (all optional)

| Variable | Default | Purpose |
|---|---|---|
| `DIGIO_BASE_URL` | `https://api.digio.in` | Set to Digio's sandbox API URL for testing e-sign |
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

## Hardening

- Search text in `/daily-calls`, `/daily-calls/admin/all`, `/chat/get/:plan` is matched literally (a search like `NIFTY (50` no longer errors).
- `PUT /daily-calls/:id` ignores `_id`, `isDeleted`, `createdAt`, `updatedAt`, `__v` and `attachments` in the body (files still replace attachments).

## Not changed (needs your decision)

| Item | Why not yet |
|---|---|
| Plan coupon codes are public in `GET /plans/getAllPlans` | The old app and web apps check coupons on the device and need the list. Hide them once those clients use `/payment/quote` |
| Push texts with emoji / "!" ("New Trading Call Posted! 📢") | Copy change visible to current users. Say the word and I'll change them to brand voice |
| `change-password` doesn't sign out other devices | The old app would sign the user out on the same device (it doesn't receive a new token) |
| Google account deletion (App Store 5.1.1(v)) | Needs a product decision (email-code confirmation is now possible via `action-otp`) |
| Plan rename orphans memberships/chat | Needs a migration decision |
