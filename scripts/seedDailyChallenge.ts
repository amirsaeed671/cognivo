/**
 * Seeds a day's daily challenge from your machine by calling the deployed
 * `seed-daily-challenge` Edge Function with admin rights (the function owns
 * the seeding logic, so there's one implementation to keep correct).
 * Useful for backfilling, seeding ahead of time, or forcing a re-seed.
 *
 * Add to a .env.server file (NOT .env — keep the service role key out of
 * anything that ships with the app bundle):
 *   SUPABASE_URL=https://<project-ref>.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY=<your service role or secret key>
 *
 * Run:
 *   npm run seed:daily
 *   npm run seed:daily -- --date=2026-10-22
 *   npm run seed:daily -- --date=2026-10-22 --force
 *
 * Preview the generated questions for a date without touching the database:
 *   npm run seed:daily -- --date=2026-10-22 --dry-run
 */

import { composeDailyGeneratedQuestions } from "../src/generators/dailyChallengeComposer.ts";

function parseArgs() {
  const args = process.argv.slice(2);
  const dateArg = args.find((a: string) => a.startsWith("--date="));
  const date = dateArg ? dateArg.split("=")[1] : new Date().toISOString().slice(0, 10);
  return { date, force: args.includes("--force"), dryRun: args.includes("--dry-run") };
}

async function main() {
  const { date, force, dryRun } = parseArgs();

  if (dryRun) {
    for (const q of composeDailyGeneratedQuestions(date)) {
      const answer = q.options.find((o) => o.id === q.correct_option_id)?.text;
      console.log(`[${q.category}/${q.subtype} d${q.difficulty}] ${q.prompt}`);
      console.log(`   options: ${q.options.map((o) => o.text).join(" | ")}  →  ${answer}\n`);
    }
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Add them to .env.server (see file header).");
    process.exit(1);
  }

  console.log(`Seeding daily challenge for ${date}${force ? " (force re-seed)" : ""}...`);
  const res = await fetch(`${supabaseUrl}/functions/v1/seed-daily-challenge`, {
    method: "POST",
    headers: { Authorization: `Bearer ${serviceRoleKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ date, force }),
  });
  const body = await res.json().catch(() => ({}));
  console.log(res.status, body);
  if (!res.ok) process.exit(1);
}

main().catch((err) => {
  console.error("Seeding failed:", err.message ?? err);
  process.exit(1);
});
