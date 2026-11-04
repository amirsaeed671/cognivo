"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/Icon";
import { colors } from "@/constants/theme";

const TABS: { href: string; title: string; icon: IconName }[] = [
  { href: "/", title: "Home", icon: "home" },
  { href: "/play", title: "Play", icon: "game-controller" },
  { href: "/leaderboard", title: "Leaderboard", icon: "trophy" },
  { href: "/profile", title: "Profile", icon: "person" },
];

/**
 * Main navigation: a bottom tab bar on phones, a sidebar on tablets and
 * desktops. Focused flows (quizzes, games) live outside this group so they
 * get the whole screen.
 */
export default function TabsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <div className="min-h-dvh bg-surface md:flex">
      <nav
        aria-label="Main"
        className="pt-safe sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-1 border-r border-surface-border bg-surface-card px-3 py-6 md:flex lg:w-64"
      >
        <Link href="/" className="mb-6 flex items-center gap-2 px-3 text-xl font-extrabold text-ink">
          <span aria-hidden>🧠</span> Cognivo
        </Link>
        {TABS.map((tab) => {
          const active = isActive(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-2xl px-3 py-3 font-semibold transition-colors ${
                active ? "bg-brand-light text-brand-ink" : "text-ink/70 hover:bg-surface"
              }`}
            >
              <Icon name={tab.icon} size={22} color={active ? colors.brand : colors.muted} />
              {tab.title}
            </Link>
          );
        })}
        <p className="mt-auto px-3 text-xs text-ink/40">Made for brains, not feeds.</p>
      </nav>

      <div className="min-w-0 flex-1 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</div>

      <nav
        aria-label="Main"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-surface-border bg-surface-card/95 backdrop-blur md:hidden"
      >
        <div className="mx-auto flex max-w-xl">
          {TABS.map((tab) => {
            const active = isActive(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className="flex h-16 flex-1 flex-col items-center justify-center gap-0.5"
              >
                <Icon name={tab.icon} size={24} color={active ? colors.brand : colors.muted} />
                <span className={`text-[11px] font-medium ${active ? "text-brand" : "text-ink/50"}`}>{tab.title}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
