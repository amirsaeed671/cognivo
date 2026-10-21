// Supabase Edge Function: revenuecat-webhook
//
// Keeps profiles.is_supporter in sync with the RevenueCat `supporter`
// entitlement, so the leaderboard badge reflects real purchases and clients
// can't grant it to themselves (they can't update that column under RLS).
//
// Setup:
//   supabase functions deploy revenuecat-webhook --no-verify-jwt
//   supabase secrets set REVENUECAT_WEBHOOK_AUTH=<long random string>
// Then in RevenueCat → Integrations → Webhooks:
//   URL:                  https://<project-ref>.supabase.co/functions/v1/revenuecat-webhook
//   Authorization header: Bearer <same random string>
//
// The app configures RevenueCat with appUserID = Supabase user id, so
// event.app_user_id maps straight onto profiles.id.

import { createClient } from "npm:@supabase/supabase-js@2";

const ENTITLEMENT = "supporter";

const GRANT_EVENTS = new Set([
  "INITIAL_PURCHASE",
  "NON_RENEWING_PURCHASE",
  "RENEWAL",
  "UNCANCELLATION",
  "PRODUCT_CHANGE",
]);
const REVOKE_EVENTS = new Set(["EXPIRATION"]);

type RevenueCatEvent = {
  type: string;
  app_user_id?: string;
  entitlement_ids?: string[] | null;
  cancel_reason?: string;
  transferred_from?: string[];
  transferred_to?: string[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  const expected = Deno.env.get("REVENUECAT_WEBHOOK_AUTH");
  if (!expected || req.headers.get("Authorization") !== `Bearer ${expected}`) {
    return new Response("unauthorized", { status: 401 });
  }

  const { event } = (await req.json().catch(() => ({}))) as { event?: RevenueCatEvent };
  if (!event) return new Response("bad request", { status: 400 });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const setSupporter = async (userIds: string[], value: boolean) => {
    const ids = userIds.filter((id) => UUID.test(id));
    if (ids.length === 0) return;
    const { error } = await supabase.from("profiles").update({ is_supporter: value }).in("id", ids);
    if (error) throw error;
  };

  try {
    const concernsSupporter = !event.entitlement_ids || event.entitlement_ids.includes(ENTITLEMENT);

    if (event.type === "TRANSFER") {
      // Purchase moved between app users (e.g. restore on a new install).
      await setSupporter(event.transferred_from ?? [], false);
      await setSupporter(event.transferred_to ?? [], true);
    } else if (concernsSupporter && event.app_user_id) {
      if (GRANT_EVENTS.has(event.type)) {
        await setSupporter([event.app_user_id], true);
      } else if (REVOKE_EVENTS.has(event.type)) {
        await setSupporter([event.app_user_id], false);
      } else if (event.type === "CANCELLATION" && event.cancel_reason === "CUSTOMER_SUPPORT") {
        // Refund of a one-time purchase.
        await setSupporter([event.app_user_id], false);
      }
    }
    return new Response("ok");
  } catch (error) {
    return new Response((error as Error).message, { status: 500 });
  }
});
