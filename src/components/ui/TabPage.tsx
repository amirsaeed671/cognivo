import type { ReactNode } from "react";

/** Content column for the tab screens. */
export function TabPage({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <main className={`pt-safe mx-auto w-full max-w-2xl px-5 pt-6 pb-10 md:px-8 md:pt-10 ${className}`}>{children}</main>;
}
