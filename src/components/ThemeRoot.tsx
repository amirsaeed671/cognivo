import type { ReactNode } from "react";
import { View, useColorScheme } from "react-native";
import { vars } from "nativewind";
import { THEME_VARS } from "@/constants/theme";

const themes = {
  light: vars(THEME_VARS.light),
  dark: vars(THEME_VARS.dark),
};

/** Applies the light/dark palette as CSS variables for every className below it. */
export function ThemeRoot({ children }: { children: ReactNode }) {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  return <View style={[{ flex: 1 }, themes[scheme]]}>{children}</View>;
}
