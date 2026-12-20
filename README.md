# 📖 nerd

A manga-styled study companion built with **Expo (SDK 58)**, **Expo Router**, **TypeScript**, and **Supabase**.

> **Block 1 — Foundation.** This milestone contains the app shell: project setup, OTA update configuration, Supabase email/password auth with persisted sessions, bottom-tab navigation with an overflow menu, and the black-and-white manga design system. Dashboard/Todos/Lobby screens are intentional placeholders for later blocks.

## Stack

| Concern        | Choice                                              |
| -------------- | --------------------------------------------------- |
| Framework      | Expo SDK 58 + React Native 0.88                     |
| Routing        | Expo Router (file-based, typed routes)              |
| Language       | TypeScript (strict)                                 |
| Package manager| Yarn 1                                              |
| Auth           | Supabase (`@supabase/supabase-js` + AsyncStorage)   |
| OTA updates    | `expo-updates` + EAS Update channels                |
| Icons          | Remix Icon (`remixicon` TTF via `expo-font`)        |
| Typography     | Space Mono (`@expo-google-fonts/space-mono`)        |

## Getting started

```bash
# 1. Install dependencies
yarn install

# 2. Configure environment variables
cp .env.example .env
#    → fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY

# 3. Start the dev server (Expo Go works for Block 1)
yarn start          # then press a / i / w, or scan the QR code
```

Other scripts: `yarn android`, `yarn ios`, `yarn web`, `yarn lint`, `yarn typecheck`.

### Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. **Project Settings → API** → copy the *Project URL* and *anon public key* into `.env`.
3. **Authentication → Providers → Email** → enabled by default. For a smoother dev experience you can disable *Confirm email* under **Authentication → Sign In / Up → Email**, otherwise new users must click the confirmation link before logging in.
4. Restart the dev server after changing `.env` (it is read at bundle time).

Sessions persist on-device in `AsyncStorage`, so users stay logged in across app restarts. The auth state listener in `src/auth/AuthProvider.tsx` redirects automatically: signed out → `/(auth)/login`, signed in → `/(tabs)`.

## Project structure

```
src/
├── app/                      # Expo Router routes
│   ├── _layout.tsx           # Root stack: fonts + AuthProvider + session gate
│   ├── (auth)/
│   │   ├── login.tsx         # Email/password login
│   │   └── signup.tsx        # Email/password sign up
│   ├── (tabs)/
│   │   ├── _layout.tsx       # Bottom tabs (Home / Todos / Lobby)
│   │   ├── index.tsx         # Home — study dashboard placeholder
│   │   ├── todos.tsx         # Task manager placeholder
│   │   └── lobby.tsx         # Focus lobby placeholder
│   ├── profile.tsx           # Overflow-menu → Profile
│   └── settings.tsx          # Overflow-menu → Settings
├── auth/AuthProvider.tsx     # useAuth(): session, signIn, signUp, signOut
├── lib/supabase.ts           # Supabase client + AsyncStorage persistence
├── components/               # Button, Card, Input, ScreenHeader, OverflowMenu, HalftoneView
├── icons/                    # Remix Icon glyph map + <Icon> renderer
└── theme/                    # colors, typography, hard-shadow styles
```

## Design system (manga aesthetic)

- **Palette** — paper `#F8F6F1`, panel `#FFFFFF`, ink `#0D0D0D`. Strictly black & white; no gradients, no color accents.
- **Panels** — every card/button/input/menu uses `2px solid #0D0D0D` borders with a hard, zero-blur offset shadow (`shadowOffset: { width: 3, height: 3 }`, `shadowOpacity: 1`, `shadowRadius: 0`). Buttons sink into their shadow when pressed. (Android approximates the offset shadow with `elevation`, its only native shadow primitive.)
- **Type** — Space Mono: bold uppercase titles/labels, regular body copy.
- **Texture** — `HalftoneView` renders dot-grid accents out of plain views (no images, no gradients).
- **Icons** — a single `<Icon name="..." />` component renders Remix Icon glyphs; the TTF is loaded once in the root layout.

## OTA updates (EAS Update)

The EAS project is linked (`extra.eas.projectId` + `owner` in `app.json`, `updates.url` derived from it — this also powers Block 3 push-token registration). Configured in `app.json` (`updates.enabled`, `runtimeVersion: appVersion` policy, `checkAutomatically: NEVER`, `fallbackToCacheTimeout: 0`) and `eas.json`:

| Profile      | Channel      | Environment  | Use                                   |
| ------------ | ------------ | ------------ | ------------------------------------- |
| development  | development  | development  | Dev client builds                     |
| preview      | preview      | preview      | Internal/QA distribution + OTA tests  |
| production   | production   | production   | Store releases                        |

> **One-time native rebuild is required.** OTA only works in a binary built
> with `expo-updates` and this project's `extra.eas.projectId`. Any APK/AAB
> installed before that setup (or built without `expo-updates`) can never
> receive an update — uninstall it and install a fresh `preview` (APK) or
> `production` (AAB) build once. Every later JS/TS, UI, or logic change ships
> via `eas update` with no reinstall.

**Runtime behavior — manual checks, prompt to restart.** With `checkAutomatically: "NEVER"`, the root layout calls `checkForOtaUpdate()` ~1500ms after the app is ready (at most once per launch) and `checkForUpdateInBackground()` on every foreground return (15s/45s timeouts, de-duped + 60s cooldown, never throws, no-ops in dev/on web/when disabled). Updates download silently, and the root layout shows a manga "UPDATE READY!" modal once one is pending. Restarting is the user's choice; dismissing applies the update on the next cold start. Nothing ever force-reloads mid-session, and offline launches are unaffected — the embedded bundle always runs.

Setup (already done for the project link; env vars may still be needed):

```bash
eas login
eas init                          # links an EAS project and fills in project ID
eas update:configure             # writes updates.url + extra.eas.projectId
eas env:create preview           # then set EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY
eas env:create production        # (.env is gitignored — cloud builds need these in EAS envs)
```

Build and ship an update:

```bash
# Build a preview binary (required once — OTA does not run inside Expo Go,
# and binaries built before the projectId link can never receive updates)
eas build --profile preview --platform android

# Publish a JS/assets update to a channel (--environment is required on SDK 55+)
eas update --channel preview --environment preview --message "Block 1 polish"
```

App version bumps: bump `version` in `app.json` (and `buildNumber`/`versionCode` are managed remotely via `autoIncrement`) before each store release — the `appVersion` runtime-version policy means binaries only accept updates with a matching version.

### Ongoing OTA workflow (Android preview build)

The preview binary (profile `preview`, channel `preview`, environment `preview`, runtime `1.0.0`) is the OTA target — install it from the EAS build page, then ship JS/TS-only changes with:

```bash
# Publish a JS/TS, UI, or logic update to devices running the preview binary
npx eas-cli@latest update --channel preview --environment preview --message "Describe the change"

# Production channel (after a production build is installed on devices)
npx eas-cli@latest update --channel production --environment production --message "Describe the change"
```

The app checks for updates in the background on launch and on every foreground return (`checkAutomatically: NEVER` in `app.json`, `src/lib/updates.ts`), then shows the “UPDATE READY!” modal — the user chooses when to restart, and offline launches are unaffected.

### OTA vs. native rebuild

| Change | Ship via OTA (`eas update`) | New native build required |
| ------ | --------------------------- | ------------------------- |
| JS/TS logic, bugfixes, screens, text | ✅ | |
| Theme, colors, styles, manga UI | ✅ | |
| Images/assets referenced from JS | ✅ | |
| New/upgraded native module or Expo SDK | | ✅ |
| Permissions, plugins, `scheme` | | ✅ |
| Launcher/adaptive/splash icons, app name | | ✅ |
| `android.package` / `ios.bundleIdentifier` | | ✅ |
| `version` bump (new `runtimeVersion`) | | ✅ |

The update must match the installed binary's `runtimeVersion` (`appVersion` policy → `version: "1.0.0"` in `app.json`). `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` live in the EAS `preview`/`production` environments (set there, not just in local `.env`, which cloud builds don't upload) — after changing them, re-publish an OTA for JS bundles and rebuild for fresh installs.

> **Android signing-key warning.** Keep the same EAS-managed keystore for every
> build of an app ID. Installing a build signed with a different key fails
> in place; the only recovery is uninstalling, which **wipes AsyncStorage** —
> subjects, study sessions, tasks, routines, the sync outbox, and local
> notification schedules. Finish/allow a sync first if the data matters.

The `production` channel/branch is created on the first `production` build (or explicitly with `npx eas-cli@latest channel:create production`); the `preview` channel already exists. `eas update` on SDK 58 requires `--environment` in addition to `--channel`.

## Block 3 — Todos, daily routines & reminders

The Todos tab has two top tabs: **Tasks** (persist until done/deleted, tap to toggle, long-press to delete) and **Routine** (recurring daily times like `09:00 AM` Class / `03:00 PM` Private, long-press to delete). The Add button is a pinned FAB, the next upcoming routine is highlighted in highlighter yellow (`#FEF08A`), and routine reminders are hybrid: an exact local DAILY notification per routine on-device (cancellable on delete) plus Supabase sync of `todos` / `daily_routines` / `push_tokens` with an every-minute pg_cron → Edge Function → Expo Push sender as the cross-device backup. Everything is local-first with an AsyncStorage outbox, so the screen works fully offline.

One-time server setup:

```bash
# 1. Replace <PROJECT_REF> in supabase/migrations/*_block3_*.sql, then apply it
#    (supabase CLI `supabase db push`, or paste into Dashboard → SQL Editor).
# 2. Store the cron secret in Dashboard → Vault as `cron_secret`, then deploy:
supabase secrets set CRON_SECRET=<same-secret>
supabase functions deploy daily-routine-notifications --no-verify-jwt
# 3. Push credentials + a development build (remote push does not run in Expo Go):
eas credentials   # FCM V1 for Android, APNs for iOS
eas build --profile development
```

Client push-token registration also needs a linked EAS project (`eas init`, which sets `extra.eas.projectId`); without it, registration no-ops and local reminders still work.

## Roadmap (later blocks)

- Focus lobby / study rooms
- App icons/polish
