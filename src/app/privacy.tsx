import { ScrollView, Text, View } from "react-native";

/**
 * In-app privacy policy. The App Store / Play listing also needs it at a
 * public URL — host this same text (e.g. GitHub Pages) and keep them in sync.
 */
const UPDATED = "October 2026";

const SECTIONS: { title: string; body: string }[] = [
  {
    title: "What we collect",
    body:
      "• An anonymous account ID created when you first open the app.\n" +
      "• Your username, and your email address only if you choose to link one.\n" +
      "• Gameplay data: answers, scores, streaks, XP, time per session, and questions you report.\n" +
      "• Basic usage events (for example \"app opened\" or \"challenge completed\") to understand retention.\n" +
      "• Crash reports, without personal information, if crash reporting is enabled.",
  },
  {
    title: "What we don't do",
    body:
      "No ads, no ad tracking, no selling or sharing your data with advertisers or data brokers. " +
      "We don't access your contacts, photos or location.",
  },
  {
    title: "How it's used",
    body:
      "To run the game (daily challenges, streaks, leaderboard, stats), to improve question quality, " +
      "and to fix bugs. Your username, score and time appear on the public daily leaderboard.",
  },
  {
    title: "Where it's stored",
    body:
      "On Supabase (our database provider) and, for purchases, RevenueCat. Reminder settings, " +
      "difficulty levels and missed-question review live only on your device.",
  },
  {
    title: "Your choices",
    body:
      "Change your username any time in Profile. Turn reminders off in Profile. Delete your account and " +
      "all associated data in Profile → Account → Delete account; deletion is immediate and permanent.",
  },
  {
    title: "Children",
    body: "Cognivo isn't directed at children under 13, and we don't knowingly collect their data.",
  },
  {
    title: "Contact",
    body: "Questions or requests: privacy@cognivo.app",
  },
];

export default function PrivacyScreen() {
  return (
    <ScrollView className="flex-1 bg-surface" contentContainerClassName="px-5 pt-4 pb-12">
      <Text className="text-ink/60 text-xs mb-4">Last updated {UPDATED}</Text>
      {SECTIONS.map((s) => (
        <View key={s.title} className="mb-5">
          <Text className="text-ink text-base font-bold mb-1" accessibilityRole="header">
            {s.title}
          </Text>
          <Text className="text-ink/80 text-sm leading-5">{s.body}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
