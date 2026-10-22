import type { ComponentProps } from "react";
import type { Ionicons } from "@expo/vector-icons";
import type { Category } from "@/lib/types";

/** Brand hex values for places className can't reach (icon tints, tab bar, share-card themes). Mirrors tailwind.config.js. */
export const colors = {
  brand: "#6C5CE7",
  brandLight: "#EDE9FE",
  brandDark: "#4A3AA8",
  reward: "#FFB100",
  rewardLight: "#FFF3D6",
  rewardDark: "#8A5A00",
  correct: "#2ECC71",
  correctDark: "#229954",
  incorrect: "#FF5C5C",
  incorrectDark: "#C0392B",
  surface: "#FFFBF3",
  card: "#FFFFFF",
  border: "#E4E1F5",
  ink: "#1A1B25",
  muted: "#9CA3AF",
};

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

export function categoryInfo(key: string): CategoryInfo | undefined {
  return CATEGORIES.find((c) => c.key === key);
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
