import { Share } from "react-native";
import * as Linking from "expo-linking";
import { track } from "./analytics";
import type { GeneratedCategory } from "./freePlay";

/**
 * "Challenge a friend": a link that replays the exact same generated round
 * (same seed + level → same questions, see buildRound) with the sender's
 * score to beat. Opens /challenge/[category]/[seed] via the cognivo:// scheme.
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
  return Linking.createURL(`/challenge/${c.category}/${c.seed}`, {
    queryParams: { l: String(c.level), s: String(c.score), t: String(c.total), n: c.name },
  });
}

export async function shareChallenge(c: ChallengeParams & { title: string }) {
  const url = challengeUrl(c);
  await Share.share({
    message: `🧠 I scored ${c.score}/${c.total} on ${c.title} in Cognivo. Same 5 questions — think you can beat me?\n${url}`,
  });
  track("challenge_sent", { category: c.category, score: c.score });
}
