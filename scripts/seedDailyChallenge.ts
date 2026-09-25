/**
 * Local script version of the daily challenge seeder — same logic as
 * supabase/functions/seed-daily-challenge/index.ts, but runnable directly
 * from your machine with Node instead of needing the function deployed.
 * Useful for local testing, backfilling missed days, or seeding ahead of
 * time before you set up the scheduled Edge Function.
 *
 * Setup:
 *   npm install --save-dev @supabase/supabase-js tsx dotenv
 *
 * Add to a .env.server file (NOT .env — keep the service role key out of
 * anything that ships with the app bundle):
 *   SUPABASE_URL=https://<project-ref>.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY=<your service role or secret key>
 *
 * Run:
 *   npx tsx scripts/seedDailyChallenge.ts
 *   npx tsx scripts/seedDailyChallenge.ts --date=2026-09-25
 *   npx tsx scripts/seedDailyChallenge.ts --date=2026-09-25 --force
 *
 * Add a convenience script to package.json if you like:
 *   "seed:daily": "tsx scripts/seedDailyChallenge.ts"
 */

import { createClient } from "@supabase/supabase-js";
import "dotenv/config";
import { composeDailyGeneratedQuestions } from "../src/generators/dailyChallengeComposer";

function parseArgs() {
  const args = process.argv.slice(2);
  const dateArg = args.find((a) => a.startsWith("--date="));
  const date = dateArg ? dateArg.split("=")[1] : new Date().toISOString().slice(0, 10);
  const force = args.includes("--force");
  return { date, force };
}

async function main() {
  const { date, force } = parseArgs();

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Add them to .env.server (see file header)."
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  console.log(`Seeding daily challenge for ${date}${force ? " (force re-seed)" : ""}...`);

  // 1. Skip if already seeded, unless --force.
  const { data: existing } = await supabase
    .from("daily_challenges")
    .select("id")
    .eq("challenge_date", date)
    .maybeSingle();

  if (existing && !force) {
    console.log(`Already seeded (challenge_id: ${existing.id}). Pass --force to re-seed.`);
    return;
  }

  // 2. Generate numerical + logical questions.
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
  console.log(`Inserted ${insertedGenerated?.length ?? 0} generated questions.`);

  // 3. Pull authored verbal questions.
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

  // 4. Create the daily_challenges row.
  const { data: challenge, error: challengeError } = await supabase
    .from("daily_challenges")
    .upsert({ challenge_date: date }, { onConflict: "challenge_date" })
    .select("id")
    .single();

  if (challengeError) throw challengeError;

  if (existing && force) {
    await supabase.from("daily_challenge_questions").delete().eq("challenge_id", challenge.id);
  }

  // 5. Link questions to the challenge.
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

  console.log(
    `Done. Challenge ${challenge.id} for ${date} has ${allQuestionIds.length} questions.`
  );
}

main().catch((err) => {
  console.error("Seeding failed:", err.message ?? err);
  process.exit(1);
});