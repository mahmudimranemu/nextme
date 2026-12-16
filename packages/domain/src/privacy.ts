// M9 privacy pure logic (I4): consent defaults + export shape.
// Health data consent is explicit; analytics never includes weight, health
// flags, food text or photos (spec §13).

export interface Consents {
  healthData: boolean;
  personalisedSuggestions: boolean;
  analytics: boolean;
  keepFoodPhotos: boolean; // default false: analysed then deleted
}

export const DEFAULT_CONSENTS: Consents = {
  healthData: true, // captured explicitly in onboarding B10
  personalisedSuggestions: true,
  analytics: false,
  keepFoodPhotos: false,
};

export function normalizeConsents(raw: unknown): Consents {
  const record = (raw ?? {}) as Record<string, unknown>;
  return {
    healthData: record.healthData !== false,
    personalisedSuggestions: record.personalisedSuggestions !== false,
    analytics: record.analytics === true,
    keepFoodPhotos: record.keepFoodPhotos === true,
  };
}

export interface DataExport {
  exportedAt: string;
  app: 'Shapeward';
  profile: unknown;
  plan: unknown;
  days: unknown[];
  foodLogs: unknown[];
  weighIns: unknown[];
  favourites: unknown[];
  entitlement: unknown;
}

export function buildDataExport(input: {
  exportedAt: string;
  profile: unknown;
  plan: unknown;
  days: unknown[];
  foodLogs: unknown[];
  weighIns: unknown[];
  favourites: unknown[];
  entitlement: unknown;
}): DataExport {
  return { app: 'Shapeward', ...input };
}

/** Strip anything that must never leave in analytics payloads. */
export function sanitizeAnalyticsProps(
  props: Record<string, unknown>,
): Record<string, string | number | boolean> {
  const blocked = /weight|bmi|health|food|photo|email|name|kcal|calorie/i;
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(props)) {
    if (blocked.test(key)) continue;
    if (['string', 'number', 'boolean'].includes(typeof value)) {
      out[key] = value as string | number | boolean;
    }
  }
  return out;
}
