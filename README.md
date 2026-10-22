# Cognivo

A daily aptitude-quiz app positioned as an antidote to brain rot — see
[aptitude-quiz-app-PRD.md](aptitude-quiz-app-PRD.md) for the product plan.

## Features

- **Daily challenge** — same 8 questions for everyone (UTC reset), moderate → hard,
  no replays, server-side scoring and timing, percentile + rank, top-100 leaderboard.
- **Free play** — numerical, logical, verbal, visual patterns, quantitative. Difficulty
  **adapts per category** (80%+ → level up, ≤40% → level down, levels 2–5).
- **Brain games** — 60-second **Math sprint** and **Memory grid** (working memory).
- **Mistake review** — every wrong answer comes back after 1 → 3 → 7 days until it sticks.
- **Streaks + freezes** — earn a 🧊 freeze every 7-day streak (max 2); it covers a missed day.
- **Reminders** — daily local notification at a time you pick, showing your streak;
  skipped on days you've played.
- **Your brain** stats — minutes trained instead of scrolling, week-over-week recap,
  skill profile per category, personal bests, 12 badges.
- **Challenge a friend** — share a link that replays your exact round with your score to beat.
- **Share cards** — 9:16 image with a Wordle-style grid (4 themes).
- **Accounts** — instant guest play; link an email to keep progress across devices;
  self-service account deletion.
- **Quality loop** — "Report a problem" on every question → `question_reports`.
- **Production plumbing** — first-party analytics with PRD metric views, Sentry crash
  reporting, dark mode, accessibility labels, CI (typecheck · lint · tests).
- **Supporter unlock** — RevenueCat one-time purchase, currently **off**
  (`FREE_ACCESS = true` in `src/constants/theme.ts` unlocks everything).

## Stack

Expo SDK 57 · Expo Router · NativeWind (CSS-variable theming) · Supabase (anonymous auth,
Postgres RPCs, Edge Functions, pg_cron) · React Query · RevenueCat · expo-notifications ·
react-native-view-shot · Sentry.

## Setup

### 1. Supabase

1. Create a project and put its URL + publishable (or anon) key in `.env`:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=<publishable key>
   ```
2. **Authentication → Sign In / Providers → allow Anonymous sign-ins.** Every install gets
   a guest account on first launch. Also lower **Rate limits → anonymous sign-ins per IP**
   if bots become a problem.
3. Apply the migrations and deploy the functions:
   ```bash
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   npx supabase functions deploy seed-daily-challenge
   npx supabase functions deploy revenuecat-webhook --no-verify-jwt
   ```
4. **Daily seeding (pg_cron).** The `daily_seed_cron` migration schedules the seeder at
   00:01 UTC (retry 00:15). It reads two Vault secrets — create them once:
   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
   select vault.create_secret('<legacy anon JWT>', 'cron_function_key');
   ```
   If the job ever misses, the app seeds today on demand.

### 2. Accounts (email codes)

Linking an email and signing in use a **6-digit code**, not a magic link. In
**Authentication → Emails → Templates**, make sure **Change Email Address** and
**Magic Link** include `{{ .Token }}`, e.g. `Your Cognivo code: {{ .Token }}`. For
production, set up custom SMTP (the built-in sender is heavily rate limited).

### 3. Run the app

```bash
npm install
npx expo start
```

Expo Go covers most things. Reminders on **Android**, real purchases and Sentry native
crash capture need a development build: `npx eas-cli@latest build --profile development`.

### 4. Optional services

| What | How |
|---|---|
| Crash reporting | Create a Sentry React Native project and set `EXPO_PUBLIC_SENTRY_DSN` (in `.env` and EAS env). For readable stack traces, configure the `@sentry/react-native` plugin's `organization`/`project` in `app.json` and set `SENTRY_AUTH_TOKEN` in EAS. |
| Supporter unlock | Non-consumable product → RevenueCat entitlement `supporter` in the current offering; set `EXPO_PUBLIC_REVENUECAT_IOS_KEY` / `_ANDROID_KEY`; point a RevenueCat webhook at `…/functions/v1/revenuecat-webhook` with `Authorization: Bearer <secret>` and `npx supabase secrets set REVENUECAT_WEBHOOK_AUTH=<secret>`; set `FREE_ACCESS = false`. |
| Privacy policy URL | Stores need a public URL — host the text from `src/app/privacy.tsx` (e.g. GitHub Pages) and keep them in sync. |

## Metrics

PRD success metrics live in the private `analytics` schema (SQL editor):

```sql
select * from analytics.retention;     -- D1 / D7 by signup cohort
select * from analytics.daily_funnel;  -- DAU, daily completion rate, share rate
select * from question_reports where status = 'open' order by created_at desc;
```

## Scripts

```bash
npm run lint
npm run typecheck      # app + tests
npm test               # generator property tests + every migration/RPC on PGlite
npm run seed:daily -- --date=2026-10-24 --dry-run   # preview a day's generated questions
npm run seed:daily -- --date=2026-10-24 [--force]   # seed via the Edge Function (needs .env.server)
```

## Layout

```
src/app/            routes — (tabs)/ home, play, leaderboard, profile; quiz/daily, quiz/[category],
                    games/sprint, games/memory, challenge/[category]/[seed], stats, account, privacy
src/components/     QuizRunner, ShareCard/ShareSheet, VisualCellView, ThemeRoot, ui/ primitives
src/generators/     seeded generators (numerical, logical, quantitative, visual, mental math) —
                    shared with the Edge Function
src/lib/            supabase, auth, queries, free play + adaptive levels, mistakes, challenge links,
                    badges, analytics, notifications, purchases
supabase/           migrations (schema, RPCs, question bank, analytics, cron) and Edge Functions
tests/              node:test suites (generators, database on PGlite)
```
