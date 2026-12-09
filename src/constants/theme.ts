import type { IconName } from "@/components/ui/Icon";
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
 * Theme-dependent colours. The values live as CSS variables in
 * src/app/globals.css (swapped by `prefers-color-scheme`), so these resolve
 * to the right shade in light and dark mode without any JavaScript. Use them
 * for icon tints and inline styles; use the tailwind tokens for classes.
 */
export const PALETTE = {
  ...STATIC,
  surface: "var(--surface)",
  card: "var(--card)",
  border: "var(--border)",
  ink: "var(--ink)",
  brandLight: "var(--brand-light)",
  brandInk: "var(--brand-ink)",
  rewardLight: "var(--reward-light)",
  rewardInk: "var(--reward-ink)",
};

export type Palette = typeof PALETTE;

/** Static palette, for module-level constants. */
export const colors: Palette = PALETTE;

export function useColors(): Palette {
  return PALETTE;
}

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
 * Supporter purchase is hidden. Flip to false once a web checkout is set up
 * to bring the paywall back.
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

/** Where the share card points people. */
export const APP_LINK = "cognivo-pi.vercel.app";
