# Testing the auth flows without the live mailbox

Written 2026-12-10 for **T3.1** (sign in, create account, email code, forgot password, restore account, sign out).
The live mailbox `info@rajeshkumarsodhani.com` must **not** be used for testing. This guide runs your local
backend against the **test database** with a **test mailbox**, without editing `rks_backend/.env` or any backend code.

---

## 0. How it works (read once)

- `rks_backend/index.js` loads `.env` with `dotenv.config()`, which **never overrides** a value that is already set.
- So we load a small extra file **first** (outside the repo, so it can't be committed by accident).
  Its values win; everything else (test `MONGO_URI`, JWT secret, Razorpay test keys…) still comes from `.env`.
- The mailer (`src/config/mailer.config.js`) always uses `secure: true`, which needs an SMTP server on **port 465**.
  Gmail and Hostinger offer 465. **Ethereal only offers 587**, so Ethereal needs a one-line backend change (Option B).

**Recommended:** Option A. You are creating a test mailbox anyway, so create it now and use it for all testing and the final check. No backend change is needed.

---

## Option A (recommended): a test Gmail account

### A1. Create the mailbox
1. Create a new Google account, e.g. `rks.apptest@gmail.com` (any name).
2. Turn on **2-Step Verification**: <https://myaccount.google.com/security> → *2-Step Verification*.
   App passwords only exist after this is on.
3. Create an **App Password**: <https://myaccount.google.com/apppasswords> → name it `RKS backend test` → **Create**.
   Google shows a 16-character password once. Copy it **without the spaces**.

> Why an App Password: Gmail refuses your normal password from apps. The App Password works only for SMTP and can be revoked any time from the same page.

### A2. Create the extra settings file (outside the repo)
Create `full rks/rks-test.env` (next to the `rks_backend` folder, **not inside it**):

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=rks.apptest@gmail.com
SMTP_PASS=your16charapppassword
SENDER_EMAIL=rks.apptest@gmail.com
# Optional, to also test the "verify your email first" login path:
# REQUIRE_EMAIL_VERIFICATION=true
```

Make sure `SKIP_OTP` is **not** set to `true` anywhere, or sign-up skips the code screen.

### A3. Use one inbox for many test accounts
Gmail delivers `rks.apptest+anything@gmail.com` to the same inbox. Each `+word` is a different account for the backend:

| Test | Email to sign up with |
|---|---|
| New account + code | `rks.apptest+u1@gmail.com` |
| Account to delete/restore | `rks.apptest+del@gmail.com` |
| Forgot password | `rks.apptest+u1@gmail.com` |

Codes arrive in the main inbox (check *Spam* the first time; mark it "Not spam").

Then continue at **§1. Start the backend**.

### Alternative to Gmail: a Hostinger test mailbox
If you prefer the company domain: hPanel → **Emails** → your domain → **Email Accounts** → **Create email account**
(e.g. `apptest@rajeshkumarsodhani.com`, if your plan has a free slot). Then in `rks-test.env`:
`SMTP_HOST=smtp.hostinger.com`, `SMTP_PORT=465`, `SMTP_USER` and `SENDER_EMAIL` = that address, `SMTP_PASS` = its password.
Hostinger has no `+alias` trick, so sign up with addresses you can read (e.g. your personal emails).

---

## Option B: Ethereal (fake inbox, nothing is delivered)

Use this if you want emails to go nowhere real. Every email, to any address (even `x@example.com`), lands in a private web inbox.

### B1. One-line backend change (local only, do not commit)
In `rks_backend/src/config/mailer.config.js`, change

```js
  secure: true,
```
to
```js
  secure: Number(process.env.SMTP_PORT) === 465,
```

Production is unaffected (Hostinger uses 465 → still `true`). Log it in `docs/backend-changes.md` if you keep it.

### B2. Get Ethereal credentials
Open <https://ethereal.email> → **Create Ethereal Account**. It shows Host, Port, Username and Password at once. No form, no verification.
Keep that page open, or note the username and password. You log in with them later to read the emails.

### B3. Settings file
`full rks/rks-test.env`:

```env
SMTP_HOST=smtp.ethereal.email
SMTP_PORT=587
SMTP_USER=<ethereal username>
SMTP_PASS=<ethereal password>
SENDER_EMAIL=<ethereal username>
```

### B4. Read the emails
<https://ethereal.email/login> → log in with the same username/password → **Messages**. Each code email appears there.

---

## 1. Start the backend

```bash
cd "/Users/safe/Desktop/Projects/full rks/rks_backend"
```

```bash
node -r dotenv/config index.js dotenv_config_path=../rks-test.env
```

In the first lines of output, check:
- `SMTP_HOST: smtp.gmail.com` (or `smtp.ethereal.email`), **not** `smtp.hostinger.com`. If it shows Hostinger, stop (Ctrl+C) and check the file path.
- `✅ [Mailer] SMTP Server is connected and ready to send messages`
- `Server listening with Socket.io on port 5000`

Leave this terminal open. You can watch requests and email sends here.

## 2. Point the app at it

`rks_react_native_project/.env.development.local` already has:

```env
EXPO_PUBLIC_BACKEND_ORIGIN=http://192.168.1.12:5000
```

- This is your Mac's Wi-Fi address today (check with `ipconfig getifaddr en0`). If it changed, update it.
- On the **Android emulator**, `http://10.0.2.2:5000` also works and never changes.
- On a **physical phone**, the phone must be on the same Wi-Fi as the Mac.

After changing that file, restart Metro with a clean cache (the value is baked into the bundle):

```bash
cd "/Users/safe/Desktop/Projects/full rks/rks_react_native_project"
```

```bash
npx expo start --dev-client --clear
```

Open the RKS dev build on the emulator or phone and pick this server.

## 3. Test checklist

Open sign-in from the drawer (**Sign In**). Tick each line.

**Create account + email code (T3.1.3)**
- [ ] Create Account with a new address → the code screen shows your email and "Code valid for 9:59" counting down
- [ ] Email arrives with a 6-digit code
- [ ] Type a wrong code → "That code doesn't match. Try again."
- [ ] "Resend Code" is disabled for 30 s, then works → "A new code has been sent." and a new email arrives
- [ ] The **old** code no longer works; the new one signs you in → toast "Your email is verified. Welcome to RKS." → Home
- [ ] Create Account again with the **same, now verified** address → "An account already uses this email." + **Sign In Instead**

**Sign in (T3.1.1)**
- [ ] Unknown email → "We could not find an account with this email." + "Create an account" link
- [ ] Wrong password → "That password is not correct."
- [ ] Correct details → Home, the drawer shows your name and email
- [ ] (Optional, with `REQUIRE_EMAIL_VERIFICATION=true`) sign up but don't verify, then sign in → the code screen opens

**Sign out (T3.1.7)**
- [ ] Drawer → **Sign Out** → confirm → back on Home as a guest, the drawer shows **Sign In**
- [ ] Also from Profile → **Sign Out**
- [ ] Close and reopen the app → you are still a guest

**Forgot password (T3.1.4)**
- [ ] Sign in → **Forgot password?** → email prefilled → **Send Code** → the screen changes to "Choose a new password"
- [ ] Email arrives; a wrong code → "That code doesn't match. Try again."
- [ ] Passwords that don't match → "The passwords do not match."
- [ ] Correct code + new password → toast "Password updated…" → sign-in with the email filled in → sign in with the **new** password works and the old one fails

**Restore an account scheduled for deletion (T3.1.2)**
The Delete Account screen comes later (T3.8.4), so schedule the deletion directly against your **local** backend:
1. Sign in with `+del` in the app once (so you know the password works), then sign out.
2. In a new terminal, get a token and request deletion (replace the email and password):
   ```bash
   TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"rks.apptest+del@gmail.com","password":"YOURPASSWORD"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
   ```
   ```bash
   curl -s -X POST http://localhost:5000/api/auth/delete-account -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"password":"YOURPASSWORD"}'
   ```
   The reply says `pending_deletion` and gives a date.
- [ ] In the app, sign in with that account → the **Restore Account** screen shows the deletion date (IST)
- [ ] **Not Now** → back to sign-in, still not signed in
- [ ] Sign in again → **Restore Account** → signed in, toast "Your account has been restored."
- [ ] Create Account with that address while it's pending deletion → it also opens Restore Account

**Resume after sign-in (flows §3)**
Nothing uses this yet (calls and plans arrive in T3.3/T3.4). Skip it for now.

## 4. When you are done

- Stop the backend with Ctrl+C. Next time, `npm start` uses the normal `.env` again.
- Test accounts stay in the **test** database. That is fine.
- Option A: keep the App Password for the final check. Revoke it at <https://myaccount.google.com/apppasswords> when testing is over.
- Option B: undo the one-line mailer change unless you decide to keep and commit it.
- Tell Claude the results. Failing lines with a screenshot and the backend terminal output are ideal. The T3.1 tasks are then ticked `[x]` in the build guide.
