/** @type {import('tailwindcss').Config} */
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
          light: "#EDE9FE",
          dark: "#4A3AA8",
        },
        reward: {
          DEFAULT: "#FFB100", // streaks, XP, badges — keep scarce, not everywhere
          light: "#FFF3D6",
          dark: "#8A5A00",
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
          DEFAULT: "#FFFBF3", // warm off-white background, not stark white
          card: "#FFFFFF",
          border: "#E4E1F5",
        },
        ink: {
          DEFAULT: "#1A1B25", // primary text — soft navy-charcoal, not pure black
        },
      },
    },
  },
  plugins: [],
};
