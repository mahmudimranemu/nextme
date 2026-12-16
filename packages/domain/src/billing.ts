// M7 billing pure logic: product IDs, RevenueCat webhook -> entitlement.
// Prices always come from store offerings, never hard-coded in the app.

export const PRODUCT_YEARLY = 'shapeward_premium_yearly';
export const PRODUCT_MONTHLY = 'shapeward_premium_monthly';
export const ENTITLEMENT_ID = 'premium';

export interface EntitlementUpdate {
  userId: string;
  premium: boolean;
  productId: string | null;
  expiresAt: string | null;
  inTrial: boolean;
}

const GRANT_EVENTS = new Set([
  'INITIAL_PURCHASE',
  'RENEWAL',
  'PRODUCT_CHANGE',
  'UNCANCELLATION',
  'NON_RENEWING_PURCHASE',
]);
const REVOKE_EVENTS = new Set(['EXPIRATION', 'BILLING_ISSUE']);

/** Map a RevenueCat webhook payload to an entitlements-table update. */
export function entitlementFromWebhook(payload: unknown): EntitlementUpdate | null {
  if (!payload || typeof payload !== 'object') return null;
  const event = (payload as Record<string, unknown>).event as
    | Record<string, unknown>
    | undefined;
  if (!event || typeof event.type !== 'string') return null;
  const userId =
    typeof event.app_user_id === 'string' ? event.app_user_id : null;
  if (!userId) return null;
  const productId =
    typeof event.product_id === 'string' ? event.product_id : null;
  const expiresMs =
    typeof event.expiration_at_ms === 'number' ? event.expiration_at_ms : null;
  const expiresAt = expiresMs ? new Date(expiresMs).toISOString() : null;
  const inTrial = event.period_type === 'TRIAL';
  if (GRANT_EVENTS.has(event.type)) {
    return { userId, premium: true, productId, expiresAt, inTrial };
  }
  if (REVOKE_EVENTS.has(event.type)) {
    return { userId, premium: false, productId, expiresAt, inTrial: false };
  }
  // CANCELLATION keeps access until expiry; TEST/other events: no change.
  return null;
}

export function planLabel(productId: string | null): string {
  if (productId === PRODUCT_YEARLY) return 'Shapeward Premium · Yearly';
  if (productId === PRODUCT_MONTHLY) return 'Shapeward Premium · Monthly';
  return 'Shapeward Premium';
}
