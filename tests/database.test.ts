/**
 * Runs every migration (except pg_cron, which PGlite lacks) on an in-process
 * Postgres (PGlite) with a stubbed Supabase `auth` schema, then exercises the
 * RPCs and row-level security as real authenticated users would.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const MIGRATIONS = join(import.meta.dirname, "..", "supabase", "migrations");
const db = new PGlite();

const U = Array.from({ length: 9 }, (_, i) => `${i + 1}${i + 1}${i + 1}${i + 1}${i + 1}${i + 1}${i + 1}${i + 1}-0000-0000-0000-000000000000`);

type Row = Record<string, any>;
const one = async (sql: string, params?: unknown[]): Promise<Row> => (await db.query<Row>(sql, params)).rows[0];

/** Runs SQL as an authenticated client with auth.uid() = uid. */
async function as<T>(uid: string, fn: () => Promise<T>): Promise<T> {
  await db.exec(`select set_config('request.jwt.claim.sub', '${uid}', false); set role authenticated;`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role;");
  }
}
const call = (uid: string, sql: string, params?: unknown[]) =>
  as(uid, async () => {
    try {
      return { data: await one(sql, params), error: undefined as string | undefined };
    } catch (e) {
      return { data: undefined as Row | undefined, error: (e as Error).message };
    }
  });

let challengeId: string;
let oldChallengeId: string;
let qs: { id: string; correct_option_id: string }[];
const answers = (n: number) =>
  JSON.stringify(qs.map((q, i) => ({ question_id: q.id, option_id: i < n ? q.correct_option_id : "zz" })));

before(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `);
  const files = readdirSync(MIGRATIONS)
    .filter((f) => /^\d+_.+\.sql$/.test(f) && !f.includes("cron"))
    .sort();
  for (const f of files) {
    await db.exec(readFileSync(join(MIGRATIONS, f), "utf8").replace("create extension if not exists pgcrypto;", ""));
  }
  for (const id of U) await db.query("insert into auth.users (id) values ($1)", [id]);

  challengeId = (await one("insert into daily_challenges (challenge_date) values (utc_today()) returning id")).id;
  qs = (await db.query<{ id: string; correct_option_id: string }>(
    "select id, correct_option_id from questions where category='verbal' order by prompt limit 3"
  )).rows;
  for (const [i, q] of qs.entries()) {
    await db.query("insert into daily_challenge_questions values ($1,$2,$3)", [challengeId, q.id, i]);
  }
  oldChallengeId = (await one("insert into daily_challenges (challenge_date) values (utc_today() - 1) returning id")).id;
  await db.query("insert into daily_challenge_questions values ($1,$2,0)", [oldChallengeId, qs[0].id]);
});

describe("profiles", () => {
  test("guests get a generated handle", async () => {
    assert.equal((await one("select username from profiles where id=$1", [U[0]])).username, "player_1111111100");
  });

  test("clients can't grant themselves supporter status or streaks", async () => {
    assert.match((await call(U[0], "update profiles set is_supporter = true where id = auth.uid() returning id")).error!, /permission denied/);
    assert.match((await call(U[0], "update profiles set streak_freezes = 2 where id = auth.uid() returning id")).error!, /permission denied/);
  });

  test("usernames are unique case-insensitively", async () => {
    assert.ok((await call(U[0], "update profiles set username = 'Brainy' where id = auth.uid() returning id")).data);
    assert.equal((await call(U[1], "select is_username_available('BRAINY') a")).data!.a, false);
    assert.equal((await call(U[0], "select is_username_available('brainy') a")).data!.a, true, "own name, new casing");
    assert.match((await call(U[1], "update profiles set username = 'brainy' where id = auth.uid() returning id")).error!, /profiles_username_lower_key/);
  });
});

describe("daily challenge", () => {
  test("scores server-side, blocks replays and closed days", async () => {
    await call(U[0], "select start_daily_challenge($1)", [challengeId]);
    const r = (await call(U[0], "select submit_daily_challenge($1, $2::jsonb) r", [challengeId, answers(3)])).data!.r;
    assert.equal(r.score, 3);
    assert.equal(r.rank, 1);
    assert.equal(r.streak, 1);
    assert.match((await call(U[0], "select submit_daily_challenge($1, $2::jsonb) r", [challengeId, answers(3)])).error!, /already completed/);
    assert.match((await call(U[0], "select submit_daily_challenge($1, $2::jsonb) r", [oldChallengeId, answers(1)])).error!, /closed/);
  });

  test("duplicate answers can't inflate the score", async () => {
    const dup = JSON.stringify([...JSON.parse(answers(1)), ...JSON.parse(answers(1))]);
    assert.equal((await call(U[1], "select submit_daily_challenge($1, $2::jsonb) r", [challengeId, dup])).data!.r.score, 1);
  });

  test("leaderboard orders by score then time", async () => {
    const rows = await as(U[0], async () => (await db.query<Row>("select * from get_daily_leaderboard(utc_today())")).rows);
    assert.equal(rows[0].user_id, U[0]);
    assert.ok("is_supporter" in rows[0]);
  });

  test("clients can't insert progress directly", async () => {
    assert.ok((await call(U[0], "insert into user_progress (user_id, mode, score, total_questions) values (auth.uid(), 'free_play', 5, 5) returning id")).error);
  });
});

describe("streak freezes", () => {
  const setProfile = (uid: string, streak: number, lastDaysAgo: number, freezes: number) =>
    db.query("update profiles set streak_count=$2, longest_streak=$2, last_active_date=utc_today()-$3::int, streak_freezes=$4 where id=$1", [uid, streak, lastDaysAgo, freezes]);
  const play = async (uid: string) =>
    (await call(uid, "select submit_daily_challenge($1, $2::jsonb) r", [challengeId, answers(2)])).data!.r;

  test("reaching a 7-day streak earns a freeze", async () => {
    await setProfile(U[2], 6, 1, 0);
    const r = await play(U[2]);
    assert.equal(r.streak, 7);
    assert.equal(r.freezes, 1);
  });

  test("a banked freeze covers one missed day", async () => {
    await setProfile(U[3], 4, 2, 1);
    const r = await play(U[3]);
    assert.equal(r.streak, 5);
    assert.equal(r.freezes, 0);
    assert.equal(r.freezes_used, 1);
  });

  test("without freezes a missed day resets the streak", async () => {
    await setProfile(U[4], 4, 2, 0);
    assert.equal((await play(U[4])).streak, 1);
  });

  test("freezes cap at 2", async () => {
    await setProfile(U[5], 13, 1, 2);
    const r = await play(U[5]);
    assert.equal(r.streak, 14);
    assert.equal(r.freezes, 2);
  });
});

describe("free play and stats", () => {
  test("free play adds XP and clamps scores; new modes accepted", async () => {
    const r = (await call(U[0], "select submit_free_play('logical', 99, 5, 40) r")).data!.r;
    assert.equal(r.score, 5);
    for (const cat of ["visual", "math_sprint", "memory", "review"]) {
      assert.ok((await call(U[0], `select submit_free_play('${cat}', 3, 5, 30) r`)).data, cat);
    }
    assert.ok((await call(U[0], "select submit_free_play('math_sprint', 30, 34, 60) r")).data!.r.score === 30, "sprint > 20");
  });

  test("get_my_stats aggregates sessions, weeks and categories", async () => {
    const s = (await call(U[0], "select get_my_stats() s")).data!.s;
    assert.equal(s.totals.dailies, 1);
    assert.equal(s.totals.perfect_dailies, 1);
    assert.equal(s.totals.best_sprint, 30);
    assert.ok(s.this_week.sessions >= 6);
    assert.equal(s.categories.logical.sessions, 1);
    assert.equal(s.categories.daily.recent_accuracy, 100);
    assert.ok(s.seconds_this_month > 0);
  });

  test("get_next_questions serves only difficulty 3+ verbal questions", async () => {
    const rows = await as(U[0], async () => (await db.query<Row>("select difficulty from get_next_questions('verbal', 200)")).rows);
    assert.ok(rows.length > 0 && rows.every((r) => r.difficulty >= 3));
  });
});

describe("analytics, reports, deletion", () => {
  test("events are write-only for clients and feed the metric views", async () => {
    await call(U[0], "select track_event('app_open', '{\"v\":1}'::jsonb)");
    await call(U[0], "select track_event('share')");
    assert.ok((await call(U[0], "select count(*) from events")).error, "clients can't read events");
    assert.ok((await call(U[0], "select track_event('Bad Name!')")).error, "names are validated");
    const funnel = await one("select * from analytics.daily_funnel limit 1");
    assert.equal(Number(funnel.dau), 1);
    assert.ok((await one("select * from analytics.retention limit 1")).signups > 0);
    assert.ok((await call(U[0], "select * from analytics.retention")).error, "analytics schema is private");
  });

  test("question reports are stored but not readable by clients", async () => {
    assert.ok(!(await call(U[1], "select report_question(null, '{\"prompt\":\"x\"}'::jsonb, 'ambiguous', 'two answers')")).error);
    assert.equal(Number((await one("select count(*) n from question_reports")).n), 1);
    assert.ok((await call(U[1], "select * from question_reports")).error);
    assert.ok((await call(U[1], "select report_question(null, '{}'::jsonb, 'nonsense')")).error, "reason validated");
  });

  test("delete_my_account removes the user and their data", async () => {
    await call(U[6], "select submit_free_play('logical', 3, 5, 30)");
    assert.ok(!(await call(U[6], "select delete_my_account()")).error);
    assert.equal(Number((await one("select count(*) n from profiles where id=$1", [U[6]])).n), 0);
    assert.equal(Number((await one("select count(*) n from user_progress where user_id=$1", [U[6]])).n), 0);
    assert.equal(Number((await one("select count(*) n from auth.users where id=$1", [U[6]])).n), 0);
  });

  test("internal reward helper isn't callable by clients", async () => {
    assert.match((await call(U[0], "select _apply_session_rewards(1000, false)")).error!, /permission denied/);
  });
});
