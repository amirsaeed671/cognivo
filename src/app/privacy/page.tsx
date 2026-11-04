import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Privacy policy" };

/** Public privacy policy — also the URL to give app stores and search engines. */
const UPDATED = "November 2026";

const SECTIONS: { title: string; body: string }[] = [
  {
    title: "What we collect",
    body:
      "• An anonymous account ID created when you first open Cognivo.\n" +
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
      "On Supabase (our database provider). Your sign-in session, difficulty levels, personal bests and " +
      "missed-question review live only in your browser's local storage.",
  },
  {
    title: "Your choices",
    body:
      "Change your username any time in Profile. Delete your account and all associated data in " +
      "Profile → Account → Delete account; deletion is immediate and permanent.",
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
    <div className="min-h-dvh bg-surface">
      <PageHeader title="Privacy policy" fallback="/profile" />
      <main className="mx-auto w-full max-w-2xl px-5 pt-4 pb-12 md:px-8">
        <p className="mb-4 text-xs text-ink/60">Last updated {UPDATED}</p>
        {SECTIONS.map((s) => (
          <section key={s.title} className="mb-5">
            <h2 className="mb-1 text-base font-bold text-ink">{s.title}</h2>
            <p className="text-sm leading-5 whitespace-pre-line text-ink/80">{s.body}</p>
          </section>
        ))}
      </main>
    </div>
  );
}
