import { track } from "./analytics";
import { shareText, type ShareOutcome } from "./share";
import type { GeneratedCategory } from "./freePlay";

/**
 * "Challenge a friend": a link that replays the exact same generated round
 * (same seed + level → same questions, see buildRound) with the sender's
 * score to beat. Opens /challenge/[category]/[seed] on this site.
 */
export type ChallengeParams = {
  category: GeneratedCategory;
  seed: string;
  level: number;
  score: number;
  total: number;
  name: string;
};

export function challengeUrl(c: ChallengeParams): string {
  const query = new URLSearchParams({ l: String(c.level), s: String(c.score), t: String(c.total), n: c.name });
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/challenge/${c.category}/${c.seed}?${query.toString()}`;
}

export async function shareChallenge(c: ChallengeParams & { title: string }): Promise<ShareOutcome> {
  const outcome = await shareText(
    `🧠 I scored ${c.score}/${c.total} on ${c.title} in Cognivo. Same 5 questions — think you can beat me?`,
    challengeUrl(c)
  );
  if (outcome !== "cancelled") track("challenge_sent", { category: c.category, score: c.score });
  return outcome;
}
