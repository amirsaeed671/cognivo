-- ============================================================================
-- Engagement + production ops:
--   - streak freezes (earned every 7-day streak, auto-spent on missed days)
--   - get_my_stats() for the stats screen (skills, weekly recap, badges)
--   - first-party analytics events + PRD metric views (retention, completion,
--     share rate) in a schema clients can't read
--   - question reports
--   - self-service account deletion (App Store requirement)
--   - categories for the new modes (math sprint, memory, mistake review)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- categories
-- ----------------------------------------------------------------------------
alter table user_progress drop constraint if exists user_progress_category_check;
alter table user_progress add constraint user_progress_category_check
  check (category in (
    'numerical', 'logical', 'verbal', 'quantitative', 'visual',
    'math_sprint', 'memory', 'review'
  ));

-- ----------------------------------------------------------------------------
-- streak freezes
-- ----------------------------------------------------------------------------
alter table profiles add column if not exists streak_freezes int not null default 0
  check (streak_freezes between 0 and 2);

drop function if exists _apply_session_rewards(int, boolean);

-- Applies a completed session to the caller's profile: XP always; for daily
-- challenges also the streak. Missed days are covered by streak freezes when
-- enough are banked; a new freeze is earned every 7 streak days (max 2).
create function _apply_session_rewards(p_xp int, p_is_daily boolean)
returns table (out_streak int, out_total_xp int, out_freezes int, out_freezes_used int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := utc_today();
  v_last date;
  v_streak int;
  v_freezes int;
  v_missed int;
  v_used int := 0;
begin
  select p.last_active_date, p.streak_count, p.streak_freezes
    into v_last, v_streak, v_freezes
  from profiles p where p.id = auth.uid()
  for update;

  if p_is_daily and v_last is distinct from v_today then
    v_missed := case when v_last is null then null else v_today - v_last - 1 end;
    if v_missed = 0 then
      v_streak := v_streak + 1;
    elsif v_missed is not null and v_streak > 0 and v_missed <= v_freezes then
      v_used := v_missed;
      v_freezes := v_freezes - v_missed;
      v_streak := v_streak + 1;
    else
      v_streak := 1;
    end if;

    if v_streak % 7 = 0 then
      v_freezes := least(v_freezes + 1, 2);
    end if;

    update profiles p set
      streak_count = v_streak,
      longest_streak = greatest(p.longest_streak, v_streak),
      last_active_date = v_today,
      streak_freezes = v_freezes,
      total_xp = p.total_xp + p_xp
    where p.id = auth.uid();
  else
    update profiles p set total_xp = p.total_xp + p_xp where p.id = auth.uid();
  end if;

  return query
    select p.streak_count, p.total_xp, p.streak_freezes, v_used
    from profiles p where p.id = auth.uid();
end;
$$;

revoke execute on function _apply_session_rewards(int, boolean) from public, anon, authenticated;

-- Same scoring as before, now also reporting freezes.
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
    'freezes', v_rewards.out_freezes,
    'freezes_used', v_rewards.out_freezes_used,
    'percentile', daily_percentile(p_challenge_id, v_score, v_time),
    'rank', daily_rank(p_challenge_id, v_score, v_time)
  );
end;
$$;

-- Free play now also records sprints (many answers in 60s) and memory runs
-- (score = level reached), so the cap is 60 instead of 20.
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
  v_total int := least(greatest(p_total, 1), 60);
  v_score int := least(greatest(p_score, 0), least(greatest(p_total, 1), 60));
  v_rewards record;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  insert into user_progress (user_id, mode, category, score, total_questions, time_taken_seconds)
  values (v_uid, 'free_play', p_category, v_score, v_total, least(greatest(p_time_taken_seconds, 1), 3600));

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

-- ----------------------------------------------------------------------------
-- stats for the "Your brain" screen
-- ----------------------------------------------------------------------------
create or replace function get_my_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with mine as (
    select up.*,
           coalesce(up.category, 'daily') as cat,
           (up.completed_at at time zone 'utc')::date as day
    from user_progress up
    where up.user_id = auth.uid()
  ),
  bounds as (
    select date_trunc('week', now() at time zone 'utc')::date as this_week,
           (date_trunc('week', now() at time zone 'utc') - interval '7 days')::date as last_week,
           date_trunc('month', now() at time zone 'utc')::date as this_month
  ),
  window_stats as (
    select
      jsonb_build_object(
        'sessions', count(*) filter (where day >= b.this_week),
        'questions', coalesce(sum(total_questions) filter (where day >= b.this_week and cat <> 'memory'), 0),
        'correct', coalesce(sum(score) filter (where day >= b.this_week and cat <> 'memory'), 0),
        'seconds', coalesce(sum(time_taken_seconds) filter (where day >= b.this_week), 0),
        'days_active', count(distinct day) filter (where day >= b.this_week)
      ) as this_week,
      jsonb_build_object(
        'sessions', count(*) filter (where day >= b.last_week and day < b.this_week),
        'questions', coalesce(sum(total_questions) filter (where day >= b.last_week and day < b.this_week and cat <> 'memory'), 0),
        'correct', coalesce(sum(score) filter (where day >= b.last_week and day < b.this_week and cat <> 'memory'), 0),
        'seconds', coalesce(sum(time_taken_seconds) filter (where day >= b.last_week and day < b.this_week), 0),
        'days_active', count(distinct day) filter (where day >= b.last_week and day < b.this_week)
      ) as last_week,
      coalesce(sum(time_taken_seconds) filter (where day >= b.this_month), 0) as seconds_this_month
    from mine, bounds b
  ),
  per_category as (
    select coalesce(jsonb_object_agg(cat, stats), '{}'::jsonb) as categories
    from (
      select cat, jsonb_build_object(
        'sessions', count(*),
        'questions', sum(total_questions),
        'correct', sum(score),
        'best', max(score),
        'seconds', coalesce(sum(time_taken_seconds), 0),
        -- accuracy over the last 10 sessions, to show recent form
        'recent_accuracy', (
          select round(100.0 * sum(r.score) / nullif(sum(r.total_questions), 0))
          from (
            select m2.score, m2.total_questions from mine m2
            where m2.cat = m.cat order by m2.completed_at desc limit 10
          ) r
        )
      ) as stats
      from mine m
      group by cat
    ) s
  )
  select jsonb_build_object(
    'totals', (
      select jsonb_build_object(
        'sessions', count(*),
        'questions', coalesce(sum(total_questions) filter (where cat <> 'memory'), 0),
        'correct', coalesce(sum(score) filter (where cat <> 'memory'), 0),
        'seconds', coalesce(sum(time_taken_seconds), 0),
        'days_active', count(distinct day),
        'dailies', count(*) filter (where mode = 'daily'),
        'perfect_dailies', count(*) filter (where mode = 'daily' and score = total_questions),
        'best_sprint', coalesce(max(score) filter (where cat = 'math_sprint'), 0),
        'best_memory', coalesce(max(score) filter (where cat = 'memory'), 0)
      ) from mine
    ),
    'this_week', w.this_week,
    'last_week', w.last_week,
    'seconds_this_month', w.seconds_this_month,
    'categories', c.categories
  )
  from window_stats w, per_category c;
$$;

grant execute on function get_my_stats() to authenticated;

-- ----------------------------------------------------------------------------
-- first-party analytics
-- Events are write-only for clients; the PRD metric views live in the
-- `analytics` schema, which isn't exposed through the API.
-- ----------------------------------------------------------------------------
create table if not exists events (
  id bigint generated always as identity primary key,
  user_id uuid references profiles(id) on delete cascade,
  name text not null check (name ~ '^[a-z_]{2,40}$'),
  props jsonb not null default '{}'::jsonb check (pg_column_size(props) < 2048),
  created_at timestamptz not null default now()
);
create index if not exists idx_events_name_time on events (name, created_at);
create index if not exists idx_events_user_time on events (user_id, created_at);

alter table events enable row level security;
revoke all on events from anon, authenticated;

create or replace function track_event(p_name text, p_props jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = public
as $$
  insert into events (user_id, name, props)
  select auth.uid(), p_name, coalesce(p_props, '{}'::jsonb)
  where auth.uid() is not null
    -- soft rate limit: 500 events per user per day
    and (select count(*) from events e
         where e.user_id = auth.uid() and e.created_at > now() - interval '1 day') < 500;
$$;

grant execute on function track_event(text, jsonb) to authenticated;

create schema if not exists analytics;
revoke all on schema analytics from anon, authenticated;

-- D1 / D7 retention by signup cohort day (UTC).
create or replace view analytics.retention as
with cohorts as (
  select p.id, (p.created_at at time zone 'utc')::date as cohort_day from profiles p
),
activity as (
  select distinct user_id, (created_at at time zone 'utc')::date as day from events
  union
  select distinct user_id, (completed_at at time zone 'utc')::date from user_progress
)
select c.cohort_day,
       count(*) as signups,
       round(100.0 * count(*) filter (where exists (
         select 1 from activity a where a.user_id = c.id and a.day = c.cohort_day + 1)) / count(*), 1) as d1_pct,
       round(100.0 * count(*) filter (where exists (
         select 1 from activity a where a.user_id = c.id and a.day = c.cohort_day + 7)) / count(*), 1) as d7_pct
from cohorts c
group by c.cohort_day
order by c.cohort_day desc;

-- Daily challenge completion rate among daily active users, and share rate.
create or replace view analytics.daily_funnel as
with dau as (
  select (created_at at time zone 'utc')::date as day, count(distinct user_id) as users
  from events where name = 'app_open' group by 1
),
completions as (
  select (completed_at at time zone 'utc')::date as day, count(*) as completions
  from user_progress where mode = 'daily' group by 1
),
shares as (
  select (created_at at time zone 'utc')::date as day, count(*) as shares
  from events where name = 'share' group by 1
)
select d.day, d.users as dau, coalesce(c.completions, 0) as daily_completions,
       round(100.0 * coalesce(c.completions, 0) / nullif(d.users, 0), 1) as completion_rate_pct,
       coalesce(s.shares, 0) as shares,
       round(100.0 * coalesce(s.shares, 0) / nullif(c.completions, 0), 1) as share_rate_pct
from dau d
left join completions c using (day)
left join shares s using (day)
order by d.day desc;

revoke all on all tables in schema analytics from anon, authenticated;

-- ----------------------------------------------------------------------------
-- question reports
-- ----------------------------------------------------------------------------
create table if not exists question_reports (
  id bigint generated always as identity primary key,
  user_id uuid references profiles(id) on delete set null,
  question_id uuid references questions(id) on delete cascade, -- null for on-device generated questions
  question_snapshot jsonb not null,
  reason text not null check (reason in ('wrong_answer', 'ambiguous', 'typo', 'too_easy', 'other')),
  note text check (char_length(note) <= 500),
  status text not null default 'open' check (status in ('open', 'fixed', 'dismissed')),
  created_at timestamptz not null default now()
);

alter table question_reports enable row level security;
revoke all on question_reports from anon, authenticated;

create or replace function report_question(
  p_question_id uuid,
  p_snapshot jsonb,
  p_reason text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if (select count(*) from question_reports r
      where r.user_id = auth.uid() and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'report limit reached for today';
  end if;
  insert into question_reports (user_id, question_id, question_snapshot, reason, note)
  values (auth.uid(), p_question_id, p_snapshot, p_reason, nullif(trim(p_note), ''));
end;
$$;

grant execute on function report_question(uuid, jsonb, text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- account deletion (App Store guideline 5.1.1(v))
-- Deleting the auth user cascades to profiles and everything keyed on it.
-- ----------------------------------------------------------------------------
create or replace function delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function delete_my_account() from public, anon;
grant execute on function delete_my_account() to authenticated;
