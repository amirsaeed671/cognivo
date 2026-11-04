"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toBlob } from "html-to-image";

import { ShareCard, SHARE_CARD_WIDTH, shareCardText, type ShareCardData } from "./ShareCard";
import { Button } from "./ui/Button";
import { CloseButton } from "./ui/CloseButton";
import { useDialog } from "./ui/Dialog";
import { Icon } from "./ui/Icon";
import { CARD_THEMES, colors, type CardThemeKey } from "@/constants/theme";
import { useUpdateProfile } from "@/lib/queries";
import { useHasFullAccess } from "@/lib/supporter";
import { track } from "@/lib/analytics";
import { downloadBlob, shareImage, shareText } from "@/lib/share";

type ShareSheetProps = {
  visible: boolean;
  onClose: () => void;
  data: ShareCardData;
  theme: CardThemeKey;
  isSupporter: boolean;
};

const FILENAME = "cognivo-result.png";

/**
 * Preview of the share card with a theme picker (non-classic themes are a
 * supporter perk), then capture → Web Share sheet with the image. Falls back
 * to sharing / copying the Wordle-style text where file sharing isn't
 * available (most desktop browsers), and always offers a PNG download.
 */
export function ShareSheet({ visible, onClose, data, theme: initialTheme, isSupporter }: ShareSheetProps) {
  const dialog = useDialog();
  const cardRef = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState<CardThemeKey>(initialTheme);
  const [busy, setBusy] = useState<"share" | "download" | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const updateProfile = useUpdateProfile();
  const themesUnlocked = useHasFullAccess() || isSupporter;

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, onClose]);

  const pickTheme = (key: CardThemeKey) => {
    if (key !== "classic" && !themesUnlocked) {
      dialog.show({ title: "Supporter theme", message: "Unlock all card themes with Supporter on your Profile tab." });
      return;
    }
    setTheme(key);
    updateProfile.mutate({ card_theme: key });
  };

  const capture = async (): Promise<Blob | null> => {
    if (!cardRef.current) return null;
    // 270 CSS px × 4 = 1080 × 1920 PNG.
    return toBlob(cardRef.current, { pixelRatio: 1080 / SHARE_CARD_WIDTH, cacheBust: true });
  };

  const share = async () => {
    setBusy("share");
    setNote(null);
    try {
      const blob = await capture().catch(() => null);
      const text = shareCardText(data);
      const imageOutcome = blob ? await shareImage(blob, FILENAME, text) : false;
      if (imageOutcome) {
        if (imageOutcome === "shared") track("share", { kind: "image", title: data.title });
        return;
      }
      const outcome = await shareText(text);
      if (outcome !== "cancelled") track("share", { kind: "text", title: data.title });
      if (outcome === "copied") setNote("Result copied — paste it anywhere.");
    } catch (e) {
      console.warn("Share failed", e);
      setNote("Couldn't share from this browser. Try downloading the image instead.");
    } finally {
      setBusy(null);
    }
  };

  const download = async () => {
    setBusy("download");
    try {
      const blob = await capture();
      if (blob) {
        downloadBlob(blob, FILENAME);
        track("share", { kind: "download", title: data.title });
      }
    } catch (e) {
      console.warn("Download failed", e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="share-sheet"
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-title"
            className="pb-safe flex max-h-dvh w-full flex-col overflow-y-auto rounded-t-3xl bg-surface sm:max-w-md sm:rounded-3xl"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <h2 id="share-title" className="text-lg font-bold text-ink">
                Share your result
              </h2>
              <CloseButton onPress={onClose} />
            </div>

            <div className="flex justify-center py-3">
              <ShareCard ref={cardRef} data={data} theme={theme} />
            </div>

            <div className="mb-4 flex justify-center gap-3" role="radiogroup" aria-label="Card theme">
              {(Object.keys(CARD_THEMES) as CardThemeKey[]).map((key) => {
                const locked = key !== "classic" && !themesUnlocked;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={theme === key}
                    onClick={() => pickTheme(key)}
                    aria-label={`${CARD_THEMES[key].label} theme${locked ? " (supporter)" : ""}`}
                    className={`flex h-11 w-11 items-center justify-center rounded-full border-4 ${
                      theme === key ? "border-ink" : "border-surface-border"
                    }`}
                    style={{ backgroundColor: CARD_THEMES[key].bg }}
                  >
                    {locked && <Icon name="lock-closed" size={14} color="#FFFFFF" />}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-3 px-5 pb-5">
              <Button
                label="Share"
                onPress={share}
                loading={busy === "share"}
                disabled={busy !== null}
                icon={<Icon name="share-social" size={18} color="#FFFFFF" />}
              />
              <Button
                label="Download image"
                variant="secondary"
                onPress={download}
                loading={busy === "download"}
                disabled={busy !== null}
                icon={<Icon name="arrow-up" size={18} color={colors.ink} style={{ transform: "rotate(180deg)" }} />}
              />
              {note && (
                <p className="text-center text-sm text-ink/60" aria-live="polite">
                  {note}
                </p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
