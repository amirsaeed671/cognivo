-- ============================================================================
-- MVP gameplay: anonymous-friendly profiles, server-side scoring, streaks,
-- percentile, the supporter "quantitative" category, and a tightened profiles
-- policy.
-- Builds on 20260924082222_init_schema.sql.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- profiles
-- ----------------------------------------------------------------------------

-- Anonymous users have no email, so generate a friendly handle instead.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, 'player_' || substr(replace(new.id::text, '-', ''), 1, 6))
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Earlier signups were given their email as username — don't leak those on
-- the public leaderboard.
update profiles
set username = 'player_' || substr(replace(id::text, '-', ''), 1, 6)
where username like '%@%';

alter table profiles
  add constraint profiles_username_format
  check (username ~ '^[A-Za-z0-9_.]{3,20}$') not valid;

-- The init schema let users update their whole row, which meant anyone
-- could grant themselves supporter status or a 999-day streak. Restrict
-- client updates to cosmetic columns; everything else changes only via the
-- security-definer RPCs below (or the RevenueCat webhook, for is_supporter).
revoke update on profiles from anon, authenticated;
grant update (username, avatar_url) on profiles to authenticated;

-- Track the chosen cosmetic share-card theme (supporter perk).
alter table profiles add column if not exists card_theme text not null default 'classic';
grant update (card_theme) on profiles to authenticated;

-- ----------------------------------------------------------------------------
-- categories: add the supporter-only "quantitative" category
-- ----------------------------------------------------------------------------
alter table questions drop constraint if exists questions_category_check;
alter table questions add constraint questions_category_check
  check (category in ('numerical', 'logical', 'verbal', 'quantitative'));

alter table user_progress drop constraint if exists user_progress_category_check;
alter table user_progress add constraint user_progress_category_check
  check (category in ('numerical', 'logical', 'verbal', 'quantitative'));

-- user_progress rows are now written only by the submit RPCs, never directly.
drop policy if exists "users can insert own progress" on user_progress;

-- ----------------------------------------------------------------------------
-- daily_challenge_starts
-- Records when a user first opened a given day's challenge, so time taken is
-- measured server-side and quitting mid-way doesn't reset the clock.
-- ----------------------------------------------------------------------------
create table if not exists daily_challenge_starts (
  user_id uuid not null references profiles(id) on delete cascade,
  challenge_id uuid not null references daily_challenges(id) on delete cascade,
  started_at timestamptz not null default now(),
  primary key (user_id, challenge_id)
);

alter table daily_challenge_starts enable row level security;

create policy "users can read own challenge starts"
  on daily_challenge_starts for select
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- RPCs
-- ============================================================================

-- Today's date on the fixed UTC calendar used by the daily challenge.
create or replace function utc_today()
returns date
language sql
stable
as $$
  select (now() at time zone 'utc')::date;
$$;

-- Applies a completed session to the caller's profile: XP always, streak
-- only for daily challenges. Internal helper — not exposed to clients.
create or replace function _apply_session_rewards(p_xp int, p_is_daily boolean)
returns table (out_streak int, out_total_xp int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := utc_today();
begin
  if p_is_daily then
    update profiles p set
      streak_count = case
        when p.last_active_date = v_today then p.streak_count
        when p.last_active_date = v_today - 1 then p.streak_count + 1
        else 1
      end,
      last_active_date = v_today,
      total_xp = p.total_xp + p_xp
    where p.id = auth.uid();

    update profiles p set longest_streak = greatest(p.longest_streak, p.streak_count)
    where p.id = auth.uid();
  else
    update profiles p set total_xp = p.total_xp + p_xp where p.id = auth.uid();
  end if;

  return query select p.streak_count, p.total_xp from profiles p where p.id = auth.uid();
end;
$$;

revoke execute on function _apply_session_rewards(int, boolean) from public, anon, authenticated;

-- Returns today's challenge (id + ordered questions) and the caller's
-- result if they've already completed it. Null challenge_id means today
-- hasn't been seeded yet.
create or replace function get_daily_challenge(p_date date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_date date := coalesce(p_date, utc_today());
  v_challenge_id uuid;
  v_questions jsonb;
  v_result jsonb;
begin
  select id into v_challenge_id from daily_challenges where challenge_date = v_date;
  if v_challenge_id is null then
    return jsonb_build_object('challenge_date', v_date, 'challenge_id', null);
  end if;

  select coalesce(jsonb_agg(
           jsonb_build_object(
             'id', q.id,
             'category', q.category,
             'subtype', q.subtype,
             'difficulty', q.difficulty,
             'prompt', q.prompt,
             'options', q.options,
             'correct_option_id', q.correct_option_id,
             'explanation', q.explanation
           ) order by dcq.position), '[]'::jsonb)
    into v_questions
  from daily_challenge_questions dcq
  join questions q on q.id = dcq.question_id
  where dcq.challenge_id = v_challenge_id;

  select jsonb_build_object(
           'score', up.score,
           'total', up.total_questions,
           'time_taken_seconds', up.time_taken_seconds,
           'percentile', daily_percentile(v_challenge_id, up.score, up.time_taken_seconds),
           'rank', daily_rank(v_challenge_id, up.score, up.time_taken_seconds)
         )
    into v_result
  from user_progress up
  where up.user_id = auth.uid() and up.challenge_id = v_challenge_id and up.mode = 'daily';

  return jsonb_build_object(
    'challenge_date', v_date,
    'challenge_id', v_challenge_id,
    'questions', v_questions,
    'result', v_result
  );
end;
$$;

-- Percentage of *other* players today that the given (already recorded)
-- result beat or tied (0-100). The first player of the day gets 100.
create or replace function daily_percentile(p_challenge_id uuid, p_score int, p_time int)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select case when count(*) <= 1 then 100
    else greatest(0, round(100.0 * (count(*) filter (
      where up.score < p_score
         or (up.score = p_score and coalesce(up.time_taken_seconds, 0) >= coalesce(p_time, 0))
    ) - 1) / (count(*) - 1)))::int
  end
  from user_progress up
  where up.challenge_id = p_challenge_id and up.mode = 'daily';
$$;

-- 1-based leaderboard position for the given result.
create or replace function daily_rank(p_challenge_id uuid, p_score int, p_time int)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select 1 + count(*)::int
  from user_progress up
  where up.challenge_id = p_challenge_id and up.mode = 'daily'
    and (up.score > p_score
      or (up.score = p_score and coalesce(up.time_taken_seconds, 0) < coalesce(p_time, 0)));
$$;

-- Starts the clock for today's challenge. Idempotent: re-opening keeps the
-- original start time.
create or replace function start_daily_challenge(p_challenge_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_started timestamptz;
begin
  insert into daily_challenge_starts (user_id, challenge_id)
  values (auth.uid(), p_challenge_id)
  on conflict (user_id, challenge_id) do nothing;

  select started_at into v_started from daily_challenge_starts
  where user_id = auth.uid() and challenge_id = p_challenge_id;
  return v_started;
end;
$$;

-- Scores a daily challenge server-side from the submitted answers
-- ([{ "question_id": uuid, "option_id": text }, ...]), records it, updates
-- the streak, and returns the result with percentile and rank.
create or replace function submit_daily_challenge(p_challenge_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_date date;
  v_total int;
  v_score int;
  v_started timestamptz;
  v_time int;
  v_rewards record;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  select challenge_date into v_date from daily_challenges where id = p_challenge_id;
  if v_date is null then
    raise exception 'unknown challenge';
  end if;
  if v_date <> utc_today() then
    raise exception 'this challenge is closed';
  end if;
  if exists (
    select 1 from user_progress
    where user_id = v_uid and challenge_id = p_challenge_id and mode = 'daily'
  ) then
    raise exception 'already completed today''s challenge';
  end if;

  select count(*) into v_total from daily_challenge_questions where challenge_id = p_challenge_id;

  select count(distinct dcq.question_id) into v_score
  from daily_challenge_questions dcq
  join questions q on q.id = dcq.question_id
  join jsonb_to_recordset(p_answers) as a(question_id uuid, option_id text)
    on a.question_id = dcq.question_id
  where dcq.challenge_id = p_challenge_id
    and a.option_id = q.correct_option_id;

  select started_at into v_started from daily_challenge_starts
  where user_id = v_uid and challenge_id = p_challenge_id;
  v_time := greatest(1, extract(epoch from (now() - coalesce(v_started, now())))::int);

  insert into user_progress (user_id, mode, challenge_id, score, total_questions, time_taken_seconds)
  values (v_uid, 'daily', p_challenge_id, v_score, v_total, v_time);

  insert into user_question_history (user_id, question_id, last_correct)
  select distinct on (q.id) v_uid, q.id, coalesce(a.option_id = q.correct_option_id, false)
  from daily_challenge_questions dcq
  join questions q on q.id = dcq.question_id
  left join jsonb_to_recordset(p_answers) as a(question_id uuid, option_id text)
    on a.question_id = dcq.question_id
  where dcq.challenge_id = p_challenge_id
  on conflict (user_id, question_id) do update set
    last_shown_at = now(),
    times_shown = user_question_history.times_shown + 1,
    last_correct = excluded.last_correct;

  select * into v_rewards from _apply_session_rewards(v_score * 10, true);

  return jsonb_build_object(
    'score', v_score,
    'total', v_total,
    'time_taken_seconds', v_time,
    'xp_earned', v_score * 10,
    'streak', v_rewards.out_streak,
    'total_xp', v_rewards.out_total_xp,
    'percentile', daily_percentile(p_challenge_id, v_score, v_time),
    'rank', daily_rank(p_challenge_id, v_score, v_time)
  );
end;
$$;

-- Records a free-play session. Generated categories are scored on-device,
-- so the score is clamped rather than verified — free play only affects XP,
-- never the leaderboard.
create or replace function submit_free_play(
  p_category text,
  p_score int,
  p_total int,
  p_time_taken_seconds int
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_total int := least(greatest(p_total, 1), 20);
  v_score int := least(greatest(p_score, 0), least(greatest(p_total, 1), 20));
  v_rewards record;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  insert into user_progress (user_id, mode, category, score, total_questions, time_taken_seconds)
  values (v_uid, 'free_play', p_category, v_score, v_total, greatest(p_time_taken_seconds, 1));

  select * into v_rewards from _apply_session_rewards(v_score * 10, false);

  return jsonb_build_object(
    'score', v_score,
    'total', v_total,
    'xp_earned', v_score * 10,
    'streak', v_rewards.out_streak,
    'total_xp', v_rewards.out_total_xp
  );
end;
$$;

-- Leaderboard now also returns the supporter badge flag.
drop function if exists get_daily_leaderboard(date);
create or replace function get_daily_leaderboard(p_challenge_date date)
returns table (
  user_id uuid,
  username text,
  avatar_url text,
  is_supporter boolean,
  score smallint,
  total_questions smallint,
  time_taken_seconds int
)
language sql
stable
security definer
set search_path = public
as $$
  select
    up.user_id,
    p.username,
    p.avatar_url,
    p.is_supporter,
    up.score,
    up.total_questions,
    up.time_taken_seconds
  from user_progress up
  join daily_challenges dc on dc.id = up.challenge_id
  join profiles p on p.id = up.user_id
  where dc.challenge_date = p_challenge_date
    and up.mode = 'daily'
  order by up.score desc, up.time_taken_seconds asc
  limit 100;
$$;

-- Pin search_path on the existing security-definer RPCs.
alter function get_next_questions(text, int) set search_path = public;
alter function record_question_shown(uuid, boolean) set search_path = public;

grant execute on function
  utc_today(),
  get_daily_challenge(date),
  daily_percentile(uuid, int, int),
  daily_rank(uuid, int, int),
  start_daily_challenge(uuid),
  submit_daily_challenge(uuid, jsonb),
  submit_free_play(text, int, int, int),
  get_daily_leaderboard(date)
to authenticated;
