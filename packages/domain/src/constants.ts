// Spec §7 constants. In production these are overridable via remote config (§12);
// domain functions accept overrides where relevant and never hard-code prices/models.
export const KCAL_PER_KG = 7700;
export const DEFAULT_PACE_LOSE = 0.5;
export const DEFAULT_PACE_GAIN = 0.25;
export const MAX_PACE_GAIN = 0.5;
export const KCAL_FLOOR = { female: 1200, male: 1500, unspecified: 1400 } as const;
export const ACTIVITY_FACTOR = {
  sedentary: 1.2,
  light: 1.375,
  active: 1.55,
  very_active: 1.725,
} as const;
export const WATER_ML_PER_KG = 33;
export const GLASS_ML = 250;
export const PORTION_MULTIPLIER = { S: 0.7, M: 1.0, L: 1.4 } as const;
