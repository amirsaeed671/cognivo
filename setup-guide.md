# Project Setup Guide: Aptitude Quiz App
**Expo SDK 57 · TypeScript · Expo Router · NativeWind (Tailwind) · Supabase · React Query**

Verified against current Expo/NativeWind docs as of Sep 2026. Commands assume npm — swap for yarn/pnpm/bun if you prefer.

---

## 0. Prerequisites

- Node.js LTS installed
- Xcode (Mac, for iOS simulator) and/or Android Studio (for Android emulator)
- A physical device with **Expo Go** installed is fine for early development, but note: once you add `expo-iap` (Section 6) or any other native module not in Expo Go, you'll need a **custom dev client** (Section 7) instead.
- An [Expo account](https://expo.dev) (free) for EAS Build later
- A [Supabase account](https://supabase.com) (free tier is enough to start)

---

## 1. Initialize the project

```bash
npx create-expo-app@latest --template default@sdk-57
```

This prompts for your app name and scaffolds a TypeScript project with **Expo Router** already wired up (file-based navigation — you won't need to hand-install React Navigation separately).

```bash
cd your-app-name
npx expo start
```

Confirm it runs in Expo Go or a simulator before moving on.

---

## 2. Set up NativeWind (Tailwind-style styling / design system foundation)

NativeWind v4 is the current stable, production-ready path (targets Tailwind CSS v3). A v5 preview exists for Tailwind v4 but isn't the default yet — stick with v4.

```bash
npm install nativewind@4.2.7 react-native-reanimated react-native-safe-area-context
npm install --save-dev tailwindcss@^3.4.17 babel-preset-expo prettier-plugin-tailwindcss
npx tailwindcss init
```

**`tailwind.config.js`** — includes the app's brand color palette (see Section 3a for rationale)
```js
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#6C5CE7", // primary — buttons, nav, progress rings
          light: "#EDE9FE",
          dark: "#4A3AA8",
        },
        reward: {
          DEFAULT: "#FFB100", // streaks, XP, badges — keep scarce, not everywhere
          light: "#FFF3D6",
          dark: "#8A5A00",
        },
        correct: {
          DEFAULT: "#2ECC71",
          dark: "#229954",
        },
        incorrect: {
          DEFAULT: "#FF5C5C",
          dark: "#C0392B",
        },
        surface: {
          DEFAULT: "#FFFBF3", // warm off-white background, not stark white
          card: "#FFFFFF",
          border: "#E4E1F5",
        },
        ink: {
          DEFAULT: "#1A1B25", // primary text — soft navy-charcoal, not pure black
        },
      },
    },
  },
  plugins: [],
};
```

For dark mode, extend this later with a `dark:` variant set — background flips to a deep navy (`#14151F`, not pure black), brand color stays roughly the same, and `surface.card` becomes a dark elevated tone. Not needed for the MVP build; revisit once light mode is working end to end.

**`babel.config.js`**
```js
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
      "nativewind/babel",
    ],
  };
};
```

**`metro.config.js`**
```js
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

module.exports = withNativeWind(config, { input: "./global.css" });
```

**`global.css`** (project root)
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

Import it once in your root layout — **`app/_layout.tsx`**:
```tsx
import "../global.css";
import { Stack } from "expo-router";

export default function RootLayout() {
  return <Stack />;
}
```

If using TypeScript, add **`nativewind-env.d.ts`** at the project root:
```ts
/// <reference types="nativewind/types" />
```

Restart Metro after this setup (`npx expo start -c` to clear cache).

---

## 3. Add a component library on top (your actual "design system")

NativeWind gives you Tailwind classes, but you still want a base component set (buttons, cards, inputs, modals) rather than styling everything from scratch. The current best option for a clean, consistent look with minimal bloat:

**React Native Reusables** — a shadcn/ui-style port for React Native, built on NativeWind v4. It's copy-paste based (like shadcn): you pull in only the components you need as source files into your project, not as an opaque npm dependency — good for full control and easy customization.

- Docs/showcase: check the current setup guide at the project's docs site before pulling components in, since it's a copy-paste model and exact steps can shift.
- Practically: start with `Button`, `Card`, `Badge`, `Progress` (for quiz timers/streaks), and `Sheet`/`Dialog` (for result cards, settings).

**Alternative** if you'd rather not manage copy-pasted component source: **Tamagui** (performance-focused, universal web+native) or **gluestack-ui** (also universal). Either is a reasonable substitute — pick React Native Reusables if you want shadcn-familiar patterns and full styling control; pick Tamagui/gluestack if you'd rather have a maintained package you update via npm.

---

## 3a. Animation stack (for the Duolingo-style "juicy" feel)

Static NativeWind styling alone won't get you the bouncy, game-like motion this app needs. Add these on top:

```bash
npm install moti
npx expo install lottie-react-native expo-haptics
npm install react-native-confetti-cannon
```

- **`moti`** — declarative wrapper over Reanimated (already installed in Section 2). Use for the bulk of micro-interactions: buttons popping on press, cards sliding in, streak counters bouncing. Example: `<MotiView from={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring' }}>`.
- **`lottie-react-native`** — for bigger celebratory moments: correct-answer confetti, streak-milestone animations, a mascot character. Source free `.json` animation files from LottieFiles to start.
- **`expo-haptics`** — pair every correct/incorrect answer with a haptic tap (`Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)`), not just a color change. Cheap to add, disproportionately improves how "alive" the app feels.
- **`react-native-confetti-cannon`** — lightweight one-off burst for streak/level-up celebrations; simpler than building the same effect in Lottie.

**Design principle to carry through every screen:** chunky over subtle. Big rounded buttons (16–20px radius via `rounded-2xl`), bold 2–3px borders, and a slightly darker "bottom edge" on buttons to fake a pressed/3D look — this is a solid-color offset border (`border-b-4 border-correct-dark` for a correct-answer button, for example), not a shadow, so it stays crisp and cheap to render. Motion should use spring physics with a slight overshoot, not linear easing — that's what makes it feel alive rather than corporate.

---

## 4. Backend: Supabase

```bash
npm install @supabase/supabase-js
npm install react-native-url-polyfill
```

**`lib/supabase.ts`**
```ts
import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
```

```bash
npx expo install @react-native-async-storage/async-storage
```

Create a `.env` at the project root (and add it to `.gitignore`):
```
EXPO_PUBLIC_SUPABASE_URL=your-project-url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```
Expo automatically exposes `EXPO_PUBLIC_*` env vars to client code — no extra config needed.

Then in the Supabase dashboard: create your `questions`, `daily_challenges`, `user_progress`, `profiles` tables (happy to draft this schema next, as mentioned in the PRD's out-of-scope section).

---

## 5. Data fetching: React Query

```bash
npm install @tanstack/react-query
```

Wrap your root layout:
```tsx
// app/_layout.tsx
import "../global.css";
import { Stack } from "expo-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const queryClient = new QueryClient();

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <Stack />
    </QueryClientProvider>
  );
}
```

---

## 6. Share cards, notifications, and other Expo SDK pieces

```bash
npx expo install expo-notifications react-native-view-shot expo-sharing
```

- `expo-notifications` → streak-at-risk reminders
- `react-native-view-shot` → snapshot the result screen as an image
- `expo-sharing` → trigger the native share sheet with that image

These all work in standard Expo Go during development — no dev client needed yet.

---

## 7. In-app purchases (Supporter Unlock) — requires a dev client

**Important update since the PRD was written:** `react-native-iap` is now deprecated by its own maintainers. The two current Expo-recommended options are:

- **`expo-iap`** — the direct successor to react-native-iap, modern architecture, works with dev builds. Good default choice.
- **`react-native-purchases`** (RevenueCat) — adds a hosted backend for entitlement management, analytics, and cross-platform receipt validation. Worth it if you don't want to build purchase-verification logic yourself; free tier covers early-stage apps.

**Recommendation for a solo dev:** start with RevenueCat (`react-native-purchases`) — it removes a whole category of backend work (receipt validation, restoring purchases, entitlement checks) that's easy to get subtly wrong when self-managed, and their free tier is generous enough for pre-revenue apps.

Either option requires a **custom dev client** since Expo Go can't load native IAP modules:

```bash
npx expo install expo-dev-client
npm install react-native-purchases
npx eas login
npx eas build:configure
npx eas build --profile development --platform ios
# or --platform android
```

Install the resulting dev build on your simulator/device, then run:
```bash
npx expo start --dev-client
```
from here on instead of plain `expo start`.

---

## 8. EAS setup (build + submit pipeline)

```bash
npm install -g eas-cli
eas login
eas build:configure
```

This generates `eas.json` with `development`, `preview`, and `production` build profiles. You'll use:
- `development` builds → your dev client (Section 7)
- `preview` builds → internal testing (TestFlight/internal Android track) before store submission
- `production` builds → actual store submission

---

## 9. Suggested folder structure

```
app/                    # Expo Router screens (file-based routing)
  (tabs)/
    index.tsx           # daily challenge / home
    play.tsx            # free play category picker
    leaderboard.tsx
    profile.tsx
  quiz/[category].tsx    # dynamic quiz screen
  _layout.tsx
components/
  ui/                    # React Native Reusables components live here
  QuizCard.tsx
  ResultShareCard.tsx
  StreakBadge.tsx
lib/
  supabase.ts
  queries.ts             # React Query hooks
generators/               # question-generator functions (Section 7 of PRD)
  numericalSeries.ts
  logicalPatterns.ts
constants/
  theme.ts                # exports brand color hex values for use outside className (e.g. Lottie tinting, chart colors)
types/
global.css
tailwind.config.js
```

---

## 10. Order of operations (don't do all of this at once)

1. Sections 1–3 (Expo init + NativeWind + component library + brand colors) → get a styled "hello world" screen running.
2. Section 4–5 (Supabase + React Query) → wire up one real query (e.g., fetch a hardcoded question).
3. Build the quiz screen + first question generator — validate the core loop feels fun before animating anything.
4. Section 3a (Moti + haptics + confetti) → layer in the bounce/pop/haptic feedback once the static version works. Don't animate before the loop is proven fun — motion polish on a boring loop won't save it.
5. Section 6 (share card + notifications) once the loop works.
6. Section 7–8 (IAP + EAS) last — this is infrastructure for monetization, not needed until you're close to a testable build.

---

*Next logical step: the database schema (tables for `questions`, `daily_challenges`, `user_progress`, `profiles`) and a first working question-generator function — say the word and I'll draft both.*