"use client";

import { useCallback, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

// Number of in-app page views this tab has seen (client-side navigations).
let pageViews = 0;

/** Mount once near the root: counts in-app navigations for useGoBack. */
export function useTrackNavigation() {
  const pathname = usePathname();
  useEffect(() => {
    pageViews += 1;
  }, [pathname]);
}

/**
 * Back navigation that still works when the page was opened directly (a
 * shared link, a refresh): goes back if there's in-app history, otherwise
 * replaces with `fallback`.
 */
export function useGoBack(fallback = "/") {
  const router = useRouter();
  return useCallback(() => {
    if (pageViews > 1) router.back();
    else router.replace(fallback);
  }, [router, fallback]);
}
