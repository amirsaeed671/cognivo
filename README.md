# Cognivo

A daily aptitude-quiz app positioned as an antidote to brain rot — see
[aptitude-quiz-app-PRD.md](aptitude-quiz-app-PRD.md) for the product plan.

**MVP features (PRD Phase 1):** daily challenge (same set for everyone, UTC
reset, no replays, server-side scoring, percentile + rank), free play in
numerical / logical / verbal (+ supporter-only quantitative), streaks with
evening reminders, a shareable 9:16 result card, today's top-100
leaderboard, and a one-time Supporter unlock via RevenueCat.

## Stack

Expo SDK 57 · Expo Router · NativeWind · Supabase (anonymous auth, Postgres
RPCs, Edge Functions) · React Query · RevenueCat · expo-notifications ·
react-native-view-shot.

## Setup

### 1. Supabase

1. Create a project and put its URL + anon key in `.env`:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key>
   ```
2. **Authentication → Providers → enable Anonymous sign-ins.** Every install
   gets a guest account on first launch — no sign-up wall.
3. Apply the migrations in `supabase/migrations/` (in timestamp order):
   ```bash
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
   (`database-schema.sql` is a reference copy of the init migration and is
   skipped by the CLI.)
4. Deploy the Edge Functions:
   ```bash
   npx supabase functions deploy seed-daily-challenge
   npx supabase functions deploy revenuecat-webhook --no-verify-jwt
   ```
5. Schedule the daily seed at 00:00 UTC (SQL editor, needs `pg_cron` +
   `pg_net`) — see the header of `supabase/functions/seed-daily-challenge/index.ts`.
   If the cron hasn't run, the app asks the function to seed today on demand.

### 2. Run the app

```bash
npm install
npx expo start
```

Expo Go covers everything except real purchases. For IAP, build a dev client:
`npx eas-cli@latest build --profile development`.

### 3. Supporter unlock (optional)

Create a non-consumable product, attach it to a RevenueCat entitlement named
`supporter` in the current offering, then add to `.env`:

```
EXPO_PUBLIC_REVENUECAT_IOS_KEY=appl_...
EXPO_PUBLIC_REVENUECAT_ANDROID_KEY=goog_...
```

Point a RevenueCat webhook at `.../functions/v1/revenuecat-webhook` with
`Authorization: Bearer <secret>` and `npx supabase secrets set REVENUECAT_WEBHOOK_AUTH=<secret>`.

## Scripts

```bash
npm run lint
npm run typecheck
npm run seed:daily -- --date=2026-10-22 --dry-run   # preview a day's generated questions
npm run seed:daily -- --date=2026-10-22 [--force]   # seed via the Edge Function (needs .env.server)
```

## Layout

```
src/app/            routes — (tabs)/ home, play, leaderboard, profile; quiz/daily, quiz/[category]
src/components/     QuizRunner, ShareCard/ShareSheet, ui/ primitives
src/generators/     seeded question generators (shared with the Edge Function)
src/lib/            supabase, auth, React Query hooks, purchases, notifications
supabase/           migrations (schema, RPCs, verbal question bank) and Edge Functions
```
