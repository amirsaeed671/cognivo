/**
 * Lightweight haptic feedback for phones that support the Vibration API
 * (Android browsers). Silently does nothing elsewhere (iOS Safari, desktop).
 */
function vibrate(pattern: number | number[]) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {}
}

export const haptics = {
  light: () => vibrate(8),
  success: () => vibrate(15),
  error: () => vibrate([20, 40, 20]),
};
