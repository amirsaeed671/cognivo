/** @type {import('tailwindcss').Config} */

// Theme-dependent tokens are CSS variables (space-separated RGB) so dark mode
// is one palette swap at the root (see src/components/ThemeRoot.tsx) instead
// of a `dark:` variant on every element. Keep in sync with PALETTES in
// src/constants/theme.ts.
const themed = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  content: [
    "./src/app/**/*.{js,jsx,ts,tsx}",
    "./src/components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#6C5CE7", // primary — buttons, nav, progress rings
          light: themed("brand-light"), // tinted backgrounds
          ink: themed("brand-ink"), // text/icons on brand tints
          dark: "#4A3AA8", // pressed edge of brand buttons
        },
        reward: {
          DEFAULT: "#FFB100", // streaks, XP, badges — keep scarce, not everywhere
          light: themed("reward-light"),
          ink: themed("reward-ink"),
        },
        correct: {
          DEFAULT: "#2ECC71",
          dark: "#229954",
        },
        incorrect: {
          DEFAULT: "#FF5C5C",
          dark: "#C0392B",
        },
        surface: {
          DEFAULT: themed("surface"), // warm off-white / deep navy background
          card: themed("card"),
          border: themed("border"),
        },
        ink: {
          DEFAULT: themed("ink"), // primary text
        },
      },
    },
  },
  plugins: [
    // Light-mode defaults, so anything rendered outside <ThemeRoot> still resolves.
    ({ addBase }) =>
      addBase({
        ":root": {
          "--surface": "255 251 243",
          "--card": "255 255 255",
          "--border": "228 225 245",
          "--ink": "26 27 37",
          "--brand-light": "237 233 254",
          "--brand-ink": "74 58 168",
          "--reward-light": "255 243 214",
          "--reward-ink": "138 90 0",
        },
      }),
  ],
};
