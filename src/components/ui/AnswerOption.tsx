import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { MotiView } from "moti";
import { Feather } from "@expo/vector-icons";

export type OptionState = "idle" | "selected" | "correct" | "incorrect" | "reveal-correct";

type AnswerOptionProps = {
  text: string;
  index: number; // used to stagger the entrance animation
  state: OptionState;
  onPress: () => void;
  disabled?: boolean;
  visual?: ReactNode; // drawn before the label, for visual pattern questions
};

const STATE_STYLES: Record<OptionState, { container: string; text: string }> = {
  idle: { container: "bg-surface-card border-surface-border", text: "text-ink" },
  selected: { container: "bg-brand-light border-brand", text: "text-brand-ink" },
  correct: { container: "bg-correct border-correct-dark", text: "text-white" },
  incorrect: { container: "bg-incorrect border-incorrect-dark", text: "text-white" },
  "reveal-correct": { container: "bg-correct/10 border-correct", text: "text-correct-dark" },
};

/**
 * A single quiz answer choice. Two animation layers:
 *  - outer MotiView: one-time entrance (pop + slide up), staggered by `index`
 *  - inner MotiView: keyed by `state`, so it remounts and re-plays a small
 *    "pulse" animation whenever the state changes (idle → correct/incorrect)
 */
export function AnswerOption({ text, index, state, onPress, disabled, visual }: AnswerOptionProps) {
  const styles = STATE_STYLES[state];
  const isDimmed = disabled && state === "idle";
  const showCheck = state === "correct" || state === "reveal-correct";
  const showCross = state === "incorrect";

  return (
    <MotiView
      from={{ opacity: 0, translateY: 12 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ type: "timing", duration: 250, delay: index * 70 }}
    >
      <MotiView
        key={state}
        from={{ scale: state === "idle" ? 1 : 1.05 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", damping: 10 }}
      >
        <Pressable
          onPress={onPress}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`Answer ${text}${state === "correct" || state === "reveal-correct" ? ", correct answer" : state === "incorrect" ? ", wrong" : ""}`}
          accessibilityState={{ disabled: Boolean(disabled), selected: state !== "idle" }}
          className={`flex-row items-center justify-between rounded-2xl border-2 border-b-4 px-4 py-3.5 ${styles.container} ${isDimmed ? "opacity-50" : ""}`}
        >
          {visual ? <View className="mr-3">{visual}</View> : null}
          <Text className={`flex-1 text-base font-medium ${styles.text}`}>{text}</Text>
          {showCheck && (
            <View className="ml-2">
              <Feather name="check" size={20} color={state === "correct" ? "#FFFFFF" : "#229954"} />
            </View>
          )}
          {showCross && (
            <View className="ml-2">
              <Feather name="x" size={20} color="#FFFFFF" />
            </View>
          )}
        </Pressable>
      </MotiView>
    </MotiView>
  );
}