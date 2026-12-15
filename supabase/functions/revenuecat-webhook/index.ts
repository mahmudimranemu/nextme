// RevenueCat webhook -> entitlements (spec §10.2, M7).
// Auth: shared secret header set in RevenueCat dashboard, stored as Edge
// Function secret REVENUECAT_WEBHOOK_SECRET. Mapping mirrors
// packages/domain/src/billing.ts entitlementFromWebhook (tested there).
import { corsHeaders, json, serviceClient } from '../_shared/ai.ts';

const GRANT = new Set(['INITIAL_PURCHASE', 'RENEWAL', 'PRODUCT_CHANGE', 'UNCANCELLATION', 'NON_RENEWING_PURCHASE']);
const REVOKE = new Set(['EXPIRATION', 'BILLING_ISSUE']);

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const secret = Deno.env.get('REVENUECAT_WEBHOOK_SECRET');
  if (secret && req.headers.get('Authorization') !== `Bearer ${secret}`) {
    return json({ error: 'UNAUTHORIZED' }, 401);
  }
  const payload = await req.json().catch(() => null);
  const event = payload?.event;
  if (!event?.type || !event?.app_user_id) return json({ ok: true, ignored: true });
  const grant = GRANT.has(event.type);
  const revoke = REVOKE.has(event.type);
  if (!grant && !revoke) return json({ ok: true, ignored: event.type });
  const { error } = await serviceClient().from('entitlements').upsert(
    {
      user_id: event.app_user_id,
      premium: grant,
      product_id: event.product_id ?? null,
      store: event.store === 'APP_STORE' ? 'app_store' : 'play',
      expires_at: event.expiration_at_ms
        ? new Date(event.expiration_at_ms).toISOString()
        : null,
      in_trial: grant && event.period_type === 'TRIAL',
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) return json({ error: 'DB_ERROR' }, 500);
  return json({ ok: true });
});
