# RKS API Contract (for the mobile app)

> Phase 0, task **T0.2.1**. Source: `rks_backend/src` (routes, controllers, models, middleware), read on 2026-12-09.
> This lists **only** endpoints the mobile app uses (user + the 7 admin screens). Admin-web-only endpoints (quiz admin, popup admin, video-quiz admin) are out of scope.
> If the backend changes, update this file first, then the typed client in `src/api`.
> **Updated 2026-12-09** with the backend fixes in [`backend-changes.md`](./backend-changes.md) (uncommitted; marked **[NEW]** / **[CHANGED]** below).

---

## 0. Conventions

### 0.1 Base URLs

| Thing | Value |
|---|---|
| REST base | `<ORIGIN>/api` (e.g. `https://api.example.com/api`) → env `EXPO_PUBLIC_API_URL` |
| Socket.IO | `<ORIGIN>` (default namespace, default path `/socket.io`) → env `EXPO_PUBLIC_SOCKET_URL` |
| Uploaded files | `<ORIGIN>/uploads/<fileName>` (Express static) |

**File URL rule:** call attachments store `filePath` as produced by multer (`file.path`), which may be an **absolute server path** (e.g. `/srv/app/uploads/attachments-123.pdf`) or relative (`uploads/attachments-123.pdf`). The app must build URLs as:
`<ORIGIN>/uploads/` + *the part of `filePath` after the last `uploads/`* (fall back to the basename). Never concatenate `filePath` directly.
Popup `imageUrl`: if it starts with `http`, use as-is; else prefix `<ORIGIN>` (same rule).

### 0.2 Auth

- Header: `Authorization: Bearer <JWT>`. JWT lifetime **30 days**. There is **no refresh endpoint**, so on expiry (`401`) the user logs in again.
- Middleware variants:
  - `protect`: token required; user must be `accountStatus: active` and `tokenVersion` must match.
  - `optionalProtect`: guest allowed; an invalid token is silently treated as guest.
  - `adminProtect`: after `protect`, requires `role === "admin"`, else `403 { message: "Not authorized. Admin access only." }`.
  - `protectAllowPendingDeletion`: like `protect` but also allows `pending_deletion` (only `/payment/verify-payment`).

### 0.3 Errors

The backend has no single error envelope. The app's client normalises every non-2xx to:

```ts
type ApiError = { status: number | 'timeout' | 'network'; code?: string; message: string; data?: unknown };
```

`message` comes from `body.message` (or the raw text body, see `create-order`), else a generic message per status.

Known `code` values:

| code | Where | Meaning / app action |
|---|---|---|
| `ACCOUNT_DEACTIVATED` | any `protect` route, 401 | **Force logout** |
| `TOKEN_REVOKED` | any `protect` route, 401 | **Force logout** (token version bumped, e.g. after deletion request) |
| `ACCOUNT_PENDING_DELETION` | login 403, google 403, signup 409, verify-otp 403 | Show the cancel-deletion flow (email accounts) or "contact support" (Google) |
| `ACCOUNT_DELETED` | login 403 | Deletion window passed; account cannot be used |
| `LIVE_QUIZ_DISABLED` | `/quiz/active`, `/quiz/history`, `/quiz/submit` 403 | Hide live quiz |

Other 401s (`Not authorized, token failed / no token / user not found`) → clear the session, continue as guest.

### 0.4 Money

| Field | Unit |
|---|---|
| Plan `pricing.*`, coupon pricing, call `price` | **Rupees, before GST** |
| `create-order` body `amount` | **Rupees** (backend × 100) |
| Razorpay order `amount` | Paise |
| `Membership.amountPaid`, `UnlockedCall.amountPaid` | **Paise** (from the Razorpay order) |
| Admin report `grossAmount`, `totalRevenue`, dashboard `todayRevenue`, admin calls `totalRevenue` | Rupees |
| GST | 18%, added on top of the (discounted) base: `total = base + round(base × 0.18)` |

### 0.5 Dates

All dates are ISO strings (UTC). Display in **IST** (`Asia/Kolkata`). "Today" on the backend = IST day.

### 0.6 IDs

Mongo `_id` strings. Daily-call responses for users add `id` (= `_id`). Use `id ?? _id`.

---

## 1. Shared types

```ts
type Role = 'user' | 'admin';
type ESignStatus = 'none' | 'pending' | 'signed';
type AccountStatus = 'active' | 'pending_deletion' | 'deleted';
type Duration = 'monthly' | 'quarterly' | 'halfYearly' | 'yearly';

/** Returned by login / verify-otp / google / delete-account/cancel */
interface AuthResponse {
  id: string; email: string; name: string; role: Role;
  mobileNumber: string; eSignName: string; eSignPhone: string; eSignStatus: ESignStatus;
  panNumber: string; dob: string;           // dob is a free string, app sends 'YYYY-MM-DD'
  token: string;
}

/** GET /auth/me returns the whole user document minus password/otp */
interface Me {
  _id: string; name: string; email: string; mobileNumber: string; role: Role;
  provider: 'email' | 'google'; googleId?: string; isVerified: boolean;
  dob: string; panNumber: string; address: string; state: string; pinCode: string;
  eSignName: string; eSignPhone: string; eSignDocumentId: string; eSignStatus: ESignStatus;
  accountStatus: AccountStatus; tokenVersion: number;
  deletionRequestedAt: string | null; deletionScheduledFor: string | null; deletedAt: string | null;
  fcmTokens: string[]; fcmTokenDetails: unknown[];   // ignore in app
  createdAt: string; updatedAt: string;
}

interface Pricing { monthly: number | null; quarterly: number | null; halfYearly: number | null; yearly: number | null; }

interface Plan {
  _id: string; name: string; description: string; pricing: Pricing;
  coupons: { _id?: string; code: string; pricing: Partial<Pricing> }[];  // legacy `coupon` merged in by backend
  coupon?: { code: string | null; pricing: Partial<Pricing> };           // legacy, ignore
  createdAt: string; updatedAt: string;
}

interface Attachment { fileName: string; filePath: string; fileType: string; } // fileType = MIME

/** User-facing call (list, details, context) */
type DailyCallUser = UnlockedCall | LockedCall;
interface CallBase {
  id: string; type: 'CALL' | 'MESSAGE'; title: string; price: number; publishedAt: string;
  replyTo: { id: string; title: string } | null;
  isUnlocked: boolean; isPurchased: boolean;
}
interface UnlockedCall extends CallBase {
  isUnlocked: true; _id: string; scrip: string;
  action: string; entry: string; buyMore: string; target: string; stopLoss: string; // currently always "" (see note)
  rationale: string; additionalComments: string; attachments: Attachment[];
  isDeleted: false; createdAt: string; updatedAt: string;
}
interface LockedCall extends CallBase {
  isUnlocked: false; isPurchased: false; scrip: string;              // = title
  entry: 'Locked'; buyMore: 'Locked'; target: 'Locked'; stopLoss: 'Locked';
  rationale: 'Unlock to view content.'; additionalComments: ''; attachments: [];
}
```

> **Note: what a "call" contains today.** `POST /daily-calls` saves only `title`, `price`, `rationale`, `additionalComments`, `replyTo`, `type` and attachments. `scrip` is copied from `title`; `action/entry/buyMore/target/stopLoss` are always saved as `""`. The admin "Post Call" form therefore has **title, price, rationale (+ comments), attachments**. The paid content is the rationale text and attachments. Don't render empty level fields.
> For `getCallById`, `isPurchased` is `true` for every unlocked call (including free ones); in list/context it is `true` only when bought.

```ts
interface ChatMessage {
  _id: string; planName: string; content: string;
  author: { _id: string; name: string };
  replyTo: (Omit<ChatMessage, 'replyTo'> & { replyTo: string | null }) | null; // populated 1 level, author populated
  isEdited: boolean; isDeleted: boolean;          // deleted → content = "This message was deleted."
  createdAt: string; updatedAt: string;
}

interface Membership {
  _id: string; planName: string; duration: Duration; startDate: string; expiryDate: string;
  status: 'active' | 'expired' | 'cancelled';      // already "effective" (expiry checked)
  amountPaid: number;                               // paise
  createdAt: string; updatedAt: string;
}
```

---

## 2. Auth (`/api/auth`)

### POST `/auth/signup`: public
Body `{ name, email, password, mobileNumber }`, all required (backend checks presence only; password min length 6 is a model rule).
- `201 { message }`: OTP emailed (10 min validity). With backend `SKIP_OTP=true` the user is instantly verified (test mode) → go to login.
- `400` missing fields · `409 { message }` email exists (email/Google variant) · `409 { code: 'ACCOUNT_PENDING_DELETION' }` · `500` email send failed (user is deleted again, so they can retry).

### POST `/auth/verify-otp`: public
Body `{ email, otp }` → `200 AuthResponse`.
Errors: `404` not found / already verified · `400` expired ("sign up again") / invalid · `403 ACCOUNT_PENDING_DELETION`.
**[NEW]** `POST /auth/resend-otp { email }` (public) → `200 { message }` (same reply for unknown emails) · `429 { code: 'OTP_RATE_LIMITED', retryAfterSeconds }` (30 s cooldown).
**[CHANGED]** Signing up again with an email that never verified → `201` and a new code (no longer 409).

### POST `/auth/login`: public
Body `{ email, password }` → `200 AuthResponse`.
Errors: `400` missing · `401 { message: 'No account found with this email' }` · `401 { message: 'Invalid password' }` · `403 { message }` Google-linked account · `400` no password set · `403 { code: 'ACCOUNT_PENDING_DELETION', deletionScheduledFor }` · `403 { code: 'ACCOUNT_DELETED' }`.
Login checks `isVerified` only when the backend sets `REQUIRE_EMAIL_VERIFICATION=true` → `403 { code: 'EMAIL_NOT_VERIFIED', email }` (a code is emailed; go to Verify Email). Off by default while the old app is live.

### POST `/auth/google`: public
Body `{ token: <Google ID token> }`. The token's audience must be the backend's `GOOGLE_CLIENT_ID` (= the **web** client ID → native sign-in must request an ID token for the web client ID).
→ `200 AuthResponse` (creates the user on first login; `mobileNumber` empty).
Errors: `400` no token · `403 ACCOUNT_PENDING_DELETION` (+ `deletionScheduledFor`) · `409` email registered with password · `500` verification failed.

### POST `/auth/forgot-password`: public
Body `{ email }` → always `200 { message }` (no account enumeration); `500` if the email send fails. Only `provider: email`, active users actually get an OTP.

### POST `/auth/reset-password`: public
Body `{ email, otp, newPassword }` → `200 { message }`. Errors: `400` missing / not requested / expired / invalid · `404`.

### GET `/auth/me`: protect
→ `200 Me`.

### POST `/auth/change-email`: protect
Body `{ newEmail, password, oldEmail? }` → `200 { message, email }`. No OTP to the new address.
Errors: `400` missing / incorrect password / old email mismatch / email in use. **[CHANGED]** Google accounts → `400 { code: 'GOOGLE_EMAIL_LOCKED' }` (hide the option for them).

### POST `/auth/change-phone`: protect
Body `{ newPhone, password, oldPhone? }` → `200 { message, mobile }`.
**[CHANGED]** Google accounts send `{ newPhone, otp }` (code from `POST /auth/action-otp`) instead of a password; wrong/expired code → `400 { code: 'OTP_INVALID', message }`.
Errors: `400` missing / incorrect password / old phone mismatch / phone in use.

### POST `/auth/change-password`: protect
Body `{ currentPassword, newPassword }` → `200 { message }`. Errors: `400` missing / incorrect · **[CHANGED]** Google accounts → `400 { code: 'NO_PASSWORD' }`. Email accounts only.

### POST `/auth/action-otp`: protect **[NEW]**
Emails a 6-digit code (10 min) to the signed-in user → `200 { message }` · `429 { code: 'OTP_RATE_LIMITED', retryAfterSeconds }`. Used by Google accounts for Change Phone. Does **not** bump `tokenVersion` (other devices stay logged in).

### PUT `/auth/update-kyc`: protect
Body `{ panNumber, dob }`, both required. PAN must match `^[A-Z]{5}[0-9]{4}[A-Z]$` (backend uppercases). `dob` = free string; send `YYYY-MM-DD`, must not be in the future (client rule).
→ `200 { success: true, message, user: Me }`.

### POST `/auth/fcm-token`: protect
Body `{ token, appVersion: string, appVersionCode: number, platform: 'android' | 'ios' }` → `200 { message }`.
Push filtering: some pushes (weekly quiz) are only sent to tokens with `appVersionCode >= 19`, so **always send the real build number**.

### POST `/auth/fcm-token/remove`: protect **[NEW]**
Body `{ token }` → `200 { message }` · `400` missing. Call on sign-out, before clearing the session.

### POST `/auth/delete-account`: protect
Body `{ password }` → `200 { message, accountStatus: 'pending_deletion', deletionScheduledFor }`. Grace period **48 hours**. Side effects: `tokenVersion++` (all sessions die), FCM tokens cleared, sockets disconnected → app must log out locally right after.
Errors: `403` admins can't delete · `409` already pending · `400` Google account ("contact support") · `400` no password · `401 { message: 'Incorrect password.' }` (⚠ a 401 **without** a code, so don't force-logout on it; handle it on this screen).

### POST `/auth/delete-account/cancel`: public
Body `{ email, password }` → `200 AuthResponse & { message }`.
Errors: `400` missing / Google account · `404` no pending deletion · `410` window expired · `401` invalid password.

---

## 3. Home data

### GET `/landing`: public
```json
{
  "calls": [{ "_id": "…", "title": "…", "unlockPrice": "499", "createdAt": "…" }],   // latest 3 CALLs
  "appVersion": {
    "latestVersion": "1.18", "latestVersionCode": 19, "minRequiredVersion": 19,
    "updateUrl": "market://details?id=com.nxt.rks",
    "webUrl": "https://play.google.com/store/apps/details?id=com.nxt.rks",
    "releaseNotes": "Performance improvements & bug fixes"
  }
}
```
Update banner: show when `latestVersionCode > installed build`. `minRequiredVersion` exists but the old app never used it (no forced update). Parity: banner only.

### GET `/dashboard`: protect
```json
{
  "user": { "name": "…", "isVerified": true },
  "memberships": [{ "planName": "…", "expiryDate": "…", "isActive": true }],   // active only
  "stats": { "callsToday": 2 },                                                 // CALLs created today (IST)
  "recentUpdates": [{ "_id": "…", "title": "…", "createdAt": "…", "type": "CALL", "callType": "CALL" }] // latest 3
}
```

### GET `/memberships`: protect
→ `200 Membership[]`: the **latest membership per plan**, newest first, status already effective.

---

## 4. Daily calls (`/api/daily-calls`)

### GET `/daily-calls`: optionalProtect
Query: `limit` (default 10), `beforeId` (cursor: returns items published **before** that item), `search` (regex on title/scrip, case-insensitive).
→ `200 DailyCallUser[]` sorted by `publishedAt` desc. End of list = fewer than `limit` items.
Old app: page size 10 when browsing (chat: 30), `limit=50` for search. **No total count.**

### GET `/daily-calls/:id`: optionalProtect
→ `200 DailyCallUser` · `404 { message: 'Call not found' }` (also for deleted).

### GET `/daily-calls/context/:id`: optionalProtect
→ the target plus up to **2 older and 2 newer** items (any type), sorted by `publishedAt` desc. Used to jump to the parent call of a `MESSAGE` (`replyTo.id`) inside the feed.
For admins, the response is the admin shape (below).

### Admin: GET `/daily-calls/admin/all`: admin
Query: `limit` (default 10), `beforeId` (cursor on `createdAt`), `search` (title/scrip/rationale).
→ `200 DailyCallAdmin[]` = full document + `replyTo: { _id, title } | null` + `purchaseCount: number` + `totalRevenue: number` (₹).

### Admin: POST `/daily-calls`: admin, `multipart/form-data`
Fields: `title` (required), `price` (required; `0` = free), `type` (`CALL` | `MESSAGE`), `rationale`, `additionalComments`, `replyTo` (call id), `attachments` (file field, **max 5**, each ≤ **10 MB**, types jpeg/jpg/png/gif/pdf/doc/docx).
Old app conventions: **Call** = `type=CALL`, title, price, rationale, files. **Reply/update** = `type=MESSAGE`, `replyTo=<callId>`, `price=0`, text as `title`.
→ `201 DailyCall` (raw document). Side effect: push to **all users** `{ type: 'NEW_CALL' | 'NEW_MESSAGE', callId, price }`.
Errors: `400` title/price missing · upload errors (multer) come back as `500` with an HTML/text body; validate file type/size **before** upload.

### Admin: PUT `/daily-calls/:id`: admin, multipart
Any fields of the model (title also overwrites scrip). **If files are sent they replace all existing attachments**; sending no files keeps the existing ones (there is no way to remove one attachment without re-uploading the rest).
→ `200 DailyCall` · `404`.

### Admin: DELETE `/daily-calls/:id`: admin
Soft delete → `200 { message }` · `404`.

---

## 5. Plans (`/api/plans`)

| Method & path | Auth | Body | Response |
|---|---|---|---|
| GET `/plans/getAllPlans` | public | – | `200 Plan[]` (⚠ includes coupon codes) |
| GET `/plans/by-name/:planName` | admin | – | `200 Plan` · `404` |
| POST `/plans/createPlan` | admin | `{ name, description, pricing: Pricing, coupons?: {code, pricing}[] }` | `201 Plan` · `400` missing / duplicate name |
| PUT `/plans/update/:planId` | admin | same as create (all required) | `200 Plan` · `400` · `404` |
| DELETE `/plans/delete/:planId` | admin | – | `200 { message }` · `400 { message: 'Cannot delete plan: N user(s) are actively subscribed…' }` · `404` |

Deleting a plan also deletes its chat messages and old memberships (irreversible; confirm strongly in the UI).
Renaming a plan does **not** migrate existing memberships or chat (both keyed by `planName`), so warn admins in Edit Plan.

---

## 6. Plan chat (`/api/chat`)

### GET `/chat/get/:planName`: protect (active member of that plan, or admin)
Query: `limit` (default 30), `beforeId` (older than that message), `search` (regex on content).
→ `200 ChatMessage[]` in **chronological order (oldest → newest)** within the page. Load older pages with `beforeId = first item's _id`.
`403 { message: 'Not authorized to view this plan.' }` → no active membership.
`planName` must be URL-encoded.

### Admin
| Method & path | Body | Response |
|---|---|---|
| POST `/chat/create` | `{ planName, content, replyTo? }` | `201 ChatMessage` (populated) · `400` · `404` plan not found |
| PUT `/chat/edit/:messageId` | `{ content }` | `200 ChatMessage` (author populated, replyTo **not** populated) · `400` deleted/missing · `404` |
| DELETE `/chat/delete/:messageId` | – | `200 ChatMessage` (soft: `isDeleted: true`, content replaced) |

No realtime: refresh on focus, pull-to-refresh, and after own mutations.

---

## 7. Payments (`/api/payment`)

### POST `/payment/quote`: protect **[NEW]**
Body `{ planName, duration }` or `{ callId }`, optional `couponCode` (plan coupon or quiz-winner coupon; the server decides which).
→ `200 { success: true, quote: { kind: 'membership' | 'call', planName, duration, callId, title?, currency: 'INR', base, discount, discountedBase, gst, total, coupon: null | { code, type: 'plan' | 'winner', discountPercentage? } } }` (₹).
Errors `{ code, message }`: `400 PLAN_REQUIRED | INVALID_DURATION | DURATION_NOT_OFFERED | CALL_FREE | COUPON_INVALID | COUPON_REDEEMED | COUPON_EXPIRED | COUPON_NOT_APPLICABLE` · `404 PLAN_NOT_FOUND | CALL_NOT_FOUND` · `409 ALREADY_UNLOCKED`.
**The app shows prices only from this endpoint** and re-quotes when duration or coupon changes.

### POST `/payment/create-order`: protect **[CHANGED]**
Body `{ planName?, duration?, callId?, couponCode? }`. **The new app sends no `amount`**: the server prices the order (same rules as `/quote`).
(Old clients still send `amount`; it's accepted only if it equals a legitimate price, else `400 { code: 'PRICE_MISMATCH' }`.)
→ `200 { id: 'order_…', amount /* paise */, currency, receipt, status, notes: { userId, planName, duration, callId, couponCode, couponType, pricedBy: 'server' }, key_id, … }`.
Errors: the quote errors above · `400 PRICE_MISMATCH` · `500 { message }`.

### POST `/payment/verify-payment`: protectAllowPendingDeletion
Body:
```ts
{
  razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string;
  // one of:
  planName?: string; duration?: Duration;   // membership
  callId?: string;                          // call unlock
  couponCode?: string;                      // winner coupon only
  // billing (stored on user if present; used on the invoice):
  isBusiness?: boolean; companyName?: string; gstNumber?: string;
  email?: string; address?: string; state?: string; pinCode?: string; panNumber?: string; dob?: string;
}
```
`planName/duration/callId` **must equal** what was sent to `create-order` (checked against order notes). **[CHANGED]** For server-priced orders the coupon is taken from the order notes; `couponCode` in this body is ignored.
→ `201 { status: 'success', message, orderId }`, or `200 { status: 'success', message: 'Membership payment already processed' }` (idempotent retry).
Errors: `400 { status: 'failure', message: 'Invalid signature' }` · `400` not captured · `403` order/user mismatch · `403` order created after deletion request · `400` coupon invalid/expired/redeemed/not applicable · `400` invalid plan/duration · `502` Razorpay unreachable (**retry later**) · `500`.
Invoice email is sent in the background (to `email` or the account email).
Membership renewal: if an active membership for the same plan exists, the new period **extends from its expiry**.

### 7.3 Price calculation the old app used (reference only; the new app uses `/payment/quote`)

```
base      = plan.pricing[duration]           // or call.price
coupon    = plan coupon  → base = coupon.pricing[duration]
          | winner coupon → base = discountedBase from /video-quiz/validate-coupon
gst       = round(base × 0.18)
amount    = base + gst                        // sent to create-order (₹)
```

---

## 8. E-Sign (`/api/esign`)

### POST `/esign/initiate`: protect
Body `{ name, phone }` (phone = 10 digits).
→ `200 { success: true, documentId, identifier /* = phone */, eSignName, eSignPhone }` and the user becomes `eSignStatus: pending`.
**[CHANGED 2026-12-11]** Also returns `signingUrl` (Digio hosted page with an access token; the app appends `&redirect_url=`) and `accessTokenValidTill` (about 1 hour).
→ `200 { success: true, alreadySigned: true, message }` if already signed.
Errors: `400` missing / invalid phone · `500 { message, details }` (Digio error).
Signing method: **Aadhaar** e-sign, document expires in **10 days**. Each call creates a **new** Digio document.

### GET `/esign/status`: protect
→ `200 { signed: true }` · `200 { signed: false, status: <digio agreement_status> }` · `400 { message: 'No pending e-sign document found.' }` · `500`.
Also flips the user to `signed` when Digio says completed. Re-read `/auth/me` afterwards.

(`POST /esign/webhook` is called by Digio, not the app. **[CHANGED]** It now confirms with Digio before marking a user signed.)

---

## 9. Live quiz (`/api/quiz`)

### GET `/quiz/settings`: public
→ `200 { success: true, quizEnabled: boolean, questionDurationSeconds: number }`. **Fail closed**: hide on any error.

### GET `/quiz/active`: optionalProtect + quiz enabled (admins bypass)
→ `200 { success: true, active: false, question: null }`, or
```json
{
  "success": true, "active": true,
  "question": { "id": "…", "questionText": "…", "options": ["…"], "durationSeconds": 15 },
  "serverStartTime": "…", "serverEndTime": "…", "remainingSeconds": 9,
  "userHasAnswered": false,
  "userAnswer": null   // or { selectedOptionIndex, isCorrect, timeTakenSeconds }
}
```
`403 LIVE_QUIZ_DISABLED`.
**Countdown:** use `remainingSeconds` from the response (don't trust the device clock against `serverEndTime`).

### POST `/quiz/submit`: protect + enabled (REST fallback)
Body `{ questionId, selectedOptionIndex: number }` → `201 { success, answer: { id, selectedOptionIndex, isCorrect, timeTakenSeconds } }`.
Errors: `400` no longer active / time expired (2s grace) / invalid option / already answered · `404`.
Note the REST response reveals `isCorrect` immediately; the socket path does not.

### GET `/quiz/history`: protect + enabled
→ `200 { success: true, history: [{ id, questionText, options, correctOptionIndex, createdAt, userAnswer: null | { selectedOptionIndex, isCorrect, timeTakenSeconds, submittedAt } }] }` (completed questions only, newest first).

---

## 10. Weekly video quiz (`/api/video-quiz`)

### GET `/video-quiz/visibility`: optionalProtect
→ `200 { success: true, videoQuizWinnerOnly, videoQuizHidden, isWinner, visible }`. Show the feature only when `visible`.

### GET `/video-quiz/active`: optionalProtect
Possible responses (all `200`, `success: true`):

| Case | Shape |
|---|---|
| Hidden for this user | `{ active: false, hidden: true }` |
| Nothing live or ended | `{ active: false, message }` |
| **Live, not attempted** | `{ active: true, isEnded: false, alreadyAttempted: false, quiz: { _id, title, description, videoUrl, thumbnailUrl, totalQuestions, prize, questions: [{ questionIndex, _id, questionText, options[4], timerSeconds }] } }` |
| Live, already attempted | `{ active: true, isEnded: false, alreadyAttempted: true, quiz: { …, questions: [{ questionIndex, questionText, options, correctOptionIndex, explanation }] }, attempt }` |
| **Ended** (latest) | `{ active: false, isEnded: true, alreadyAttempted, quiz: { …, questions (with answers), winner, leaderboard: [{ rank, displayName, score }] }, attempt \| null }` |

`prize = null | { enabled: true, discountPercentage, applicableFor: 'calls' | 'membership' | 'both', maxDiscountRupees: number | null, validityDays }`
`winner = null | { isWinner: true, name, couponCode, discountPercentage, applicableFor, maxDiscountRupees, expiresAt, isRedeemed, announcement } | { isWinner: false, name, announcement }`
`attempt = { _id, quizId, userId, answers: [{ questionIndex, questionText, selectedOption: number | null, correctOption, isCorrect, timeTakenSeconds }], totalScore, totalQuestions, totalTimeTaken, status, completedAt }`
`announcement` strings contain emoji and "!", so **don't display them verbatim** (brand voice); build our own copy from `isWinner` and `name`.

### POST `/video-quiz/submit`: protect
Body `{ quizId, answers: [{ questionIndex: number, selectedOption: number | null, timeTakenSeconds: number }] }`.
Missing questions count as unanswered with full time. Time is capped at `timerSeconds + 2`. Ranking = score desc, then total time asc.
→ `201 { success, message, attempt, quizReview: { _id, title, videoUrl, questions (full) } }`.
Errors: `403` not visible · `400` quizId/answers missing · `404` · `400` quiz not live · `400 { attempt }` already attempted (one attempt only).

### GET `/video-quiz/my-attempt/:quizId`: protect
→ `200 { success, attempt, quiz: { _id, title, videoUrl, questions } | null }` · `403` · `404`.

### POST `/video-quiz/validate-coupon`: protect
Body `{ couponCode, type: 'call' | 'membership', originalPrice: number /* ₹ before GST */ }`.
→ `200 { success, valid: true, couponCode, discountPercentage, originalPrice, discountAmount, discountedBase, gst, totalPayable, maxDiscountRupees, quizId }`.
`maxDiscountRupees` cap applies to **membership only**.
Errors: `400` missing/invalid type/price · `404` not this user's coupon · `400` redeemed / expired / not applicable.

---

## 11. Admin (`/api/admin`)

### GET `/admin/dashboard-stats`
→ `200 { success: true, stats: { totalUsers, callsPostedToday /* any type, IST */, todayRevenue /* ₹, unlocked calls only */ } }`.

### GET `/admin/all-user`
Query: `page` (≥1 → paginated mode), `limit` (default 20), `tab` = `subscribed` (default) | `nonsubscribed` | `all`, `search` (name/email/mobile/plan/PAN/DOB/address/state/pin; case-insensitive substring), `exportAll=true` (unpaginated).
Paginated → `{ totalUsers, subscribedCount, nonSubscribedCount, page, limit, totalPages, hasMore, totalFilteredItems, users: AdminUser[], … }` (use `users`).
Export → `{ totalUsers, subscribedUsers[], nonSubscribedUsers[], allUsers[], subscribedCount, nonSubscribedCount }` (full lists, filtered by search).
```ts
interface AdminUser {
  _id; name; email; mobileNumber; role; createdAt; address; state; pinCode; panNumber; dob;
  accountStatus; deletedAt;
  memberships: { _id, planName, duration, status, startDate, expiryDate, amountPaid /*paise*/, razorpayPaymentId, razorpayOrderId }[];
  unlockedCalls: { callId, title, purchasedAt, amountPaid /*paise*/ }[];
  unlockedCallsTotal; membershipsTotal; totalAmountPaid;    // ₹
  planName?; status?; expiryDate?;                          // subscribed users: latest membership
}
```
"Subscribed" = has any membership **or** any unlocked call (ever).
⚠ "Total users" here counts every user record including deleted ones; `dashboard-stats.totalUsers` excludes deleted.

### GET `/admin/unlocked-calls-report`
Query: `fromDate`, `toDate` (IST dates `YYYY-MM-DD`; both optional).
→ `200 { success, summary: { totalRevenue, totalTaxableAmount, totalGST, totalPurchases, uniqueBuyers }, purchases: [{ _id, purchasedAt, razorpayPaymentId, userName, mobileNumber, email, panNumber, dob, callTitle, grossAmount, taxableAmount, gstAmount }] }` (₹, newest first).

---

## 12. Popup (`/api/popup`)

### GET `/popup`: public
→ `200 { success: true, data: { isEnabled, imageUrl, targetUrl, buttonText, title, expiresAt } }`.
Show only when `isEnabled && imageUrl && targetUrl`. The backend auto-disables after `expiresAt`.

---

## 13. Socket.IO

Connect: `io(SOCKET_URL, { transports: ['websocket'], auth: { token } })`. The token is optional (guests can connect). An invalid or revoked token connects as **guest** (no error event), so re-connect with the new token after login/logout.
The server disconnects all of a user's sockets when they request account deletion.

| Client → server | Server → client | Notes |
|---|---|---|
| `join_quiz_settings` | `quiz_settings_updated { quizEnabled, updatedAt }` | Global live-quiz switch |
| `join_video_quiz_settings` | `video_quiz_visibility_updated { videoQuizWinnerOnly, videoQuizHidden, updatedAt }` | Doesn't include `isWinner` → **refetch `/video-quiz/visibility`** on this event |
| `join_quiz` | `quiz_availability_changed { quizEnabled }` (immediately if disabled, and on changes) | Joins `quiz_room` |
| | `new_question_active { question: { id, questionText, options, durationSeconds }, serverStartTime, serverEndTime }` | New live question. Compute the countdown from `durationSeconds` at receipt |
| `submit_answer { questionId, selectedOptionIndex }` | `answer_confirmed { success, answerId, selectedOptionIndex, timeTakenSeconds, serverProcessingMs }` | Requires an authenticated socket |
| | `answer_error { message }` | Inactive question / expired (2s grace) / invalid option / duplicate / unauthenticated / disabled |

Rooms must be re-joined after every reconnect.

---

## 14. Push payloads (FCM)

Sent with `notification { title, body }` + `data` (all strings) + Android `channelId: 'rks_alerts'`, high priority. No APNs-specific block (iOS gets a standard alert).

| Trigger | `data` | Title / body | Open |
|---|---|---|---|
| Admin posts a call | `{ type: 'NEW_CALL', callId, price }` | "New Trading Call Posted! 📢" / call title | Call Details `callId` |
| Admin posts a reply/update | `{ type: 'NEW_MESSAGE', callId, price: '0' }` | "New Message" / text | The message in the calls feed (context of `callId`) |
| Weekly quiz goes live | `{ type: 'WEEKLY_QUIZ_LIVE', quizId }` (only to `appVersionCode >= 19`) | "Weekly Quiz Live! 🎯" | Weekly Video Quiz |

Notification text is produced by the backend (it doesn't follow the brand voice). Changing it is a backend task, logged in guide §18.
