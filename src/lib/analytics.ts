import { supabase } from "./supabase";

/**
 * First-party product analytics: events land in the `events` table (write-only
 * for clients) and feed the PRD metric views in the `analytics` schema —
 * retention, daily completion rate and share rate. Fire-and-forget: tracking
 * must never block or break gameplay.
 */
export type EventName =
  | "app_open"
  | "daily_start"
  | "daily_complete"
  | "free_play_complete"
  | "sprint_complete"
  | "memory_complete"
  | "review_complete"
  | "share"
  | "challenge_sent"
  | "challenge_opened"
  | "challenge_complete"
  | "reminder_time_set"
  | "reminders_toggled"
  | "account_linked"
  | "account_signed_in"
  | "account_deleted"
  | "question_reported"
  | "stats_viewed";

export function track(name: EventName, props: Record<string, string | number | boolean | null> = {}) {
  supabase
    .rpc("track_event", { p_name: name, p_props: props })
    .then(({ error }) => {
      if (error && process.env.NODE_ENV !== "production") console.warn(`track(${name}) failed`, error.message);
    });
}
