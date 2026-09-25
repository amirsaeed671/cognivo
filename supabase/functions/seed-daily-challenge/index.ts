// Supabase Edge Function: seed-daily-challenge
//
// Generates and inserts the questions for a day's daily challenge, then
// links them into daily_challenge_questions. Idempotent — re-running it
// for a date that's already seeded is a no-op unless `force: true` is
// passed.
//
// Deploy:   supabase functions deploy seed-daily-challenge
// Schedule: set up a cron trigger (Dashboard → Edge Functions → this
//           function → Cron) to run daily at 00:00 UTC, or use pg_cron:
//
//   select cron.schedule(
//     'seed-daily-challenge',
//     '0 0 * * *',
//     $$
//     select net.http_post(
//       url := 'https://<project-ref>.functions.supabase.co/seed-daily-challenge',
//       headers := jsonb_build_object('Authorization', 'Bearer <service-role-or-secret-key>')
//     );
//     $$
//   );
//
// Local test: supabase functions serve seed-daily-challenge
//   curl -i --location --request POST 'http://127.0.0.1:54321/functions/v1/seed-daily-challenge' \
//     --header 'Authorization: Bearer <local-service-role-key>' \
//     --header 'Content-Type: application/json' \
//     --data '{"date":"2026-09-24"}'

import { createClient } from "npm:@supabase/supabase-js@2";
import { composeDailyGeneratedQuestions } from "../../../src/generators/dailyChallengeComposer.js";

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

Deno.serve(async (req: Request) => {
  try {
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const date: string = body.date ?? todayUtc();
    const force: boolean = body.force ?? false;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      // Service role / secret key — this function must never be callable
      // with a publishable/anon key, since it writes to `questions` which
      // is read-only under RLS for regular users.
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // 1. Skip if this date is already seeded (unless forced).
    const { data: existing } = await supabase
      .from("daily_challenges")
      .select("id")
      .eq("challenge_date", date)
      .maybeSingle();

    if (existing && !force) {
      return new Response(
        JSON.stringify({ skipped: true, reason: "already seeded", date, challenge_id: existing.id }),
        { headers: { "Content-Type": "application/json" }, status: 200 }
      );
    }

    // 2. Generate the numerical + logical questions for this date.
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

    // 3. Pull 2 authored verbal questions to round out the challenge.
    //    MVP selection is random; swap for a least-recently-used query
    //    once you have enough authored questions for it to matter.
    const { data: verbalQuestions, error: verbalError } = await supabase
      .from("questions")
      .select("id")
      .eq("category", "verbal")
      .eq("source", "authored")
      .limit(50);

    if (verbalError) throw verbalError;
    if (!verbalQuestions || verbalQuestions.length < 2) {
      throw new Error(
        "Not enough authored verbal questions in the bank (need at least 2). Add some before seeding."
      );
    }
    const shuffledVerbal = [...verbalQuestions].sort(() => Math.random() - 0.5).slice(0, 2);

    // 4. Create (or reuse, if forced re-seed) the daily_challenges row.
    const { data: challenge, error: challengeError } = await supabase
      .from("daily_challenges")
      .upsert({ challenge_date: date }, { onConflict: "challenge_date" })
      .select("id")
      .single();

    if (challengeError) throw challengeError;

    // If forcing a re-seed, clear any previously linked questions first.
    if (existing && force) {
      await supabase.from("daily_challenge_questions").delete().eq("challenge_id", challenge.id);
    }

    // 5. Link everything into daily_challenge_questions, generated first,
    //    verbal questions last.
    const allQuestionIds = [
      ...(insertedGenerated ?? []).map((q) => q.id),
      ...shuffledVerbal.map((q) => q.id),
    ];

    const { error: linkError } = await supabase.from("daily_challenge_questions").insert(
      allQuestionIds.map((question_id, position) => ({
        challenge_id: challenge.id,
        question_id,
        position,
      }))
    );

    if (linkError) throw linkError;

    return new Response(
      JSON.stringify({
        success: true,
        date,
        challenge_id: challenge.id,
        question_count: allQuestionIds.length,
      }),
      { headers: { "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: (error as Error).message }),
      { headers: { "Content-Type": "application/json" }, status: 500 }
    );
  }
});