import { Capacitor } from "@capacitor/core";

/**
 * True inside the Capacitor Android app (the native shell that loads this
 * site), false in a normal browser. Native plugins are imported lazily behind
 * this check so the web bundle only pays for them when they're used.
 */
export function isNativeApp(): boolean {
  return typeof window !== "undefined" && Capacitor.isNativePlatform();
}
