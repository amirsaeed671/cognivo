import type { VisualPuzzle } from "@/generators/visualPatterns";

export type Category = "numerical" | "logical" | "verbal" | "quantitative" | "visual";

export type QuestionOption = { id: string; text: string };

/** The shape every quiz screen renders — generated or authored, local or from Supabase. */
export type Question = {
  id?: string; // present for questions stored in Supabase
  category: Category;
  prompt: string;
  options: QuestionOption[];
  correct_option_id: string;
  explanation: string | null;
  visual?: VisualPuzzle; // tiles to draw for visual pattern questions
};

export type Profile = {
  id: string;
  username: string;
  avatar_url: string | null;
  streak_count: number;
  longest_streak: number;
  last_active_date: string | null;
  total_xp: number;
  is_supporter: boolean;
  card_theme: string;
};

export type DailyResult = {
  score: number;
  total: number;
  time_taken_seconds: number | null;
  percentile: number;
  rank: number;
  xp_earned?: number;
  streak?: number;
  total_xp?: number;
};

export type DailyChallenge = {
  challenge_date: string;
  challenge_id: string | null;
  questions?: (Question & { id: string })[];
  result?: DailyResult | null;
};

export type LeaderboardRow = {
  user_id: string;
  username: string;
  avatar_url: string | null;
  is_supporter: boolean;
  score: number;
  total_questions: number;
  time_taken_seconds: number | null;
};

export type FreePlayResult = {
  score: number;
  total: number;
  xp_earned: number;
  streak: number;
  total_xp: number;
};

/** One entry per answered question — drives the Wordle-style emoji grid on the share card. */
export type AnswerRecord = { questionIndex: number; optionId: string; correct: boolean };
