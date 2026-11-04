"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Spinner } from "./Spinner";
import { haptics } from "@/lib/haptics";

type ButtonVariant = "primary" | "secondary" | "correct" | "incorrect";

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  type?: "button" | "submit";
};

// Tailwind classes are written out literally so the content scanner picks them all up.
const VARIANT_STYLES: Record<ButtonVariant, { container: string; text: string; spinner: string }> = {
  primary: {
    container: "bg-brand border-brand-dark hover:brightness-105",
    text: "text-white",
    spinner: "#FFFFFF",
  },
  secondary: {
    container: "bg-surface-card border-surface-border hover:bg-surface",
    text: "text-ink",
    spinner: "#9CA3AF",
  },
  correct: {
    container: "bg-correct border-correct-dark hover:brightness-105",
    text: "text-white",
    spinner: "#FFFFFF",
  },
  incorrect: {
    container: "bg-incorrect border-incorrect-dark hover:brightness-105",
    text: "text-white",
    spinner: "#FFFFFF",
  },
};

/**
 * Chunky, "juicy" button — bold border, offset bottom edge for a pressed/3D
 * look, and a small scale-down + drop on press instead of a shadow.
 */
export function Button({ label, onPress, variant = "primary", disabled, loading, icon, type = "button" }: ButtonProps) {
  const styles = VARIANT_STYLES[variant];
  const isDisabled = disabled || loading;

  return (
    <motion.button
      type={type}
      whileTap={isDisabled ? undefined : { scale: 0.96, y: 3 }}
      transition={{ duration: 0.08 }}
      onClick={() => {
        if (isDisabled) return;
        haptics.light();
        onPress();
      }}
      disabled={isDisabled}
      aria-label={label}
      aria-busy={loading || undefined}
      className={`flex w-full min-h-[60px] items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-6 py-4 transition-[filter,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${styles.container} ${isDisabled ? "opacity-50" : ""}`}
    >
      {loading ? (
        <Spinner color={styles.spinner} />
      ) : (
        <>
          {icon}
          <span className={`text-base font-semibold ${styles.text}`}>{label}</span>
        </>
      )}
    </motion.button>
  );
}
