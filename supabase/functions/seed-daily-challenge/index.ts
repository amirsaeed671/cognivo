// Supabase Edge Function: seed-daily-challenge
//
// Generates and inserts the questions for a day's daily challenge, then
// links them into daily_challenge_questions. Idempotent — re-running it
// for a date that's already seeded is a no-op unless `force: true` is
// passed by an admin caller.
//
// Two kinds of caller:
//   - Admin (Authorization: Bearer <service role key>), e.g. the pg_cron job
//     below: may seed any date and may force a re-seed.
//   - The app (any signed-in user's JWT): lazily seeds *today's UTC date
//     only*, and only if it isn't seeded yet — so the challenge still
//     appears if the cron job hasn't run. Users can't pick dates or force.
//
// Deploy:   supabase functions deploy seed-daily-challenge
// Schedule: run daily at 00:00 UTC with pg_cron + pg_net:
//
//   select cron.schedule(
//     'seed-daily-challenge',
//     '0 0 * * *',
//     $$
//     select net.http_post(
//       url := 'https://<project-ref>.supabase.co/functions/v1/seed-daily-challenge',
//       headers := jsonb_build_object('Authorization', 'Bearer <service-role-key>')
//     );
//     $$
//   );
//
// Local test: supabase functions serve seed-daily-challenge
//   curl -i -X POST 'http://127.0.0.1:54321/functions/v1/seed-daily-challenge' \
//     -H 'Authorization: Bearer <local-service-role-key>' \
//     -H 'Content-Type: application/json' \
//     --data '{"date":"2026-10-21"}'

import { createClient } from "npm:@supabase/supabase-js@2";
import { composeDailyGeneratedQuestions } from "../../../src/generators/dailyChallengeComposer.ts";

const VERBAL_PER_CHALLENGE = 2;
// Keeps trivial authored questions out of the daily challenge.
const MIN_VERBAL_DIFFICULTY = 3;

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

/**
 * Admin = a service-role JWT. The Functions gateway (verify_jwt) has already
 * checked the token's signature before we run, so reading its `role` claim
 * is safe — and unlike comparing against SUPABASE_SERVICE_ROLE_KEY, it keeps
 * working whichever key format the project's environment holds.
 */
function isServiceRole(req: Request): boolean {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)).role === "service_role";
  } catch {
    return false;
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
    status,
  });
}

Deno.serve(async (req: Request) => {
  try {
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const isAdmin = isServiceRole(req);

    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const today = todayUtc();
    const date: string = isAdmin ? body.date ?? today : today;
    const force: boolean = isAdmin ? body.force ?? false : false;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return json({ success: false, error: "date must be YYYY-MM-DD" }, 400);
    }

    // Service role / secret key — this function writes to `questions`,
    // which is read-only under RLS for regular users.
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey);

    // 1. Skip if this date is already seeded (unless forced).
    const { data: existing } = await supabase
      .from("daily_challenges")
      .select("id")
      .eq("challenge_date", date)
      .maybeSingle();

    if (existing && !force) {
      return json({ skipped: true, reason: "already seeded", date, challenge_id: existing.id });
    }

    // 2. Pick authored verbal questions first, preferring ones never used in
    //    a past challenge; fall back to random once the bank runs dry.
    const { data: usedRows } = await supabase.from("daily_challenge_questions").select("question_id");
    const used = new Set((usedRows ?? []).map((r: { question_id: string }) => r.question_id));

    const { data: verbalQuestions, error: verbalError } = await supabase
      .from("questions")
      .select("id")
      .eq("category", "verbal")
      .eq("source", "authored")
      .gte("difficulty", MIN_VERBAL_DIFFICULTY);

    if (verbalError) throw verbalError;
    const verbalIds = (verbalQuestions ?? []).map((q: { id: string }) => q.id);
    if (verbalIds.length < VERBAL_PER_CHALLENGE) {
      throw new Error(
        `Not enough authored verbal questions in the bank (need at least ${VERBAL_PER_CHALLENGE}). Run the seed migration.`
      );
    }
    const shuffle = <T,>(arr: T[]) => [...arr].sort(() => Math.random() - 0.5);
    const unused = shuffle(verbalIds.filter((id) => !used.has(id)));
    const pickedVerbal = [...unused, ...shuffle(verbalIds.filter((id) => used.has(id)))].slice(
      0,
      VERBAL_PER_CHALLENGE
    );

    // 3. Create (or reuse) the daily_challenges row. The unique date
    //    constraint makes concurrent lazy seeds safe: only one insert wins.
    let challengeId: string;
    if (existing) {
      challengeId = existing.id;
      await supabase.from("daily_challenge_questions").delete().eq("challenge_id", challengeId);
    } else {
      const { data: created, error: createError } = await supabase
        .from("daily_challenges")
        .insert({ challenge_date: date })
        .select("id")
        .single();
      if (createError) {
        if (createError.code === "23505") return json({ skipped: true, reason: "seeded concurrently", date });
        throw createError;
      }
      challengeId = created.id;
    }

    // If anything below fails, drop a freshly created challenge row so the
    // next call retries instead of serving an empty challenge.
    try {
      // 4. Generate the numerical + logical questions for this date.
      const generated = composeDailyGeneratedQuestions(date);
      const { data: insertedGenerated, error: insertGeneratedError } = await supabase
        .from("questions")
        .insert(
          generated.map((q) => ({
            category: q.category,
            subtype: q.subtype,
            difficulty: q.difficulty,
            prompt: q.prompt,
            options: q.options,
            correct_option_id: q.correct_option_id,
            explanation: q.explanation,
            source: q.source,
            generator_key: q.generator_key,
            generator_seed: q.generator_seed,
          }))
        )
        .select("id");

      if (insertGeneratedError) throw insertGeneratedError;

      // 5. Link everything: generated (interleaved numerical/logical) first,
      //    verbal last.
      const allQuestionIds = [
        ...(insertedGenerated ?? []).map((q: { id: string }) => q.id),
        ...pickedVerbal,
      ];

      const { error: linkError } = await supabase.from("daily_challenge_questions").insert(
        allQuestionIds.map((question_id, position) => ({
          challenge_id: challengeId,
          question_id,
          position,
        }))
      );

      if (linkError) throw linkError;

      return json({ success: true, date, challenge_id: challengeId, question_count: allQuestionIds.length });
    } catch (seedError) {
      if (!existing) await supabase.from("daily_challenges").delete().eq("id", challengeId);
      throw seedError;
    }
  } catch (error) {
    return json({ success: false, error: (error as Error).message }, 500);
  }
});
