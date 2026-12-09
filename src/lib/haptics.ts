import { isNativeApp } from "./native";

/**
 * Lightweight haptic feedback. Uses the native Haptics plugin inside the
 * Android app, the Vibration API in browsers that support it (Android
 * Chrome), and silently does nothing elsewhere (iOS Safari, desktop).
 */
function vibrate(pattern: number | number[]) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {}
}

type Kind = "light" | "success" | "error";

async function nativeHaptic(kind: Kind) {
  const { Haptics, ImpactStyle, NotificationType } = await import("@capacitor/haptics");
  if (kind === "light") await Haptics.impact({ style: ImpactStyle.Light });
  else await Haptics.notification({ type: kind === "success" ? NotificationType.Success : NotificationType.Error });
}

function fire(kind: Kind, pattern: number | number[]) {
  if (isNativeApp()) nativeHaptic(kind).catch(() => vibrate(pattern));
  else vibrate(pattern);
}

export const haptics = {
  light: () => fire("light", 8),
  success: () => fire("success", 15),
  error: () => fire("error", [20, 40, 20]),
};
