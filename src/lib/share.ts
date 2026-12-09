import { isNativeApp } from "./native";

/**
 * Sharing: the Android app's native share sheet (Capacitor Share plugin),
 * otherwise the browser's share sheet where it has one (mobile),
 * otherwise copy to the clipboard. Resolves to what happened so the UI can
 * confirm a copy; "cancelled" when the user dismissed the share sheet.
 */
export type ShareOutcome = "shared" | "copied" | "cancelled";

/** The Share plugin rejects with "Share canceled" when the sheet is dismissed. */
function isCancel(e: unknown): boolean {
  return /cancel/i.test((e as Error)?.message ?? "");
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function nativeShareImage(blob: Blob, filename: string, text: string): Promise<ShareOutcome> {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([
    import("@capacitor/filesystem"),
    import("@capacitor/share"),
  ]);
  const { uri } = await Filesystem.writeFile({
    path: filename,
    data: await blobToBase64(blob),
    directory: Directory.Cache,
  });
  try {
    await Share.share({ text, files: [uri] });
    return "shared";
  } catch (e) {
    if (isCancel(e)) return "cancelled";
    throw e;
  }
}

export async function shareText(text: string, url?: string): Promise<ShareOutcome> {
  if (isNativeApp()) {
    const { Share } = await import("@capacitor/share");
    try {
      await Share.share(url ? { text, url } : { text });
      return "shared";
    } catch (e) {
      if (isCancel(e)) return "cancelled";
      // fall through to copying
    }
  }
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share(url ? { text, url } : { text });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
      // fall through to copying
    }
  }
  await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
  return "copied";
}

/** Shares an image file where supported; returns false if the browser can't share files. */
export async function shareImage(blob: Blob, filename: string, text: string): Promise<ShareOutcome | false> {
  if (isNativeApp()) {
    try {
      return await nativeShareImage(blob, filename, text);
    } catch {
      return false;
    }
  }
  const file = new File([blob], filename, { type: blob.type || "image/png" });
  if (typeof navigator === "undefined" || !navigator.canShare?.({ files: [file] })) return false;
  try {
    await navigator.share({ files: [file], text });
    return "shared";
  } catch (e) {
    if ((e as Error).name === "AbortError") return "cancelled";
    return false;
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  // The Android WebView ignores <a download>; hand the image to the share
  // sheet instead, where "Save to device" / Files / Photos are offered.
  if (isNativeApp()) {
    void nativeShareImage(blob, filename, "").catch((e) => console.warn("Save failed", e));
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
