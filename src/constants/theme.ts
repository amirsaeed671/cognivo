import type { ComponentProps } from "react";
import { useColorScheme } from "react-native";
import type { Ionicons } from "@expo/vector-icons";
import type { Category } from "@/lib/types";

/** Colours that look right in both light and dark mode. */
const STATIC = {
  brand: "#6C5CE7",
  brandDark: "#4A3AA8",
  reward: "#FFB100",
  correct: "#2ECC71",
  correctDark: "#229954",
  incorrect: "#FF5C5C",
  incorrectDark: "#C0392B",
  muted: "#9CA3AF",
};

/**
 * Theme-dependent colours. The tailwind tokens with the same names read these
 * through CSS variables (see tailwind.config.js and <ThemeRoot>); useColors()
 * exposes them as hex for icon tints and navigation chrome.
 */
export const PALETTES = {
  light: {
    ...STATIC,
    surface: "#FFFBF3",
    card: "#FFFFFF",
    border: "#E4E1F5",
    ink: "#1A1B25",
    brandLight: "#EDE9FE",
    brandInk: "#4A3AA8",
    rewardLight: "#FFF3D6",
    rewardInk: "#8A5A00",
  },
  dark: {
    ...STATIC,
    surface: "#14151F", // deep navy, not pure black (setup guide §2)
    card: "#1E2030",
    border: "#2E3150",
    ink: "#ECEDF5",
    brandLight: "#2A2552",
    brandInk: "#C9C2FF",
    rewardLight: "#3A2E12",
    rewardInk: "#FFD27A",
  },
};

export type Palette = typeof PALETTES.light;

/** Light palette, for module-level constants that can't use a hook. */
export const colors: Palette = PALETTES.light;

export function useColors(): Palette {
  return useColorScheme() === "dark" ? PALETTES.dark : PALETTES.light;
}

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");

function toVars(p: Palette): Record<string, string> {
  return {
    "--surface": rgb(p.surface),
    "--card": rgb(p.card),
    "--border": rgb(p.border),
    "--ink": rgb(p.ink),
    "--brand-light": rgb(p.brandLight),
    "--brand-ink": rgb(p.brandInk),
    "--reward-light": rgb(p.rewardLight),
    "--reward-ink": rgb(p.rewardInk),
  };
}

/** CSS variable values for the tailwind tokens, per scheme. */
export const THEME_VARS = { light: toVars(PALETTES.light), dark: toVars(PALETTES.dark) };

type IconName = ComponentProps<typeof Ionicons>["name"];

export type CategoryInfo = {
  key: Category;
  title: string;
  blurb: string;
  icon: IconName;
  supporterOnly: boolean;
};

export const CATEGORIES: CategoryInfo[] = [
  {
    key: "numerical",
    title: "Numerical",
    blurb: "Number series and hidden patterns",
    icon: "calculator",
    supporterOnly: false,
  },
  {
    key: "logical",
    title: "Logical",
    blurb: "Letter series, odd one out, codes",
    icon: "extension-puzzle",
    supporterOnly: false,
  },
  {
    key: "verbal",
    title: "Verbal",
    blurb: "Analogies, synonyms, word sense",
    icon: "chatbubbles",
    supporterOnly: false,
  },
  {
    key: "visual",
    title: "Visual patterns",
    blurb: "Spot the rule, pick the next tile",
    icon: "shapes",
    supporterOnly: false,
  },
  {
    key: "quantitative",
    title: "Quantitative",
    blurb: "Percentages, speed, ratios, work",
    icon: "speedometer",
    supporterOnly: true,
  },
];

/** Modes outside the category grid that still show titles and icons. */
export const MODES: CategoryInfo[] = [
  {
    key: "review",
    title: "Mistake review",
    blurb: "Questions you missed, spaced out until they stick",
    icon: "refresh-circle",
    supporterOnly: false,
  },
  {
    key: "math_sprint",
    title: "Math sprint",
    blurb: "60 seconds of mental arithmetic",
    icon: "flash",
    supporterOnly: false,
  },
  {
    key: "memory",
    title: "Memory grid",
    blurb: "Watch the sequence, then repeat it",
    icon: "grid",
    supporterOnly: false,
  },
];

export function categoryInfo(key: string): CategoryInfo | undefined {
  return [...CATEGORIES, ...MODES].find((c) => c.key === key);
}

/**
 * While true, every category and card theme is unlocked for everyone and the
 * Supporter purchase is hidden. Flip to false once the store products and
 * RevenueCat are set up to bring the paywall back.
 */
export const FREE_ACCESS = true;

/** Share-card themes. Everything except "classic" is a supporter perk. */
export const CARD_THEMES = {
  classic: { label: "Classic", bg: "#6C5CE7", edge: "#4A3AA8", text: "#FFFFFF", accent: "#FFB100" },
  sunrise: { label: "Sunrise", bg: "#FF8A3D", edge: "#C25A12", text: "#FFFFFF", accent: "#FFF3D6" },
  midnight: { label: "Midnight", bg: "#14151F", edge: "#000000", text: "#FFFFFF", accent: "#A99BFF" },
  mint: { label: "Mint", bg: "#2ECC71", edge: "#229954", text: "#0E2A1A", accent: "#FFFFFF" },
} as const;

export type CardThemeKey = keyof typeof CARD_THEMES;

/** Where the share card points people. Swap for the store listing once live. */
export const APP_LINK = "cognivo.app";
