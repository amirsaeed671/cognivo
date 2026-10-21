import { Platform } from "react-native";
import Purchases, { type CustomerInfo, type PurchasesPackage } from "react-native-purchases";

/**
 * Supporter Unlock (PRD §6.6 / §8) via RevenueCat.
 *
 * Setup:
 *  1. Create a non-consumable product (e.g. `cognivo_supporter`) in App Store
 *     Connect / Play Console and attach it to an entitlement named
 *     `supporter` in RevenueCat, inside the current offering.
 *  2. Put the public SDK keys in .env:
 *       EXPO_PUBLIC_REVENUECAT_IOS_KEY=appl_...
 *       EXPO_PUBLIC_REVENUECAT_ANDROID_KEY=goog_...
 *  3. Point a RevenueCat webhook at the `revenuecat-webhook` Edge Function so
 *     `profiles.is_supporter` (leaderboard badge) stays in sync server-side.
 *
 * Real purchases need a development build; in Expo Go RevenueCat runs in its
 * preview mode.
 */
export const SUPPORTER_ENTITLEMENT = "supporter";

const apiKey = Platform.select({
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
  default: undefined,
});

export const purchasesAvailable = Boolean(apiKey);

let configuredFor: string | null = null;

/** Configure once per user; app user ID = Supabase user id so the webhook can find the profile. */
export async function configurePurchases(userId: string): Promise<void> {
  if (!apiKey || configuredFor === userId) return;
  if (configuredFor === null) {
    Purchases.configure({ apiKey, appUserID: userId });
  } else {
    await Purchases.logIn(userId);
  }
  configuredFor = userId;
}

export function hasSupporterEntitlement(info: CustomerInfo): boolean {
  return Boolean(info.entitlements.active[SUPPORTER_ENTITLEMENT]);
}

export async function getSupporterPackage(): Promise<PurchasesPackage | null> {
  if (!configuredFor) return null;
  const offerings = await Purchases.getOfferings();
  return offerings.current?.availablePackages[0] ?? null;
}

export async function getSupporterStatus(): Promise<boolean> {
  if (!configuredFor) return false;
  return hasSupporterEntitlement(await Purchases.getCustomerInfo());
}

/** Resolves true on success, false if the user cancelled; throws on real errors. */
export async function purchaseSupporter(pkg: PurchasesPackage): Promise<boolean> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return hasSupporterEntitlement(customerInfo);
  } catch (e) {
    const err = e as { code?: string; userCancelled?: boolean };
    if (err.userCancelled || err.code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) {
      return false;
    }
    throw e;
  }
}

export async function restoreSupporter(): Promise<boolean> {
  return hasSupporterEntitlement(await Purchases.restorePurchases());
}
