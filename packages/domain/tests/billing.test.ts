import { describe, expect, it } from 'vitest';
import { entitlementFromWebhook, planLabel } from '../src/index.js';

const payload = (type: string, extra: Record<string, unknown> = {}) => ({
  event: {
    type,
    app_user_id: 'user-1',
    product_id: 'shapeward_premium_yearly',
    expiration_at_ms: Date.UTC(2028, 0, 4),
    period_type: 'TRIAL',
    ...extra,
  },
});

describe('RevenueCat webhook -> entitlement (M7)', () => {
  it('initial purchase grants premium with trial flag', () => {
    expect(entitlementFromWebhook(payload('INITIAL_PURCHASE'))).toEqual({
      userId: 'user-1',
      premium: true,
      productId: 'shapeward_premium_yearly',
      expiresAt: '2028-01-04T00:00:00.000Z',
      inTrial: true,
    });
  });
  it('expiration revokes; cancellation keeps access (no update)', () => {
    expect(entitlementFromWebhook(payload('EXPIRATION'))?.premium).toBe(false);
    expect(entitlementFromWebhook(payload('CANCELLATION'))).toBeNull();
    expect(entitlementFromWebhook(payload('TEST'))).toBeNull();
    expect(entitlementFromWebhook(null)).toBeNull();
    expect(entitlementFromWebhook({ event: { type: 'RENEWAL' } })).toBeNull();
  });
  it('plan labels', () => {
    expect(planLabel('shapeward_premium_monthly')).toContain('Monthly');
    expect(planLabel(null)).toBe('Shapeward Premium');
  });
});
