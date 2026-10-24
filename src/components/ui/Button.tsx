import { useState, type ReactNode } from "react";
import { Pressable, Text, ActivityIndicator } from "react-native";
import { MotiView } from "moti";
import * as Haptics from "expo-haptics";

type ButtonVariant = "primary" | "secondary" | "correct" | "incorrect";

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
};

// Tailwind classes are written out literally (not built from string
// interpolation of arbitrary parts) so NativeWind's static content scanner
// can pick them all up — see tailwind.config.js content globs.
const VARIANT_STYLES: Record<ButtonVariant, { container: string; text: string; spinner: string }> = {
  primary: {
    container: "bg-brand border-brand-dark",
    text: "text-white",
    spinner: "white",
  },
  secondary: {
    container: "bg-surface-card border-surface-border",
    text: "text-ink",
    spinner: "#9CA3AF",
  },
  correct: {
    container: "bg-correct border-correct-dark",
    text: "text-white",
    spinner: "white",
  },
  incorrect: {
    container: "bg-incorrect border-incorrect-dark",
    text: "text-white",
    spinner: "white",
  },
};

/**
 * Chunky, "juicy" button — bold border, offset bottom edge for a
 * pressed/3D look, and a small scale-down + drop on press instead of a
 * shadow. See setup guide Section 3a for the design principle behind this.
 */
export function Button({ label, onPress, variant = "primary", disabled, loading, icon }: ButtonProps) {
  const [pressed, setPressed] = useState(false);
  const styles = VARIANT_STYLES[variant];
  const isDisabled = disabled || loading;

  const handlePress = () => {
    if (isDisabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  return (
    <MotiView
      animate={{ scale: pressed ? 0.96 : 1, translateY: pressed ? 3 : 0 }}
      transition={{ type: "timing", duration: 80 }}
    >
      <Pressable
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onPress={handlePress}
        disabled={isDisabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: Boolean(isDisabled), busy: Boolean(loading) }}
        className={`flex-row items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-6 py-4 ${styles.container} ${isDisabled ? "opacity-50" : ""}`}
      >
        {loading ? (
          <ActivityIndicator color={styles.spinner} />
        ) : (
          <>
            {icon}
            <Text className={`text-base font-semibold ${styles.text}`}>{label}</Text>
          </>
        )}
      </Pressable>
    </MotiView>
  );
}