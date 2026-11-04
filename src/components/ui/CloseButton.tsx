"use client";

import { Icon } from "./Icon";
import { colors } from "@/constants/theme";

export function CloseButton({ onPress, label = "Close" }: { onPress: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={label}
      className="-m-2 rounded-full p-2 transition-colors hover:bg-surface-border/60"
    >
      <Icon name="close" size={26} color={colors.ink} />
    </button>
  );
}
