# Admin website (rks_admin): changes to make later

The admin website (`/Users/safe/Desktop/Projects/full rks/rks_admin`, GitHub `rks_admin`, Vite + React) shows the same data as the admin screens in the app. When the app's admin screens change, the matching change is listed here so the website can follow. Nothing in this list has been done on the website yet.

Status: `[ ]` to do, `[x]` done (with date).

## Sign in with Apple users (T8.3, logged 2026-12-18)

**Background:** Apple users can choose "Hide My Email". Their stored email is then a relay address such as `v2y7pyj9f2@privaterelay.appleid.com`. It's unique and permanent, and mail sent to it is forwarded to the user. It still doesn't tell an admin who the person is, so admin screens show how the user signed in plus their phone and e-sign name.

**Backend (done 2026-12-18, uncommitted):** `GET /api/admin/all-user` now also returns `provider` (`email` / `google` / `apple`), `eSignName` and `eSignPhone` on every user, and its search also matches the e-sign name and phone. Older admin builds ignore the new fields.

**Done in the app (2026-12-18):** User Status list shows an "Apple" badge, the phone falls back to the e-sign phone, and the e-sign name shows when it differs from the account name. User detail shows "Signed in with", e-sign name and e-sign phone, and explains relay addresses. The Excel export has "Signed in with", "E-sign name" and "E-sign phone" columns.

**To do on the website:**
- [ ] `src/pages/AdminUserStatusDashboard.tsx` (route `/admin/user-status`, uses `/api/admin/all-user`):
  - add `provider?`, `eSignName?`, `eSignPhone?` to the user type (line ~66)
  - show an "Apple" badge next to the name for `provider === 'apple'`
  - Mobile column: `mobileNumber || eSignPhone`
  - show the e-sign name (tooltip or second line) when it differs from the name
  - user detail dialog: rows "Signed in with", "E-sign name", "E-sign phone"; under a `@privaterelay.appleid.com` email, the note "Hidden by Apple: mail sent here is forwarded to the user."
  - Excel exports (summary ~line 320, calls ~349, memberships ~375): add "Signed in with", "E-sign name", "E-sign phone" columns
- [ ] `src/pages/AdminUserDashboard.tsx` (route `/admin/users`, uses `/api/admin/all-memberships`): the membership rows only have `user { name, email }`. Needs a backend change first: add `provider`, `mobileNumber`, `eSignPhone` to that endpoint's user lookup (`getAllUserMemberships` `$project`). Then show the Apple badge and a phone. Not needed in the app (its Memberships screen uses the same data and would need the same backend change).
- [ ] `src/pages/AdminCallPurchase.tsx` (route `/admin/unlocked-calls-report`, uses `/api/admin/unlocked-calls-report`): Mobile column is empty for Apple and Google users without a mobile number. Backend change first: return `eSignPhone` and `provider` from `callreport.controller.js`; then show `mobileNumber || eSignPhone`. Same for the app's Unlocked Calls report.
- [ ] `src/pages/AdminVideoQuiz.tsx`: already shows `phone || email`; no change needed unless the quiz endpoint's phone is empty for Apple users (check when testing).

## Apple accounts without an email (T8.7.9, 2026-12-21)

**Backend (uncommitted):** Apple accounts whose Apple ID is phone-only can now exist with **no `email`** (the field is missing in `/api/admin/all-user`, the membership list, call reports and quiz results) until the user adds one in the app.

**Done in the app:**
- User Status list shows "No email (Apple)" in place of the email.
- User detail shows "No email yet (Apple account without one)".
- The Excel export leaves the email cell empty.

**To do on the website:**
- [ ] Anywhere `user.email` is shown, searched or exported (`AdminUserStatusDashboard.tsx`, `AdminUserDashboard.tsx`, `AdminCallPurchase.tsx`, `AdminVideoQuiz.tsx`), treat it as optional: no `.toLowerCase()` on undefined, and show "No email" / "—".


## Demo admin (2026-12-22)
No change needed. The admin website uses the same API, so `appreview-admin@rajeshkumarsodhani.com` is read-only there too: changes return 403 with a message, and only the sample customers are shown. Optional: show a "Demo – read only" banner when `/auth/me` returns `isDemo: true`.
