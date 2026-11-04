import { Icon } from "./Icon";
import { colors } from "@/constants/theme";

type QuestionProgressProps = {
  currentIndex: number; // 0-based
  total: number;
  streak?: number;
  xp?: number;
};

export function QuestionProgress({ currentIndex, total, streak, xp }: QuestionProgressProps) {
  return (
    <div className="mb-4">
      <div
        className="mb-3 flex gap-1.5"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={currentIndex + 1}
        aria-label={`Question ${currentIndex + 1} of ${total}`}
      >
        {Array.from({ length: total }).map((_, i) => (
          <div key={i} className={`h-2 flex-1 rounded-full ${i <= currentIndex ? "bg-brand" : "bg-surface-border"}`} />
        ))}
      </div>

      {(streak !== undefined || xp !== undefined) && (
        <div className="flex gap-2">
          {streak !== undefined && (
            <div className="flex items-center gap-1 rounded-full bg-reward-light px-3 py-1">
              <Icon name="flame" size={14} color={colors.rewardInk} />
              <span className="text-xs font-semibold text-reward-ink">{streak} day streak</span>
            </div>
          )}
          {xp !== undefined && (
            <div className="rounded-full bg-brand-light px-3 py-1">
              <span className="text-xs font-semibold text-brand-ink">+{xp} XP</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
