import { forwardRef } from "react";
import { View, Text } from "react-native";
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
 * The image that gets shared (PRD §6.4). Rendered at a fixed 270×480
 * logical size and captured at 1080×1920 by ShareSheet. Styled with inline
 * styles rather than className so theme colors can come from data.
 */
export const ShareCard = forwardRef<View, { data: ShareCardData; theme: CardThemeKey }>(
  function ShareCard({ data, theme }, ref) {
    const t = CARD_THEMES[theme];
    const pct = Math.round((data.score / Math.max(1, data.total)) * 100);

    return (
      <View
        ref={ref}
        collapsable={false}
        style={{
          width: SHARE_CARD_WIDTH,
          height: SHARE_CARD_HEIGHT,
          backgroundColor: t.bg,
          borderRadius: 24,
          borderBottomWidth: 6,
          borderColor: t.edge,
          padding: 22,
          justifyContent: "space-between",
        }}
      >
        <View>
          <Text style={{ color: t.text, fontSize: 22, fontWeight: "800", letterSpacing: 0.5 }}>
            🧠 Cognivo
          </Text>
          <Text style={{ color: t.text, opacity: 0.8, fontSize: 13, marginTop: 4 }}>{data.title}</Text>
        </View>

        <View style={{ alignItems: "center" }}>
          <Text style={{ color: t.text, fontSize: 64, fontWeight: "900" }}>
            {data.score}/{data.total}
          </Text>
          <Text style={{ color: t.text, opacity: 0.85, fontSize: 14, fontWeight: "600" }}>{pct}% correct</Text>

          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, marginTop: 16 }}>
            {data.answers.map((correct, i) => (
              <Text key={i} style={{ fontSize: 22 }}>
                {correct ? "🟩" : "🟥"}
              </Text>
            ))}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Stat label="day streak" value={`🔥 ${data.streak}`} color={t.text} />
            {data.percentile !== undefined && (
              <Stat label="of players beaten" value={`${data.percentile}%`} color={t.text} />
            )}
          </View>
          <View
            style={{
              backgroundColor: t.accent,
              borderRadius: 14,
              paddingVertical: 10,
              alignItems: "center",
            }}
          >
            <Text style={{ color: theme === "midnight" ? "#14151F" : "#1A1B25", fontWeight: "800", fontSize: 13 }}>
              Beat my score → {APP_LINK}
            </Text>
          </View>
          {data.isSupporter && (
            <Text style={{ color: t.text, opacity: 0.7, fontSize: 10, textAlign: "center" }}>⭐ Supporter</Text>
          )}
        </View>
      </View>
    );
  }
);

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "rgba(255,255,255,0.16)",
        borderRadius: 14,
        paddingVertical: 8,
        alignItems: "center",
      }}
    >
      <Text style={{ color, fontSize: 18, fontWeight: "800" }}>{value}</Text>
      <Text style={{ color, opacity: 0.8, fontSize: 10 }}>{label}</Text>
    </View>
  );
}

/** Plain-text version (Wordle-style) for platforms where image sharing isn't available. */
export function shareCardText(data: ShareCardData): string {
  const grid = data.answers.map((c) => (c ? "🟩" : "🟥")).join("");
  const percentile = data.percentile !== undefined ? ` · beat ${data.percentile}% of players` : "";
  return `🧠 Cognivo — ${data.title}\n${data.score}/${data.total} ${grid}\n🔥 ${data.streak}-day streak${percentile}\nBeat my score → https://${APP_LINK}`;
}
