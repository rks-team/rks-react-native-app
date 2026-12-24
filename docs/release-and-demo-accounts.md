# iOS release and Apple review demo accounts

Last updated 2026-12-22. Read this first in a new chat. It covers what is live, what is not yet deployed, and how the iOS release and the Apple demo accounts get set up.

## ✅ Done (2026-12-22): production backend is live

- **Live now:** `22dec_with_ios_changes.zip` (backend `main` `6b70710`) on the production server, `brown-bison-509856.hostingersite.com`, with the 7 Apple settings (`APNS_KEY_P8` / `APPLE_KEY_P8` inline).
- **Rollback:** `14dec.zip` (`6f684ac`).
- **Backup** before the deploy: `~/Desktop/rks-prod-backup-22dec`, made with `mongodump`. Production is on the FREE Atlas tier, which has no snapshots. The production database is also named `test`; check the cluster in `MONGO_URI` before running any script.
- **Checked after the deploy:** the API, sockets and CORS; the live website (login, e-sign start, Razorpay opens); the Play Store Android app (login, purchase up to payment).
- **`migrateUserIndexes.js` on production:**
  - 750 users backfilled;
  - final indexes: `_id_`, `accountStatus_1`, `deletionScheduledFor_1`, `unique_active_googleId`, `isDemo_1`, `unique_active_email_v2`, `unique_active_appleId`.
- **`seedDemoAccounts.js` on production:** demo user on a quarterly "Cash Premium Group" with 2 unlocked calls; read-only demo admin; 5 sample customers.
- **Open (security):** rotate the production database password in Atlas, update `MONGO_URI` in hPanel, and consider restricting Atlas Network Access.

## ✅ Fixed (2026-12-23): iOS app icon

`assets/images/icon.png` was corrupted (striped and tripled) because `scripts/generate-icons.mjs` saved it with jimp's `.rgba(false)`. It now uses `.colorType(2)`: a clean 1024×1024 image with no alpha channel. Android icons were not affected. A new native build is needed to see it on the iPhone.

## ✅ Done (2026-12-23): checkout website is live

- `feature/ios-checkout` was merged into `rks_frontend` `main` (`2b85e86`, fast-forward from `f82de74`). Vercel deploys `main` to `try.rajeshkumarsodhani.com`, the live customer website. Rollback: Vercel Instant Rollback to the `f82de74` deployment.
- `rajeshkumarsodhani.com` is the separate marketing site (`rks-website`).
- App Review notes: `docs/app-review-notes.md`.

## 1. What is live right now

| Part | Live version | Where the code is |
|---|---|---|
| Backend (production server) | since 2026-12-22: commit `6b70710` (`22dec_with_ios_changes.zip`); before that `6f684ac` ("Realtime feed, e-sign signing URL, mobile sync and quiz winner fix"). (`14dec.zip` is byte-identical to `6f684ac`; kept as the rollback.) | `full rks/rks_backend` |
| Android app (Play Store) | 1.22, versionCode 24, commit `722e180` | `full rks/rks_react_native_project` |
| Old app | 1.19 (Capacitor, `rks_mobile`). Some users may still have it. | — |
| Customer website (try.rajeshkumarsodhani.com) | `main` at `2b85e86` since 2026-12-23; before that `f82de74` | `~/Documents/GitHub/rks_frontend` (NOT `full rks/rks_websites/rks_frontend`) |
| Admin website | unchanged | `full rks/rks_admin` |
| iOS app | not released. The first submission, 1.0 (1), was rejected. | same app repo |

## 2. Work not yet deployed (branches)

- **Backend, `feature/ios-release`, uncommitted on top of `6f684ac`:**
  - Sign in with Apple, plus Apple accounts with no email (add-email, Confirm with Apple);
  - iOS push straight to Apple (`apns.js`);
  - Google and Apple account delete and restore;
  - iOS web checkout handoff (`webHandoff`);
  - `EMAIL_REQUIRED` checks;
  - `trust proxy` and the optional `CORS_EXTRA_ORIGINS` setting;
  - admin users list gains `provider` and e-sign fields;
  - `src/scripts/migrateUserIndexes.js`.

  No new npm packages are needed. 94/94 tests pass. Don't commit the `.DS_Store` files. Claude never commits the backend; the user commits. Details: `docs/backend-changes.md`.
- **App, `feature/ios-release`, uncommitted on top of `722e180`:** iOS release work, including T8.7.9 (Apple accounts with no email).
- **Website, `feature/ios-checkout`:** the `/ios-checkout` pages. Also uncommitted: the Firebase guard in `src/firebase.js` and `src/firebaseMessaging.js`.

### Is the backend safe for the live clients? (checked 2026-12-21)

Yes:
- Every current user has an email, so the `EMAIL_REQUIRED` checks don't affect the live website, Android 1.22 or 1.19.
- Push to Android and web is unchanged.
- The admin users list only gains fields.
- Old 1.19, Google user tries to delete: the message changes from "contact support" to "enter the code". Nothing is deleted either way.
- The new email index is created on startup and is harmless. `migrateUserIndexes.js` drops the old indexes; run it after a backup.

## 3. Why the demo accounts live on production

The App Store build has one server address built in: production. Apple reviews the exact binary that users get, so the reviewer must use production. A hidden switch to the test server would break Apple's rule against hidden features.

The fix is an `isDemo` flag that makes the two demo accounts safe on production:
- the test server is for our own testing and TestFlight;
- production is for Apple review and real users.

## 4. Demo account design (built 2026-12-22, uncommitted on `feature/ios-release`)

Code:
- backend `src/utils/demo.js` (+ `demo.test.js`), `isDemo` in `user.model.js`, guard in `adminProtect`;
- filters in `admin.controller.js`, `callreport.controller.js`, `quiz.controller.js`, `videoQuiz.controller.js`;
- `blockDemoAccount` on change-email/phone/password; no reset code in `forgotPassword`;
- `src/scripts/seedDemoAccounts.js`;
- app: `isDemo` in `Me`, banner in `AdminTabs.tsx`.

`npm test` = 100/100.

Tested on the iPhone against the test DB (2026-12-22), all passed:
- demo admin: banner, only the 5 sample customers, posting refused;
- demo user: active quarterly membership, 2 unlocked calls, password change refused;
- real admin: no demo accounts in the user list or revenue report.

Flow steps 1 and 2 are done.

Decided with the user (2026-12-22):
- Demo emails: `appreview@rajeshkumarsodhani.com` (user, shown as "Rohan Sharma") and `appreview-admin@rajeshkumarsodhani.com` (admin).
- Demo user gets a QUARTERLY membership on a real plan (`DEMO_PLAN` env, default: first plan with quarterly pricing), started on the day the script runs. Rerun before each submission so it never expires during review.
- Real admins never see demo accounts, so sample payments stay out of real reports (`scopeCustomers`).
- The backend is deployed by zipping it and uploading to Hostinger (shared hosting). The scripts (`migrateUserIndexes.js`, `seedDemoAccounts.js`) are run FROM THIS MAC against the production MONGO_URI, not on the server.
- The user sets the demo passwords when running the script (env vars). They are never in code, `.env` or chat.

Design:

**Demo user** (email and password login, `isDemo: true`, role `user`):
- active membership for 1 year, plus a few unlocked calls, created by the setup script;
- change password, email and phone are blocked with a clear message;
- account deletion works for real, because Apple checks it; the setup script recreates the account;
- left out of live quiz leaderboards;
- the buy flow is visible; nobody is charged unless a payment is completed;
- screen recording is allowed on Calls, Call Details and the membership chat (`src/lib/screenCapture.ts`), so the App Review recording can show paid content. It stays blocked for everyone else.

**Demo admin** (`isDemo: true`, role `admin`):
- Inside `adminProtect`: a demo account making a non-GET request gets 403 `DEMO_READ_ONLY`. This blocks every admin change and every push to real users. Sockets only let the admin watch, so they need no change.
- All users, memberships, dashboard stats and the revenue report only include `isDemo` users when a demo admin opens them. The setup script adds about 5 made-up users with memberships and unlocked calls.
- The business's own content (calls, plans, quizzes, chat) is shown read-only.

**App:**
- `/me` returns `isDemo`;
- the admin screens show a "Demo – read only" banner;
- `DEMO_READ_ONLY` is shown as a toast.

The admin website gets the same read-only behaviour automatically.

**Setup script** (`src/scripts/seedDemoAccounts.js`): safe to re-run. It creates or resets both accounts and the made-up data. Passwords come from environment variables, never from the code.

## 5. Whole flow, in order

Status 2026-12-22: steps 1–5 done. The test server passed Android 1.22, the live website and the admin site. Backend `main` = `6b70710`; production zip = `backend zip/22dec_with_ios_changes.zip`. Next: step 6, back up the production DB.


The backend is deployed ONCE, with the demo code included, so production is only touched once.

1. **Build the demo code locally.** `isDemo` backend, setup script, tests, app banner and toast. Test against the local backend and the test DB on the iPhone.
2. **Run the setup script on the test DB.** Check both accounts on the iPhone. Admin writes should be blocked, and only made-up customers should be visible.
3. **You commit** the backend, app and website branches (without the `.DS_Store` files).
4. **Deploy the backend to the test server.** Check the live clients against it: website `f82de74` and Android 1.22 for login, payment, e-sign and push. Also check the iOS build.
5. **Merge the backend into `main`.** Merge to the backend's main only; the app and website stay on their branches until release.
6. **Back up the production DB.** Atlas snapshot or `mongodump`.
7. **Deploy the backend to production.** Keep `14dec.zip` as the rollback.
8. **Run `migrateUserIndexes.js` on production.**
9. **Run `seedDemoAccounts.js` on production, from this Mac** (`MONGO_URI` set to production for that one command only). Log in with both demo accounts on the production build.
10. **Remaining release work:**
    - register the sender email with Apple's Private Email Relay (T8.3.4);
    - deploy the checkout site to try.rajeshkumarsodhani.com (T8.7.8);
    - set `EXPO_PUBLIC_CHECKOUT_URL`.
11. **Upload to TestFlight**, do QA, then submit. Review notes: both logins, "admin is read-only to protect live customers", and a screen recording made on the test server of an admin posting a call and a user receiving it.
12. **Before every later submission**, run the setup script again to reset the demo accounts.

## 6. Needed from the user (answered 2026-12-22, see section 4)

- **Two email addresses on your domain** for the demo accounts, for example `appreview@rajeshkumarsodhani.com` and `appreview-admin@rajeshkumarsodhani.com`. Real mailboxes are better.
- **The membership the demo user gets.** Which plan or plans, and which duration.
- **How the backend is deployed.** Zip upload? Which host? Who runs scripts on the server?
- **Passwords.** You choose them and pass them as environment variables when running the setup script. Don't paste them in chat.
