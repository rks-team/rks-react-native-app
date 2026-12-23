# App Store listing and App Privacy answers (iOS 1.22)

Drafted 2026-12-23 from the app and backend code. Everything here is for App Store Connect. The business owner should confirm the text before it is submitted.

## 1. Listing text

**Subtitle** (30 characters max)

```text
SEBI registered stock research
```

**Promotional text** (170 max)

```text
Research calls, membership plans and market quizzes from Rajesh Kumar Sodhani, a SEBI Registered Research Analyst.
```

**Keywords** (100 bytes max)

```text
stocks,equity,nifty,banknifty,options,research,analyst,market,investing,nse,bse,quiz
```

**Description** (4,000 max)

```text
RKS brings you stock market research from Rajesh Kumar Sodhani, a SEBI Registered Research Analyst (INH000011936) with more than 35 years in the Indian capital markets.

RESEARCH CALLS
See new calls as they are published. Unlock a single call, or follow updates on calls you already have.

MEMBERSHIP PLANS
Choose a plan for cash equity, positional, options, or Nifty and Bank Nifty research. Members get the plan's research in its own message feed.

MARKET QUIZZES
Test what you know in live quizzes and the weekly video quiz.

NOTIFICATIONS
Get an alert when a new call or quiz is published.

YOUR ACCOUNT
Sign in with email, Google or Apple. Manage your memberships and unlocked calls, choose light or dark mode, and delete your account in the app at any time.

BEFORE YOU BUY
Calls and memberships are bought on our website. Before a first purchase, SEBI rules require a one-time verification with your PAN, date of birth and a signed agreement.

IMPORTANT
Investment in securities market are subject to market risks. Read all the related documents carefully before investing. Registration granted by SEBI and certification from NISM in no way guarantee performance of the intermediary or provide any assurance of returns to investors. The app does not place trades or hold your money.

SEBI Registered Research Analyst: INH000011936
```

**What's New** (4,000 max)

```text
A completely new RKS app: faster, with light and dark mode, Sign in with Apple, live and weekly quizzes, and account deletion in the app.
```

| Field | Value |
|---|---|
| Category | Finance |
| Privacy Policy URL | https://rajeshkumarsodhani.com/privacy-policy |
| Support URL | https://rajeshkumarsodhani.com/contact |
| Version | Change `1.0` to `1.22`, then choose the build |

## 2. App Privacy answers

**Do you or your third-party partners collect data from this app?** Yes.
**Is any data used for tracking?** No, for every type. The app has no ads and no advertising or analytics SDK.

For every type below: **Linked to the user: Yes. Purpose: App Functionality only.**

| Apple category | Tick | Why |
|---|---|---|
| Contact Info | Name | Sign-up, Google or Apple sign-in, e-sign |
| Contact Info | Email Address | Sign-up, sign-in, codes, invoices |
| Contact Info | Phone Number | Sign-up, e-sign |
| Contact Info | Physical Address | Asked for on the website's membership form, which the app opens |
| Purchases | Purchase History | Memberships and unlocked calls |
| Identifiers | User ID | Account ID, Google and Apple IDs |
| Identifiers | Device ID | Push notification token |
| User Content | Gameplay Content | Quiz answers and scores |
| Other Data | Other Data Types | PAN, date of birth, e-sign status and document ID |

**Do not tick**
- **Location, Photos, Contacts, Browsing History:** the app doesn't collect them. The photo and location texts in the app exist only because libraries reference those APIs.
- **Payment Info:** card and bank details are entered on Razorpay's page, reached from our website in Safari. They never pass through the app or our server.

**Confirm with the business before publishing**
- **Diagnostics:** Razorpay's library declares crash and usage data for its own checkout. The iOS app never opens that checkout, so these are left out.

## 3. Screenshots

At least one, and up to ten, for each required size (portrait, PNG or JPG, no transparency):
- 1206 × 2622 or 1179 × 2556
- 1284 × 2778 or 1242 × 2688, unless screenshots for the larger Dynamic Island size are supplied

Suggested screens: Home, Calls, Plans, a membership feed, Weekly Quiz, Profile. Use the demo account, so no real customer's details show, and use calls that are already public.

## 4. Privacy policy (website `rks-website`)

Updated 2026-12-23: contact email corrected to `info@rajeshkumarsodhani.com`; Sign in with Apple, PAN, date of birth, billing address and quiz data added. Keep it in step with section 2.
