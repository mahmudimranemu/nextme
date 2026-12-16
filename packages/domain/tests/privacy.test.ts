import { describe, expect, it } from 'vitest';
import {
  buildDataExport,
  normalizeConsents,
  sanitizeAnalyticsProps,
} from '../src/index.js';

describe('privacy (I4)', () => {
  it('consent defaults: analytics off, photos deleted', () => {
    expect(normalizeConsents(null)).toEqual({
      healthData: true,
      personalisedSuggestions: true,
      analytics: false,
      keepFoodPhotos: false,
    });
    expect(normalizeConsents({ analytics: true }).analytics).toBe(true);
  });
  it('export shape carries all user tables', () => {
    const out = buildDataExport({
      exportedAt: '2027-01-15T00:00:00.000Z',
      profile: { name: 'Sam' },
      plan: { dailyKcal: 1900 },
      days: [],
      foodLogs: [{ id: '1' }],
      weighIns: [],
      favourites: [],
      entitlement: { premium: false },
    });
    expect(out.app).toBe('Shapeward');
    expect(out.foodLogs).toHaveLength(1);
  });
  it('analytics sanitizer strips health/food/photo fields', () => {
    expect(
      sanitizeAnalyticsProps({
        screen: 'today',
        weightKg: 84,
        foodText: 'wrap',
        photoUri: 'file://x',
        streak: 7,
      }),
    ).toEqual({ screen: 'today', streak: 7 });
  });
});
