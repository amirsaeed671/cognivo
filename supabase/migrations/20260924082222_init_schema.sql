-- ============================================================================
-- Aptitude Quiz App — Database Schema (Supabase / Postgres)
-- Run this in the Supabase SQL Editor, or save as a migration via
-- `supabase migration new init_schema` and paste this in.
-- ============================================================================

-- Required for gen_random_uuid()
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- profiles
-- One row per user, extends Supabase's built-in auth.users table.
-- ----------------------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  avatar_url text,
  streak_count int not null default 0,
  longest_streak int not null default 0,
  last_active_date date,
  total_xp int not null default 0,
  is_supporter boolean not null default false,
  created_at timestamptz not null default now()
);

-- Auto-create a profile row whenever a new user signs up
create function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, username)
  values (new.id, new.email);
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ----------------------------------------------------------------------------
-- questions
-- Both authored (verbal, hand-written) and generated (numerical/logical,
-- produced by a generator function and snapshotted here) questions live in
-- one table so daily_challenge_questions and user_question_history can
-- reference either kind uniformly.
-- ----------------------------------------------------------------------------
create table questions (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('numerical', 'logical', 'verbal')),
  subtype text not null,                 -- e.g. 'number_series', 'analogy', 'odd_one_out'
  difficulty smallint not null check (difficulty between 1 and 5),
  prompt text not null,
  options jsonb not null,                -- [{ "id": "a", "text": "80 km/h" }, ...]
  correct_option_id text not null,
  explanation text,
  source text not null default 'authored' check (source in ('authored', 'generated')),
  generator_key text,                    -- e.g. 'numericalSeries' — which generator produced this
  generator_seed jsonb,                  -- seed/params used, so it can be regenerated/audited
  created_at timestamptz not null default now()
);

create index idx_questions_category on questions(category);
create index idx_questions_subtype on questions(subtype);

-- ----------------------------------------------------------------------------
-- daily_challenges
-- One row per calendar day. The actual set of questions lives in the join
-- table below so ordering and per-challenge metadata stay clean.
-- ----------------------------------------------------------------------------
create table daily_challenges (
  id uuid primary key default gen_random_uuid(),
  challenge_date date not null unique,   -- fixed UTC date — see PRD note on timezone fairness
  created_at timestamptz not null default now()
);

create table daily_challenge_questions (
  challenge_id uuid not null references daily_challenges(id) on delete cascade,
  question_id uuid not null references questions(id) on delete restrict,
  position smallint not null,
  primary key (challenge_id, question_id)
);

create index idx_dcq_challenge on daily_challenge_questions(challenge_id, position);

-- ----------------------------------------------------------------------------
-- user_progress
-- One row per completed session — either a daily challenge attempt or a
-- free-play session. The unique index prevents replaying a given day's
-- daily challenge (protects leaderboard integrity).
-- ----------------------------------------------------------------------------
create table user_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  mode text not null check (mode in ('daily', 'free_play')),
  challenge_id uuid references daily_challenges(id) on delete cascade,
  category text check (category in ('numerical', 'logical', 'verbal')),
  score smallint not null,
  total_questions smallint not null,
  time_taken_seconds int,
  completed_at timestamptz not null default now()
);

-- One daily-challenge attempt per user per day
create unique index idx_user_progress_daily_once
  on user_progress(user_id, challenge_id)
  where mode = 'daily';

create index idx_user_progress_user on user_progress(user_id, completed_at desc);

-- ----------------------------------------------------------------------------
-- user_question_history
-- Backs the anti-repetition logic: before serving a question in free play,
-- exclude question_ids already present here for that user.
-- ----------------------------------------------------------------------------
create table user_question_history (
  user_id uuid not null references profiles(id) on delete cascade,
  question_id uuid not null references questions(id) on delete cascade,
  first_shown_at timestamptz not null default now(),
  last_shown_at timestamptz not null default now(),
  times_shown int not null default 1,
  last_correct boolean,
  primary key (user_id, question_id)
);

-- ============================================================================
-- Row Level Security
-- ============================================================================

alter table profiles enable row level security;
alter table questions enable row level security;
alter table daily_challenges enable row level security;
alter table daily_challenge_questions enable row level security;
alter table user_progress enable row level security;
alter table user_question_history enable row level security;

-- profiles: users can read any profile (needed for leaderboard display
-- names/avatars) but only update their own row.
create policy "profiles are publicly readable"
  on profiles for select
  using (true);

create policy "users can update own profile"
  on profiles for update
  using (auth.uid() = id);

-- questions: readable by any authenticated user. No client-side writes —
-- questions are inserted via the service role (server-side generator jobs
-- or an admin tool), never directly from the app.
create policy "questions are readable by authenticated users"
  on questions for select
  to authenticated
  using (true);

-- daily_challenges / daily_challenge_questions: same pattern — public read,
-- no client writes.
create policy "daily challenges are readable by authenticated users"
  on daily_challenges for select
  to authenticated
  using (true);

create policy "daily challenge questions are readable by authenticated users"
  on daily_challenge_questions for select
  to authenticated
  using (true);

-- user_progress: users can insert and read only their own rows. Reading
-- other users' rows (for the leaderboard) goes through a security-definer
-- function instead (see get_daily_leaderboard below) so individuals can't
-- query each other's raw session data directly.
create policy "users can insert own progress"
  on user_progress for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "users can read own progress"
  on user_progress for select
  to authenticated
  using (auth.uid() = user_id);

-- user_question_history: users can read/write only their own rows.
create policy "users can manage own question history"
  on user_question_history for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================================
-- Helper functions (RPCs) — called from the app via supabase.rpc(...)
-- ============================================================================

-- Returns up to `limit_count` questions in a category the user hasn't seen
-- yet. Falls back to allowing repeats (oldest-shown first) once the unseen
-- pool is exhausted.
create or replace function get_next_questions(
  p_category text,
  p_limit int default 10
)
returns setof questions
language sql
security definer
as $$
  with unseen as (
    select q.*
    from questions q
    where q.category = p_category
      and not exists (
        select 1 from user_question_history h
        where h.user_id = auth.uid() and h.question_id = q.id
      )
    order by random()
    limit p_limit
  ),
  fallback as (
    select q.*
    from questions q
    join user_question_history h on h.question_id = q.id
    where q.category = p_category and h.user_id = auth.uid()
    order by h.last_shown_at asc
    limit p_limit
  )
  select * from unseen
  union all
  select * from fallback
  limit p_limit;
$$;

-- Today's top 100 by score (desc), then by time taken (asc) as tiebreaker.
-- Runs as security definer so it can read across all users' user_progress
-- rows without needing an open "read anyone's progress" RLS policy.
create or replace function get_daily_leaderboard(p_challenge_date date)
returns table (
  user_id uuid,
  username text,
  avatar_url text,
  score smallint,
  time_taken_seconds int
)
language sql
security definer
as $$
  select
    up.user_id,
    p.username,
    p.avatar_url,
    up.score,
    up.time_taken_seconds
  from user_progress up
  join daily_challenges dc on dc.id = up.challenge_id
  join profiles p on p.id = up.user_id
  where dc.challenge_date = p_challenge_date
    and up.mode = 'daily'
  order by up.score desc, up.time_taken_seconds asc
  limit 100;
$$;

-- Upserts a shown-question record — call after presenting each question,
-- from either free play or a daily challenge.
create or replace function record_question_shown(
  p_question_id uuid,
  p_correct boolean
)
returns void
language sql
security definer
as $$
  insert into user_question_history (user_id, question_id, last_correct)
  values (auth.uid(), p_question_id, p_correct)
  on conflict (user_id, question_id)
  do update set
    last_shown_at = now(),
    times_shown = user_question_history.times_shown + 1,
    last_correct = excluded.last_correct;
$$;