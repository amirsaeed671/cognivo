/**
 * Supporter Unlock (PRD §6.6 / §8).
 *
 * The mobile build sold this through RevenueCat's native SDK, which doesn't
 * run in the browser. On the web the purchase flow is switched off until a
 * web checkout (e.g. RevenueCat Web Billing or Stripe) is wired up; supporter
 * status still comes from `profiles.is_supporter`, which the
 * `revenuecat-webhook` Edge Function keeps in sync server-side.
 */
export const purchasesAvailable = false;

export type SupporterPackage = { product: { priceString: string } };

export async function getSupporterPackage(): Promise<SupporterPackage | null> {
  return null;
}

export async function getSupporterStatus(): Promise<boolean> {
  return false;
}

export async function purchaseSupporter(): Promise<boolean> {
  throw new Error("Purchases aren't available on the web yet.");
}

export async function restoreSupporter(): Promise<boolean> {
  return false;
}
