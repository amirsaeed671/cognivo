import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useProfile, queryKeys } from "./queries";
import { useUserId } from "./auth";
import { FREE_ACCESS } from "@/constants/theme";
import {
  configurePurchases,
  getSupporterPackage,
  getSupporterStatus,
  purchaseSupporter,
  purchasesAvailable,
  restoreSupporter,
} from "./purchases";

const entitlementKey = (userId: string) => ["supporter-entitlement", userId] as const;

/**
 * Supporter if either the server says so (set by the RevenueCat webhook —
 * what the leaderboard badge uses) or the device's RevenueCat entitlement is
 * active (instant unlock right after purchase, before the webhook lands).
 */
export function useIsSupporter(): boolean {
  const userId = useUserId();
  const { data: profile } = useProfile();
  const { data: entitled } = useQuery({
    queryKey: entitlementKey(userId),
    enabled: purchasesAvailable,
    queryFn: async () => {
      await configurePurchases(userId);
      return getSupporterStatus();
    },
  });
  return Boolean(profile?.is_supporter || entitled);
}

/** Whether supporter-only content (categories, card themes) is unlocked. */
export function useHasFullAccess(): boolean {
  const isSupporter = useIsSupporter();
  return FREE_ACCESS || isSupporter;
}

export function useSupporterPackage() {
  const userId = useUserId();
  return useQuery({
    queryKey: ["supporter-package", userId],
    enabled: purchasesAvailable,
    queryFn: async () => {
      await configurePurchases(userId);
      return getSupporterPackage();
    },
  });
}

export function useBuySupporter() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (mode: "purchase" | "restore") => {
      await configurePurchases(userId);
      if (mode === "restore") return restoreSupporter();
      const pkg = await getSupporterPackage();
      if (!pkg) throw new Error("The Supporter unlock isn't available in this store yet.");
      return purchaseSupporter(pkg);
    },
    onSuccess: (unlocked) => {
      if (unlocked) queryClient.setQueryData(entitlementKey(userId), true);
      queryClient.invalidateQueries({ queryKey: queryKeys.profile(userId) });
    },
  });
}
