/**
 * The daily challenge runs on a fixed UTC calendar (see PRD §11 — keeps the
 * leaderboard fair: everyone plays the same set in the same 24h window).
 */
export function utcToday(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

export function utcYesterday(): string {
  return utcDaysAgo(1);
}

export function utcDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

/** "Tue, Oct 21" for a YYYY-MM-DD string, rendered without timezone drift. */
export function formatChallengeDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Time remaining until the next UTC midnight, e.g. "5h 12m". */
export function timeUntilReset(now = new Date()): string {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const mins = Math.max(0, Math.floor((next - now.getTime()) / 60_000));
  const h = Math.floor(mins / 60);
  return h > 0 ? `${h}h ${mins % 60}m` : `${mins}m`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null) return "–";
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
