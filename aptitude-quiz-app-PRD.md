# Product Requirements Document: [App Name TBD]
**A daily aptitude-quiz app positioned as an antidote to brain rot**

Version 0.1 · Draft PRD · Solo developer project

---

## 1. Problem Statement

People spend idle time (commutes, breaks, before bed) on low-value, algorithmically-addictive scrolling apps. There's a real, growing anxiety around "brain rot" — the feeling that this time is actively making people duller rather than neutral. There's no widely-used app that captures the same short-session, habit-forming, shareable mechanics as casual games/social apps, but channels that time into something that *feels* productive: aptitude/reasoning practice.

## 2. Vision

A quiz app that feels as addictive and shareable as Wordle or a daily puzzle game, but the "payoff" is genuine cognitive exercise — numerical, verbal, and logical reasoning — positioned explicitly as a replacement for mindless scrolling, not just another test-prep tool.

## 3. Target Users

| Segment | Motivation | Priority |
|---|---|---|
| Casual daily players | Fun, habit, social bragging rights | Primary (drives growth/virality) |
| Students prepping for exams (campus placements, banking, GRE-style) | Real outcome-linked practice | Secondary (drives monetization) |
| Self-improvement / "digital wellness" seekers | Replace scrolling with something that "counts" | Primary (drives positioning/marketing) |

**Note:** casual and serious users want different things (short/silly vs. structured/progress-tracked). MVP leans casual; exam-prep depth is a later phase, not core to v1.

## 4. Goals & Success Metrics

**Primary goal (v1):** Validate that the daily-challenge + share loop drives organic retention and sharing without paid acquisition.

| Metric | Target (90 days post-launch) |
|---|---|
| D1 retention | ≥ 35% |
| D7 retention | ≥ 15% |
| Daily challenge completion rate (of DAU) | ≥ 60% |
| Share rate (shares / daily challenge completions) | ≥ 8% |
| Avg. session length | 2–5 min (short by design) |

## 5. Non-Goals (v1)

- No friend-graph/contact-import social system (leaderboard only, v1)
- No spatial/image-based question types (hard to template/generate)
- No structured "exam track" curricula (GRE prep, banking exam prep, etc.)
- No ads
- No multiplayer/live head-to-head

---

## 6. Core Features (MVP)

### 6.1 Daily Challenge
- Same 5–10 questions for every user, reset at midnight (user's local time or fixed UTC — decide based on leaderboard fairness).
- Mixed categories within one challenge.
- Cannot be replayed once completed (preserves leaderboard integrity).
- On completion: score, time taken, percentile vs. other players today.

### 6.2 Free Play
- User selects a category: **Numerical Reasoning**, **Logical Reasoning**, **Verbal Reasoning** (v1 — expand later).
- Unlimited questions within free daily limits (see monetization).
- Server tracks shown-question IDs per user; never repeats a question until the pool is exhausted.

### 6.3 Streaks
- Increments on any day the daily challenge is completed.
- Push notification reminder if streak is at risk (e.g., 8pm local time, challenge not yet done).
- Streak freeze / grace period: TBD (nice retention lever, not required v1).

### 6.4 Shareable Result Card
- Auto-generated image (via `react-native-view-shot`) sized for Instagram Stories / WhatsApp status.
- Shows: score, streak count, percentile, app branding/logo, QR or link to download.
- One-tap share to native share sheet.

### 6.5 Leaderboard
- "Top 100 today" — global, reset daily.
- No friend-specific leaderboard in v1 (reduces scope significantly).

### 6.6 Supporter Unlock (Monetization — see Section 8)
- One-time purchase unlocking: additional categories, cosmetic result-card themes, ad-free badge (moot in v1 since there are no ads, but reserves the option), and a small in-app "Supporter" badge on profile/leaderboard.

---

## 7. Question Generation System

This is the core differentiator and the place to invest the most design effort.

### 7.1 Generated (templated) categories
For **numerical** and **logical reasoning**, build parameterized generator functions rather than a static bank:
- e.g., a "number series" generator picks a pattern type (arithmetic, geometric, Fibonacci-like, alternating, etc.) and randomizes the actual numbers — one function produces thousands of non-repeating variants.
- Generators live as versioned code/config, not database rows.
- For the **daily challenge**, generate once server-side (via a scheduled function) using a fixed seed so every user gets an identical set that day; cache it.

### 7.2 Authored (static) categories
For **verbal reasoning** (analogies, odd-one-out, vocabulary, reading comprehension), a real question bank is required:
- Use an LLM to bulk-draft candidate questions, then a manual review/edit pass for correctness and difficulty calibration before anything ships — do not skip this step, generated logic questions can be subtly wrong.
- Store in the database with metadata: category, difficulty, tags.

### 7.3 Anti-repetition logic
- Track `shown_question_ids` per user (or per-user hash of generator seeds for templated types).
- Query logic excludes previously-shown items; falls back to allowing repeats only once the pool is exhausted for that user.

---

## 8. Monetization

**Decision: no interruptive ads. No donation-only model** (donation buttons alone typically convert under 1% and are not a reliable funding model for a quiz/game app).

**v1 approach — Supporter Unlock (one-time purchase, not subscription):**
- Price point: ~$2.99–$4.99 (validate against category norms).
- Unlocks: extra question categories, cosmetic result-card themes/profile flair, supporter badge.
- Framed as "get something," not "donate" — converts meaningfully better than pure donation asks.

**Optional additions (evaluate post-launch, not required for MVP):**
- Opt-in rewarded ads (e.g., "watch a short ad to skip today's free-play limit") — strictly opt-in, never forced.
- Later-phase subscription tier for the exam-prep segment once that content track exists (unlimited categories, detailed progress analytics, ad-free-forever guarantee).

**Explicit non-decision:** a donate/support button can be added alongside the above as a low-cost goodwill option, but should not be relied on as the primary revenue mechanism.

---

## 9. Technical Architecture (Recommendation)

| Layer | Choice | Why |
|---|---|---|
| Mobile framework | React Native + **Expo** (managed workflow, dev client once IAP is added) | Solo-dev velocity: EAS Build, OTA updates, push notifications out of the box |
| Backend | **Supabase** (Postgres) | Real query logic for shown-question exclusion; auth, DB, and serverless functions in one place |
| Data fetching / caching | React Query (Tanstack Query) | Pairs cleanly with Supabase, handles offline/retry gracefully |
| Share card generation | `react-native-view-shot` | Client-side snapshot; no server rendering needed for v1 |
| In-app purchase | `react-native-iap` (requires Expo dev client, not Expo Go) | Standard, well-supported path for one-time purchases |
| Push notifications | `expo-notifications` | For streak-at-risk reminders |
| Question generators | Versioned TS/JS functions in the codebase | Not DB rows — easier to test, version, and extend |

---

## 10. Rollout Plan

**Phase 1 (MVP — build & validate the core loop)**
1. Question generators (numerical + logical) — validate the loop feels fun before anything else.
2. Basic quiz screen + free play (2–3 categories).
3. Daily challenge + streak.
4. Share card.
5. Leaderboard (top 100 today).
6. Supporter unlock (one-time purchase).

**Phase 2 (post-launch, data-driven)**
- Expand categories (spatial/pattern, additional verbal types).
- Friend-based leaderboard / challenge-a-friend.
- Streak freeze / grace mechanics.
- Opt-in rewarded ads if revenue from supporter unlock is insufficient.

**Phase 3 (if exam-prep segment shows demand)**
- Structured "track" content (e.g., placement-exam-style sets).
- Progress analytics dashboard.
- Subscription tier.

---

## 11. Risks & Open Questions

- **Question quality risk:** LLM-assisted verbal questions must be manually reviewed; a bad question undermines trust fast in a "brain training" positioned app.
- **Daily challenge timezone fairness:** fixed UTC reset is simplest to build and keeps the leaderboard fair, but may feel arbitrary to users in some timezones — decide before building leaderboard logic.
- **IAP requires ejecting from Expo Go to a dev client** — factor this into your dev setup early, not as an afterthought before launch.
- **Positioning tension:** "fun/casual" vs. "serious test prep" pull the roadmap in different directions — Phase 1 intentionally leans casual; revisit after retention data comes in.
- **App name/branding:** TBD — worth deciding before App Store/Play Store asset prep.

---

## 12. Out of Scope for This Document

- Detailed data model / database schema (tables for questions, users, daily_challenges, user_progress, etc.)
- Specific generator function implementations
- Visual/UX design and branding
- Go-to-market/marketing plan

*(Happy to write any of these next if useful.)*
