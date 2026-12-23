# OTA updates (EAS Update)

Sends JavaScript, text, style and image changes to installed apps without a store release. Set up 2026-12-23 and tested the same day: update "OTA test 1" arrived on iOS 1.22 (28) from TestFlight and Android 1.22 (25) from Play internal testing.

**Builds that can receive updates:** iOS 1.22 (28) and Android 1.22 (25) onwards. Android 1.22 (24) and iOS builds up to 27 never can.

## What can go by OTA

- **Yes:** bug fixes, text, colours, layout, images used inside screens, backend calls.
- **No (needs a store build):** new or upgraded native packages, Expo upgrades, anything native in `app.config.ts` (permissions, plugins, icon, app name, splash).
- **Never by OTA:** the iOS payment flow, or new features that change what Apple or Google reviewed.

## How it is set up

- An update reaches only apps with the same `version` (runtime version policy `appVersion`). **If a store release changes anything native, raise `version`.** Otherwise an update could crash the older build.
- Channel `production` = builds made with the `production` profile (Play Store, App Store **and TestFlight**).
- Channel `preview` exists, but EAS has no `preview` variables yet, so it is not usable until those are added.
- Updates read **only** the variables stored in EAS (`eas env:list --environment production`), not `eas.json` or `.env` files. `EXPO_PUBLIC_APP_ENV` is stored there for this reason. A new `EXPO_PUBLIC_*` variable must be added there too.
- The app downloads an update when it opens and uses it the next time it is opened: close and reopen it, sometimes twice.
- Profile shows `Version 1.22 (28) · update xxxxxxxx` when an update is running.

## Send an update

1. Commit the change. Run `npm run check`. Check that nothing native changed since the store build.
2. Send it to 10% of users first (both platforms; add `-- --platform ios` or `android` for one):
   `npm run update:production -- --message "Fix: what changed" --rollout-percentage=10`
3. If all is well, raise it to 100: `npx eas-cli@latest update:edit`

Without `--rollout-percentage` the update goes to everyone at once.

## Undo an update

- During a rollout: `npx eas-cli@latest update:revert-update-rollout`
- After it went to everyone: `npx eas-cli@latest update:rollback`

Phones get the undo the same way: on the next open, then a restart.
