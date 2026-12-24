# App Review notes (iOS)

For App Store Connect → the app → version page → **App Review Information** (T8.7.7, T8.6.2).

## Fill in there, never in this file

- **Sign-in required:** on. Username `appreview@rajeshkumarsodhani.com`, password = the demo user password you chose.
- **Notes:** paste the block below and replace `[[ADMIN PASSWORD]]`, the only part to fill in.
- **Contact:** a name, phone number and email that someone answers during review.
- **Attachments:** App Store Connect takes one file here: the SEBI registration certificate (PDF, B23). Send the screen recording from a real iPhone as an attachment to a reply under **App Review**, before resubmitting (`rks-app-review-recording.mp4`, kept outside git in `full rks/app-review-recording/`). Keep the recording private: it shows paid calls.

## Notes to paste (App Store Connect allows 4,000 characters)

```text
Thank you for reviewing our app. The previous submission, 1.0 (1), was returned under 2.1 asking for more information. The answers are below.

1. PURPOSE AND AUDIENCE
The app gives adult investors in India research on Indian stock markets, published by Rajesh Kumar Sodhani, a SEBI Registered Research Analyst (INH000011936). Users read research calls and join membership plans. It solves a common problem: many investors rely on unverified tips. The app gives them research from a registered analyst in one place, with alerts when new research is published. The app does not place trades or hold customer money.
The app also contains market quizzes (a live quiz and a weekly video quiz). They are currently switched off from our server, so they do not appear in the app.

2. DEMO ACCOUNTS (live server)
User: appreview@rajeshkumarsodhani.com, password in the Sign-In Information fields.
It has an active quarterly membership and two unlocked calls, and investor verification is already done.
Admin: appreview-admin@rajeshkumarsodhani.com, password [[ADMIN PASSWORD]]
The admin account is read-only so that real customers are not affected. Its customer list shows sample customers only, and saving a change shows a message that changes are turned off.
The demo user's email, phone and password cannot be changed, so the login keeps working.

3. WHERE TO FIND THINGS
Use the menu to open each section.
- Paid content: Calls (unlocked calls open in full), and Plans for the membership.
- Admin: sign in with the admin account and open Admin.
- Privacy policy: Profile > Privacy Policy.
- Delete account: Profile > Delete Account. The account is signed out at once and can be restored by signing in within 48 hours, then it is closed.
- Sign in with Apple is offered next to Google and email sign-in.

4. PAYMENTS
The iOS app does not take payments and does not use In-App Purchase. "Unlock Call", and "Continue on Website" on a plan, open our website https://try.rajeshkumarsodhani.com in Safari. The user is signed in there with a one-time code and pays through Razorpay. The purchase is then available in the app. Prices are shown in the app in Indian rupees.
The website takes real payments, so please do not complete one. The demo user already has paid content.

5. INVESTOR VERIFICATION
Before a first purchase, SEBI rules require us to collect the user's PAN and date of birth and a signed agreement (Aadhaar e-sign through Digio). This is asked for only when buying, not to browse the app.

6. EXTERNAL SERVICES
Our own backend server; Razorpay (website payments); Digio (e-sign); Google Sign-In and Sign in with Apple; Apple Push Notification service.

7. REGIONS
The app works the same in every region. The research covers Indian markets, and purchases need an Indian PAN and Aadhaar.

8. REGULATION
SEBI Research Analyst registration INH000011936. The certificate is attached.

9. SCREEN RECORDING
Attached to our reply in the App Review messages for this app. Recorded on an iPhone with version 1.22 (28), in three parts joined into one video:
- New user: opening the app, sign up, email code, and account deletion.
- Demo user: sign in, paid calls opened in full, plans, membership chat, privacy policy, sign out.
- Demo admin (read-only): sign in, sample customers, reports, the form for posting a call, sign out.
No purchase was made in the recording. A few seconds showing the phone's saved passwords were removed.
```

## Check before submitting

- [ ] Rerun `seedDemoAccounts.js` on production, then sign in to both accounts on the TestFlight build.
- [ ] Both demo passwords are in App Store Connect only.
- [ ] A person who knows the business confirms sections 1, 5, 7 and 8 (audience, SEBI rules, regions, registration holder).
- [ ] The certificate's name matches, or a document links it to the App Store team, Sodhani Capital Limited.

## Known risk: guideline 3.1.1

The client accepted this on 2026-12-17 (D10). Apple may reject buttons that lead to a website payment for digital content. The notes describe the flow openly. If Apple rejects it, the fallback is to remove the buy buttons on iOS and let users read what they already bought. That fallback is **not built yet**.
