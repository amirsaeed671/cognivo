/**
 * Web sharing: the native share sheet where the browser has one (mobile),
 * otherwise copy to the clipboard. Resolves to what happened so the UI can
 * confirm a copy; "cancelled" when the user dismissed the share sheet.
 */
export type ShareOutcome = "shared" | "copied" | "cancelled";

export async function shareText(text: string, url?: string): Promise<ShareOutcome> {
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
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
