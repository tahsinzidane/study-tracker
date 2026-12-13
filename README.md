# 📖 Study Tracker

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

Configured in `app.json` (`updates.url`, `runtimeVersion: appVersion` policy, `checkAutomatically: ON_LOAD`) and `eas.json`:

| Profile      | Channel      | Use                                   |
| ------------ | ------------ | ------------------------------------- |
| development  | development  | Dev client builds                     |
| preview      | preview      | Internal/QA distribution + OTA tests  |
| production   | production   | Store releases                        |

First-time setup:

```bash
eas login
eas init                          # links an EAS project and fills in project ID
#    → also replace REPLACE_WITH_EAS_PROJECT_ID in app.json (eas init usually does this)
```

Build and ship an update:

```bash
# Build a preview binary (required once — OTA does not run inside Expo Go)
eas build --profile preview --platform android

# Publish a JS/assets update to a channel
eas update --channel preview --message "Block 1 polish"
```

App version bumps: bump `version` in `app.json` (and `buildNumber`/`versionCode` are managed remotely via `autoIncrement`) before each store release — the `appVersion` runtime-version policy means binaries only accept updates with a matching version.

## Roadmap (later blocks)

- Real study dashboard, session timer, and streak logic
- Persistent todos with Supabase tables
- Focus lobby / study rooms
- Push notifications and app icons/polish
