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
- **Your brain** stats — minutes trained instead of scrolling, week-over-week recap,
  skill profile per category, personal bests, 12 badges.
- **Challenge a friend** — share a link that replays your exact round with your score to beat.
- **Share cards** — 9:16 PNG with a Wordle-style grid (4 themes), shared via the Web Share
  API on phones, downloadable everywhere, with a copy-text fallback.
- **Accounts** — instant guest play; link an email to keep progress across devices and browsers;
  self-service account deletion.
- **Quality loop** — "Report a problem" on every question → `question_reports`.
- **Responsive web app** — bottom tab bar on phones, sidebar on tablets/desktops, keyboard
  shortcuts in quizzes (1–4 / A–D, Enter), installable as a PWA, dark mode via
  `prefers-color-scheme`.
- **Production plumbing** — first-party analytics with PRD metric views, optional Sentry crash
  reporting, accessibility labels, CI (typecheck · lint · tests · build).
- **Supporter unlock** — currently **off** (`FREE_ACCESS = true` in `src/constants/theme.ts`
  unlocks everything). The web build has no checkout yet; `profiles.is_supporter` (kept in sync
  by the `revenuecat-webhook` function) still drives the badge.

## Stack

Next.js 16 (App Router) · React 19 · Tailwind CSS 4 (CSS-variable theming) · Motion ·
Supabase (anonymous auth, Postgres RPCs, Edge Functions, pg_cron) · React Query ·
html-to-image · canvas-confetti · Sentry · deployed on Vercel.

## Setup

### 1. Supabase

1. Create a project and put its URL + publishable (or anon) key in `.env.local`
   (see `.env.example`):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key>
   ```
2. **Authentication → Sign In / Providers → allow Anonymous sign-ins.** Every browser gets
   a guest account on first visit. Also lower **Rate limits → anonymous sign-ins per IP**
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
npm run dev        # http://localhost:3000
```

### 4. Deploy to Vercel

1. Import the GitHub repo in Vercel (**Add New → Project**). The framework preset is
   detected as **Next.js**; no build settings need changing.
2. Under **Settings → Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (and optionally `NEXT_PUBLIC_SENTRY_DSN`) for
   Production and Preview, then deploy.
3. In Supabase **Authentication → URL Configuration**, set the **Site URL** to your Vercel
   domain so auth emails point to the right place.

Or from the CLI: `npx vercel` (preview) / `npx vercel --prod`.

### 5. Optional services

| What | How |
|---|---|
| Crash reporting | Create a Sentry (Browser/React) project and set `NEXT_PUBLIC_SENTRY_DSN`. |
| Supporter unlock | Wire a web checkout (e.g. RevenueCat Web Billing or Stripe) into `src/lib/purchases.ts`, point its webhook at `…/functions/v1/revenuecat-webhook` (or an equivalent) so `profiles.is_supporter` stays in sync, and set `FREE_ACCESS = false`. |
| Privacy policy URL | Public at `/privacy` on your deployment — no sign-in needed. |

## Metrics

PRD success metrics live in the private `analytics` schema (SQL editor):

```sql
select * from analytics.retention;     -- D1 / D7 by signup cohort
select * from analytics.daily_funnel;  -- DAU, daily completion rate, share rate
select * from question_reports where status = 'open' order by created_at desc;
```

## Scripts

```bash
npm run dev            # local dev server
npm run build          # production build (what Vercel runs)
npm run lint
npm run typecheck      # app + tests
npm test               # generator property tests + every migration/RPC on PGlite
npm run seed:daily -- --date=2026-10-24 --dry-run   # preview a day's generated questions
npm run seed:daily -- --date=2026-10-24 [--force]   # seed via the Edge Function (needs .env.server)
```

## Layout

```
src/app/            Next.js routes — (tabs)/ home, play, leaderboard, profile (shared tab layout);
                    quiz/daily, quiz/[category], games/sprint, games/memory,
                    challenge/[category]/[seed], stats, account, privacy; layout + providers
src/components/     QuizRunner, ShareCard/ShareSheet, VisualCellView, ui/ primitives (Button,
                    Dialog, Icon, Screen, …)
src/generators/     seeded generators (numerical, logical, quantitative, visual, mental math) —
                    shared with the Edge Function
src/lib/            supabase, auth, queries, free play + adaptive levels, mistakes, challenge links,
                    badges, analytics, storage, share, purchases
supabase/           migrations (schema, RPCs, question bank, analytics, cron) and Edge Functions
tests/              node:test suites (generators, database on PGlite)
```
