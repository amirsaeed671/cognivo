import { forwardRef } from "react";
import { APP_LINK, CARD_THEMES, type CardThemeKey } from "@/constants/theme";

export type ShareCardData = {
  title: string; // "Daily Challenge · Tue, Oct 21" or "Logical practice"
  score: number;
  total: number;
  streak: number;
  percentile?: number;
  answers: boolean[]; // correct/incorrect per question, in order
  isSupporter?: boolean;
};

export const SHARE_CARD_WIDTH = 270;
export const SHARE_CARD_HEIGHT = 480; // 9:16 — Instagram Stories / WhatsApp status

/**
 * The image that gets shared (PRD §6.4). Rendered at a fixed 270×480 CSS-px
 * size and captured at 1080×1920 by ShareSheet. Styled inline rather than
 * with classes so theme colours come from data and the capture is exact.
 */
export const ShareCard = forwardRef<HTMLDivElement, { data: ShareCardData; theme: CardThemeKey }>(
  function ShareCard({ data, theme }, ref) {
    const t = CARD_THEMES[theme];
    const pct = Math.round((data.score / Math.max(1, data.total)) * 100);

    return (
      <div
        ref={ref}
        style={{
          width: SHARE_CARD_WIDTH,
          height: SHARE_CARD_HEIGHT,
          backgroundColor: t.bg,
          borderRadius: 24,
          borderBottom: `6px solid ${t.edge}`,
          padding: 22,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          boxSizing: "border-box",
          fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
        }}
      >
        <div>
          <div style={{ color: t.text, fontSize: 22, fontWeight: 800, letterSpacing: 0.5 }}>🧠 Cognivo</div>
          <div style={{ color: t.text, opacity: 0.8, fontSize: 13, marginTop: 4 }}>{data.title}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ color: t.text, fontSize: 64, fontWeight: 900, lineHeight: 1.1 }}>
            {data.score}/{data.total}
          </div>
          <div style={{ color: t.text, opacity: 0.85, fontSize: 14, fontWeight: 600 }}>{pct}% correct</div>

          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 6, marginTop: 16 }}>
            {data.answers.map((correct, i) => (
              <span key={i} style={{ fontSize: 22, lineHeight: 1 }}>
                {correct ? "🟩" : "🟥"}
              </span>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", gap: 8 }}>
            <Stat label="day streak" value={`🔥 ${data.streak}`} color={t.text} />
            {data.percentile !== undefined && <Stat label="of players beaten" value={`${data.percentile}%`} color={t.text} />}
          </div>
          <div style={{ backgroundColor: t.accent, borderRadius: 14, padding: "10px 0", textAlign: "center" }}>
            <span style={{ color: theme === "midnight" ? "#14151F" : "#1A1B25", fontWeight: 800, fontSize: 13 }}>
              Beat my score → {APP_LINK}
            </span>
          </div>
          {data.isSupporter && (
            <div style={{ color: t.text, opacity: 0.7, fontSize: 10, textAlign: "center" }}>⭐ Supporter</div>
          )}
        </div>
      </div>
    );
  }
);

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div
      style={{
        flex: 1,
        backgroundColor: "rgba(255,255,255,0.16)",
        borderRadius: 14,
        padding: "8px 0",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <span style={{ color, fontSize: 18, fontWeight: 800 }}>{value}</span>
      <span style={{ color, opacity: 0.8, fontSize: 10 }}>{label}</span>
    </div>
  );
}

/** Plain-text version (Wordle-style) for when image sharing isn't available. */
export function shareCardText(data: ShareCardData): string {
  const grid = data.answers.map((c) => (c ? "🟩" : "🟥")).join("");
  const percentile = data.percentile !== undefined ? ` · beat ${data.percentile}% of players` : "";
  return `🧠 Cognivo — ${data.title}\n${data.score}/${data.total} ${grid}\n🔥 ${data.streak}-day streak${percentile}\nBeat my score → https://${APP_LINK}`;
}
