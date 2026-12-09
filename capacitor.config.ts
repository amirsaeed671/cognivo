import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Native shell for Android. The app loads the live site (server.url), so web
 * changes ship with every Vercel deploy; only native changes (plugins, icons,
 * permissions) need a new APK. `capacitor/www` is a tiny offline fallback that
 * Capacitor requires as webDir.
 */
const SERVER_URL = process.env.CAPACITOR_SERVER_URL ?? "https://cognivo-pi.vercel.app";

const config: CapacitorConfig = {
  appId: "com.cognivo.app",
  appName: "Cognivo",
  webDir: "capacitor/www",
  server: {
    url: SERVER_URL,
    cleartext: SERVER_URL.startsWith("http://"),
    errorPath: "index.html",
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
