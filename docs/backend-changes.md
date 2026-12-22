# Backend changes for the new app (uncommitted, for local testing)

> Made on 2026-12-09 in `rks_backend`. **Nothing is committed.** The client tests locally and commits.
> Every change is **backward compatible** with the live Android app (1.19) and the web apps (`rks_user`, `rks_frontend`) unless noted.
> Automated tests: `cd rks_backend && npm test` → 54 tests, all passing (7 for iOS push and 7 for Google delete/restore added 2026-12-17).

## What is live (checked 2026-12-21)

The production server runs `backend zip/14dec.zip`, which is identical to commit `6f684ac` (node_modules and uploads aside). Everything after `6f684ac` is still undeployed. That covers Sign in with Apple, iOS push (APNs), Google delete/restore, the web handoff, Apple accounts without an email, and the admin `provider` fields. All of it is uncommitted on `feature/ios-release`.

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
| `src/config/apns.js` (2026-12-17) | **New.** Sends iOS pushes straight to Apple (APNs, HTTP/2 + ES256 token) |
| `src/config/apns.test.js` (2026-12-17) | **New.** 7 tests |
| `src/config/firebaseAdmin.js` (2026-12-17) | `sendMulticastNotification` routes `pushService: 'apns'` tokens to Apple, the rest to FCM as before; removes dead APNs tokens |
| `src/models/user.model.js` (2026-12-17) | `fcmTokenDetails` gains `pushService` and `apnsEnvironment` |
| `src/controllers/auth.controller.js` (2026-12-17) | `POST /auth/fcm-token` stores `pushService` / `apnsEnvironment` from the iOS app |
| `src/controllers/accountDeletion.controller.js` (2026-12-17) | Accounts without a password (Google) delete with the emailed code `{ otp }` instead of "contact support" (T8.2.1) |
| `src/controllers/auth.controller.js` (2026-12-17) | `POST /auth/google` with `restoreDeletion: true` restores a Google account inside the 48-hour window (T8.2.2) |
| `src/controllers/accountDeletion.controller.test.js`, `authFixes.test.js` (2026-12-17) | Google delete tests replaced (3) + 4 restore tests |
| `src/config/appleAuth.js` + `appleAuth.test.js` (new, 2026-12-18) | Sign in with Apple: identity token check (Apple's public keys), code → refresh token, token revoke (T8.3) |
| `src/controllers/auth.controller.js`, `src/routes/auth.routes.js` (2026-12-18) | `POST /auth/apple` (T8.3.1); "use Sign in with Apple" messages on login / signup / change email / change password |
| `src/controllers/accountDeletion.controller.js` (2026-12-18) | Deleting an Apple account revokes its Apple token (T8.3.2) |
| `src/models/user.model.js`, `src/scripts/migrateUserIndexes.js` (2026-12-18) | `provider: 'apple'`, `appleId`, `appleRefreshToken` (hidden), partial unique index `unique_active_appleId` |
| `authFixes.test.js`, `accountDeletion.controller.test.js` (2026-12-18) | 7 Apple sign-in tests + 1 revoke test (70 tests pass) |
| `src/config/firebaseAdmin.js` (2026-12-18) | Outside production, `PUSH_TEST_EMAILS` (comma-separated) adds push test recipients to the 3 built-in test emails, e.g. an Apple relay address |
| `src/controllers/admin.controller.js` (2026-12-18) | `GET /admin/all-user` also returns `provider`, `eSignName`, `eSignPhone`; search matches e-sign name and phone (admins recognise Apple "Hide My Email" users) |

## New environment variables (all optional)

| Variable | Default | Purpose |
|---|---|---|
| `DIGIO_BASE_URL` | `https://api.digio.in` | Set to Digio's sandbox API URL for testing e-sign |
| `DIGIO_GATEWAY_URL` | sandbox gateway `https://ext.digio.in` when `DIGIO_BASE_URL` is the sandbox, else `https://app.digio.in` | Override the hosted signing page host |
| `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_KEY_P8` or `APNS_KEY_PATH`, `APNS_BUNDLE_ID` | iOS push off; `APNS_BUNDLE_ID` = `com.nxt.rks` | iOS push (T8.4). Key ID `C8YSFGSBV9` (the APNs `.p8` in `rks ios keys`), Team ID `9JJ82NJS58`. On a server put the `.p8` contents in `APNS_KEY_P8` (newlines as `\n`); never commit the file |
| `APPLE_KEY_ID`, `APPLE_KEY_P8` or `APPLE_KEY_PATH`, `APPLE_TEAM_ID`, `APPLE_BUNDLE_ID` | Apple sign-in works without them, but tokens aren't revoked on deletion; `APPLE_TEAM_ID` falls back to `APNS_TEAM_ID`; bundle `com.nxt.rks` | Sign in with Apple token revocation (T8.3.2). Key ID `T726UJ6FK6` (the Sign in with Apple `.p8` in `rks ios keys`, B22). Same `.p8` rules as APNs. Checked 2026-12-18: Apple accepts the client secret |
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

## iOS push straight to Apple (T8.4, 2026-12-17)

**Why:** the iOS app's token is a raw Apple (APNs) device token. Firebase can't send to it (it reported it invalid and the backend deleted it), so iOS got no pushes. Decided 2026-12-17: the backend sends iOS pushes to Apple directly; the app stays on expo-notifications without the Firebase SDK.

**What changed:**
- The iOS app (from 1.22) registers its token with `POST /auth/fcm-token` adding `pushService: "apns"` and `apnsEnvironment: "development" | "production"` (Simulator and dev builds = development/sandbox; TestFlight and App Store = production). The backend keeps `pushService` only when `platform` is `ios`.
- `sendMulticastNotification` (new calls, messages, weekly quiz) splits tokens: `pushService: "apns"` → Apple; everything else → FCM exactly as before. The test-email filter and `minVersionCode` rules apply to both.
- Apple message: `aps.alert` = same title and body, `sound: default`, and the same string data (`type`, `callId`, `price`, …) as top-level keys, so tapping opens the same screen as on Android.
- Tokens Apple reports as gone (410, `Unregistered`, `BadDeviceToken`) are removed like dead FCM tokens. Config errors (wrong bundle ID or key) don't remove tokens.
- Without the `APNS_*` variables iOS sends are skipped with a warning; Android and web are unaffected.

**Old app / web:** unchanged; they never send `pushService`, so their tokens stay on FCM.

**Checked 2026-12-17:** Apple accepts the key and Team ID on both the sandbox and production hosts (a made-up token gets `BadDeviceToken`, not an auth error).

**How to test:** add the `APNS_*` variables, restart the backend, sign in on the iOS Simulator with one of the test emails in `firebaseAdmin.js` and allow notifications. The user's `fcmTokenDetails` gets an entry with `pushService: "apns"`, `apnsEnvironment: "development"`. Post a call as admin → the Simulator shows the notification; tapping it opens the call. Android devices still get it through FCM.

## Google accounts: delete with an email code, restore by signing in again (T8.2, 2026-12-17)

**Why:** App Store guideline 5.1.1(v) requires deleting an account inside the app. Google accounts had no password, so they were told to contact support. Decided 2026-12-14 (email code) and 2026-12-16 (B11b).

**Delete:** `POST /auth/delete-account`
- Email accounts: `{ password }`, unchanged.
- Accounts without a password (Google, later Apple): first `POST /auth/action-otp` (emails a 6-digit code, valid 10 minutes, one request per 30 seconds), then `{ otp }`. A missing, wrong or expired code → `400 { code: "OTP_INVALID" }`. The code can be used once.
- After that, the same as before: `pending_deletion`, 48-hour window, signed out everywhere, push tokens cleared.

**Restore:** `POST /auth/google { token, restoreDeletion: true }`
- Inside the 48 hours a Google account is restored and signed in (200 with the normal login response).
- Without `restoreDeletion` the answer is unchanged: `403 ACCOUNT_PENDING_DELETION` with `deletionScheduledFor`. The message now says to sign in with Google again, not to contact support.
- After the 48 hours (before the cleanup job runs): `403 ACCOUNT_DELETED`, even with `restoreDeletion`.
- An email-password account is never restored through Google; it restores with `POST /auth/delete-account/cancel` as before.

**Old app / web:** the 1.19 app shows Google users the server's message instead of "contact support"; it can't send a code, so its users still need support or the new app. Nothing else changes for them.

**How to test:** sign in with Google → Delete Account → Send Code → enter the code from the email → Delete → you're signed out. Continue with Google → "Restore your account" → Restore Account → signed in, account active.

## Sign in with Apple (T8.3, 2026-12-18)

**Why:** App Store guideline 4.8: an app that offers Google sign-in must also offer Sign in with Apple (B11a). Guideline 5.1.1(v): deleting the account must revoke the Apple token.

**Sign in:** `POST /auth/apple { identityToken, authorizationCode?, fullName?: { givenName, familyName }, restoreDeletion? }` → the normal login response.
- The identity token is checked against Apple's public keys (`https://appleid.apple.com/auth/keys`, cached 1 hour, refetched for a new key ID): RS256, issuer `https://appleid.apple.com`, audience `com.nxt.rks`, not expired. Bad token → `401 APPLE_TOKEN_INVALID`.
- The account is found by `appleId` (Apple's `sub`). The email comes only from the token, never the request body. It may be a "Hide My Email" address (`…@privaterelay.appleid.com`).
- New account: `provider: 'apple'`, verified, no mobile number (like Google). Apple sends the name only on the first sign-in, so it's used only then; with no name the account gets the email's first part, or "RKS User" for a relay address.
- Email already used by another account → `409 EMAIL_USES_PASSWORD` or `409 EMAIL_USES_GOOGLE` (no automatic linking).
- No email in the token for a new account → `400 APPLE_EMAIL_MISSING`. **Changed 2026-12-21 (T8.7.9):** the account is now created without an email, see the section below.
- Pending deletion: same as Google (`403 ACCOUNT_PENDING_DELETION`; `restoreDeletion: true` inside 48 hours restores; after → `403 ACCOUNT_DELETED`).
- `authorizationCode` is exchanged with Apple for a refresh token, stored hidden (`appleRefreshToken`). If Apple or the key is unavailable, sign-in still succeeds (logged).

**Delete:** Apple accounts delete with the emailed code, like Google (T8.2.1). After the account is scheduled, the Apple token is revoked (`https://appleid.apple.com/auth/revoke`) in the background and removed. Restoring by signing in with Apple again stores a new token.

**Other endpoints:** password login, signup, change email and change password now name Apple for Apple accounts. Change email stays blocked for them (code `GOOGLE_EMAIL_LOCKED`, kept for app compatibility).

**Old app / web:** nothing changes; they have no Apple button. The new index is created on startup (or run `node src/scripts/migrateUserIndexes.js`).

**How to test (iOS Simulator signed in to an Apple Account in Settings):** Sign In → Continue with Apple → choose share or hide email → signed in; the user in Mongo has `provider: apple`, `appleId`, and `appleRefreshToken` set. Sign out and in again → same account. Profile hides Change Email / Change Password. Delete Account → code → deleted; backend log shows no revoke warning, `appleRefreshToken` gone; Apple ID Settings → Sign in with Apple no longer lists RKS. Continue with Apple again within 48 hours → Restore your account → Restore → signed in.

**Admin user list:** `GET /api/admin/all-user` now adds `provider`, `eSignName`, `eSignPhone` to each user, and search also matches the e-sign name and phone. Additive; the current admin website ignores them. Test: open User Status in the app as admin → the Apple test user shows an "Apple" badge; search by an e-sign name finds the user. Follow-ups for the admin website are in `docs/admin-website-changes.md`.

**Still to do (T8.3.4):** emails to relay addresses only arrive if the sender domain/email is registered in developer.apple.com → Certificates, IDs & Profiles → Services → Sign in with Apple for Email Communication (with SPF). Local test emails go to Ethereal, so check this on the test/production server.

## iOS web checkout handoff code (T8.7.1, 2026-12-19)

**Why:** D10: on iOS the app doesn't take payments; the buy buttons open the website checkout in Safari. The handoff code signs the user in on the website without typing their password again.

**Files:** new `src/models/webHandoff.model.js`, new `src/controllers/webHandoff.controller.js`, two routes added in `src/routes/auth.routes.js`.

**Create:** `POST /auth/web-handoff` (protect) `{ target: { type: 'call', callId } | { type: 'membership', planName, duration } }` → `201 { code, expiresAt, target }`.
- The target is checked with the same price quote as `/payment/quote`, so a bad target fails here (`400 INVALID_TARGET`, `404 CALL_NOT_FOUND` / `PLAN_NOT_FOUND`, `400 DURATION_NOT_OFFERED`, `409 ALREADY_UNLOCKED`, …) and the app can show it before opening Safari.
- The code is 32 random bytes (base64url, 43 characters), valid for **5 minutes**, single use. Only its SHA-256 is stored, with the user, their `tokenVersion` and the target. Making a new code deletes the user's older unused codes. MongoDB removes expired records (TTL index on `expiresAt`).

**Redeem:** `POST /auth/web-handoff/redeem` (public) `{ code }` → `200` with the same fields and 30-day token as `/auth/login`, plus `target` (always taken from the stored record).
- Marked used atomically: two requests with the same code can't both succeed.
- Unknown, used, expired code, or a `tokenVersion` changed since the code was made → `400 HANDOFF_INVALID` ("This checkout link has expired. Please log in to continue."). Deactivated / pending-deletion account → `401 ACCOUNT_DEACTIVATED`.
- Rate limit: 10 tries per minute per IP, in memory → `429 RATE_LIMITED`.
- **`trust proxy` (decided by the client 2026-12-19):** `index.js` now has `app.set('trust proxy', 1)`. The backend runs on Hostinger shared hosting, where Hostinger's web server proxies every request to Node; without this every request looked like it came from the proxy, so all users shared one rate-limit bucket. With it, Express takes the visitor's IP from the `X-Forwarded-For` header set by that one proxy hop. Only `req.ip` changes; nothing else in the backend reads it today. If the hosting ever changes to no proxy (Node reachable directly), remove it, since a client could then fake the header; if more than one proxy is added (e.g. Cloudflare in front of Hostinger), raise the number to match.

**Old app / web:** nothing changes; new endpoints only. The collection `webhandoffs` and its indexes are created on first use.

**Tested locally (2026-12-19):** no token → 401; bad target → 400; plan duration not offered → 400; membership and call codes → 201; redeem → 200 with token and target; reuse → 400; an older code after a new one → 400; 429 after 10 tries in a minute. Existing tests: 70/70 pass.

**Automated tests (T8.7.2, 2026-12-19):** new `src/controllers/webHandoff.controller.test.js`, added to `npm test` in `package.json` (83/83 pass). 13 tests: bad targets refused; price-check errors passed through; only the hash stored, 5-minute expiry, new code removes the old one; valid redeem gives a working token + target; reuse, expired, unknown, empty, oversized codes refused; deactivated / pending-deletion / deleted accounts refused; refused after logout-everywhere (`tokenVersion` changed) or if the user is gone; target comes from the stored record, not the request; 429 after 10 tries a minute per IP, other IPs unaffected. The controller now calls `pricing.computeQuote` through the module so tests can replace it (no behaviour change).

**Local CORS for a real iPhone (2026-12-19):** `index.js` also allows the origins listed in a new, optional env variable `CORS_EXTRA_ORIGINS` (comma-separated). Set only in the local `rks-test.env` (`http://192.168.1.12:8082`, the website dev server on the Mac's LAN IP) so Safari on a real iPhone can call the local backend. Leave it unset on the Hostinger servers; with it unset nothing changes. The production checkout website `https://try.rajeshkumarsodhani.com` is already in the CORS list.

**How to test yourself:** log in to get a token, `POST /api/auth/web-handoff` with a target, then `POST /api/auth/web-handoff/redeem` with the code (once works, twice fails; after 5 minutes fails).

## Apple accounts without an email (T8.7.9, 2026-12-21)

**Why:** a phone-only Apple Account (no email on the Apple ID) sends no `email` claim at all, not even a relay address, so Sign in with Apple failed with `APPLE_EMAIL_MISSING`. Decided 2026-12-21: create the account without an email and ask for one only when a feature needs it. Asking straight after Sign in with Apple risks rejection under App Store guidelines 4.8 / 5.1.1.

**Model (`user.model.js`):**
- `email` is required for every provider except `apple`.
- New hidden field `pendingEmail` holds the email waiting for its code.
- The unique email index is now `unique_active_email_v2`. It only covers accounts that have an email (`email: { $type: 'string' }`, plus active / pending deletion as before), so several Apple accounts without one don't clash.

**⚠ Database step, once per database (local test DB and production):** run `node src/scripts/migrateUserIndexes.js` after a `mongodump` backup. It creates `unique_active_email_v2` and drops the old `unique_active_email`. Mongoose also creates the v2 index on start. Until the old index is dropped, only one account without an email can exist (a second one fails with a duplicate-key error). The script also drops the legacy `email_1` and `googleId_1` indexes where they still exist (the test DB had both).

**Done on the local test DB (`test`) on 2026-12-21:** 0 users backfilled. `unique_active_email`, `email_1` and `googleId_1` were dropped. The remaining indexes are `_id_`, `accountStatus_1`, `deletionScheduledFor_1`, `unique_active_googleId`, `unique_active_appleId` and `unique_active_email_v2`. **Production: not run yet.**

**Sign in (`POST /auth/apple`):**
- With no email claim, a new account is created with no `email` field and the name "RKS User" (unless Apple sent a name). The response has no `email`.
- An account without an email picks up Apple's email if a later sign-in includes one (the user added an email to their Apple Account) and no other account uses it.
- **Name (2026-12-21):** an existing Apple account still named "RKS User" takes the name Apple sends. Apple sends the name only on the first sign-in after the user authorises the app (again, after Settings → Sign in with Apple → RKS → Stop Using). It was lost when that sign-in failed or found an old account. A real name is never overwritten. **Tested on the iPhone 2026-12-21:** after Stop Using (waiting a few minutes for it to take effect), Apple sent the name and it was saved.

**Add an email (new, both `protect`):**
- `POST /auth/add-email { email }` → emails a 6-digit code to that address (10 minutes, 30-second resend wait, same as the other codes).
  - `400 EMAIL_INVALID`.
  - `409 EMAIL_IN_USE` (another active or pending-deletion account has it).
  - `400 EMAIL_ALREADY_SET` (the account already has an email).
  - `429 OTP_RATE_LIMITED`.
- `POST /auth/add-email/verify { otp }` → saves the email.
  - `400 OTP_INVALID`.
  - `409 EMAIL_IN_USE` (it was taken in the meantime).

**Needs an email (`400 EMAIL_REQUIRED`):**
- `POST /payment/create-order`: the invoice is emailed. The invoice step after payment also skips sending, with a log line, if there is no email.
- `POST /auth/web-handoff`: the iOS app asks for the email before opening the website checkout.
- `POST /auth/action-otp`: there's nowhere to send the code.

E-sign does not need an email; it was only used in log lines, which now show the user ID instead.

**Confirm with Apple instead of an emailed code:** `POST /auth/delete-account` and `POST /auth/change-phone` also accept `{ appleIdentityToken }` for Apple accounts. The token comes from a fresh Sign in with Apple in the app. It is checked like a sign-in token and must belong to the same Apple user (`sub` = `appleId`); otherwise the response is `400 APPLE_CONFIRM_FAILED`. Apple accounts with an email can still use the emailed code.

**Old app / web:**
- Nothing changes for accounts that have an email.
- Old app builds never see an account without an email: they show the `APPLE_EMAIL_MISSING` error, which the new backend no longer sends.

**Tests:** 10 new tests in `authFixes.test.js`, `accountDeletion.controller.test.js` and `webHandoff.controller.test.js`. They cover: create without email, model validation, picking up a later email, action-otp refused, add-email send and verify, invalid / taken / already set, phone change and deletion confirmed with Apple (wrong Apple user refused), and create-order and web-handoff returning `EMAIL_REQUIRED`. `npm test`: 94/94 pass (including the name test).

**Files:**
- `src/models/user.model.js`
- `src/scripts/migrateUserIndexes.js`
- `src/controllers/auth.controller.js`
- `src/controllers/accountDeletion.controller.js`
- `src/controllers/payment.controller.js`
- `src/controllers/webHandoff.controller.js`
- `src/controllers/esign.controller.js` (log lines only)
- `src/routes/auth.routes.js`
- the 3 test files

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

## Apple review demo accounts (2026-12-22, uncommitted on feature/ios-release)

Full flow: `docs/release-and-demo-accounts.md`.

- **`isDemo` field on users** (Boolean, indexed). It can't be set from any API request; only `seedDemoAccounts.js` sets it.
- **`adminProtect`:** a demo admin gets 403 `DEMO_READ_ONLY` on anything other than GET, HEAD or OPTIONS. That covers every admin change and every push notification.
- **Customer screens** (all memberships, all users, dashboard stats, unlocked-calls revenue report, quiz question results, video quiz analytics) use `scopeCustomers`:
  - a demo admin sees only demo users;
  - a real admin never sees them.
- **Video quiz admin list and detail:** for a demo admin, the winner's phone and email are blanked.
- **Live quiz leaders, the video quiz public leaderboard and the weekly winner** leave out demo users, so a demo user can never win a prize.
- **Demo user:**
  - change-email, change-phone and change-password return 403 `DEMO_ACCOUNT_LOCKED`;
  - forgot-password sends no code.
- **`src/scripts/seedDemoAccounts.js`** (safe to re-run): creates or resets the 2 accounts and 5 sample customers. It sets passwords from `DEMO_USER_PASSWORD` and `DEMO_ADMIN_PASSWORD`, undoes a deletion, signs out old sessions and recreates the sample memberships and unlocks. It refuses to touch any real account with the same email.
- **Effect on live clients:** none. Nobody has `isDemo` until the script runs.
- **Tests:** `src/utils/demo.test.js`; `npm test` = 100/100.
