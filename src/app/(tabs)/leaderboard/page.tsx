"use client";

import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { TabPage } from "@/components/ui/TabPage";
import { colors } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { useDailyChallenge, useLeaderboard } from "@/lib/queries";
import { formatDuration, timeUntilReset } from "@/lib/date";

const MEDAL_COLORS: Record<number, string> = { 1: "#FFB100", 2: "#B0B4C1", 3: "#C97D3A" };

export default function LeaderboardScreen() {
  const { userId } = useAuth();
  const leaderboard = useLeaderboard();
  const daily = useDailyChallenge();
  const rows = leaderboard.data ?? [];
  const myResult = daily.data?.result;
  const iAmListed = rows.some((r) => r.user_id === userId);

  return (
    <TabPage>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h1 className="mb-1 text-2xl font-bold text-ink md:text-3xl">Today&apos;s top 100</h1>
          <p className="text-sm text-ink/60">Resets at midnight UTC · {timeUntilReset()} left</p>
        </div>
        <button
          type="button"
          onClick={() => leaderboard.refetch()}
          disabled={leaderboard.isFetching}
          aria-label="Refresh leaderboard"
          className="rounded-full border border-surface-border bg-surface-card p-2.5 transition-colors hover:border-brand/50"
        >
          {leaderboard.isFetching ? <Spinner size={20} color={colors.brand} /> : <Icon name="refresh" size={20} color={colors.ink} />}
        </button>
      </div>

      {myResult && !iAmListed && (
        <div className="mb-3 flex items-center gap-3 rounded-2xl bg-brand-light p-4">
          <span className="font-bold text-brand-ink">#{myResult.rank}</span>
          <span className="flex-1 font-medium text-brand-ink">Your result</span>
          <span className="font-bold text-brand-ink">
            {myResult.score}/{myResult.total}
          </span>
        </div>
      )}

      {leaderboard.isLoading ? (
        <div className="mt-10 flex justify-center">
          <Spinner color={colors.brand} />
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-16 flex flex-col items-center px-6">
          <Icon name="trophy-outline" size={40} color={colors.muted} />
          <p className="mt-3 text-center text-ink/60">
            {leaderboard.isError
              ? "Couldn't load the leaderboard. Tap refresh to retry."
              : "Nobody has finished today's challenge yet. Be the first!"}
          </p>
        </div>
      ) : (
        <ol className="flex flex-col gap-2">
          {rows.map((item, index) => {
            const rank = index + 1;
            const isMe = item.user_id === userId;
            return (
              <li
                key={item.user_id}
                className={`flex items-center gap-3 rounded-2xl bg-surface-card p-4 ${
                  isMe ? "border-2 border-brand" : "border border-surface-border"
                }`}
              >
                <div className="flex w-8 justify-center">
                  {MEDAL_COLORS[rank] ? (
                    <Icon name="medal" size={20} color={MEDAL_COLORS[rank]} label={`Rank ${rank}`} />
                  ) : (
                    <span className="font-semibold text-ink/50">{rank}</span>
                  )}
                </div>
                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                  <span className="truncate font-medium text-ink">
                    {item.username}
                    {isMe ? " (you)" : ""}
                  </span>
                  {item.is_supporter && <Icon name="star" size={13} color={colors.reward} label="Supporter" />}
                </div>
                <span className="mr-2 text-xs text-ink/60">{formatDuration(item.time_taken_seconds)}</span>
                <span className="font-bold text-brand-ink">
                  {item.score}/{item.total_questions}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </TabPage>
  );
}
