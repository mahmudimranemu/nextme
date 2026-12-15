// §10.3 Feature gating matrix. Single entry point: canUse().
export type Feature =
  | 'onboarding'
  | 'today'
  | 'text_logging'
  | 'photo_logging'
  | 'menu_scan'
  | 'next_meal_alternatives'
  | 'vision_live_projection'
  | 'vision_static'
  | 'recipes_all'
  | 'recipes_free'
  | 'share_card_vision'
  | 'share_card_basic'
  | 'safety_privacy';

export interface Entitlement {
  premium: boolean;
  expiresAt?: string | null; // ISO timestamp
  inTrial?: boolean;
}

export interface QuotaState {
  photoUsedToday: number;
  menuUsedThisWeek: number;
  freePhotoPerDay?: number; // Remote Config, default 3 (§12)
  freeMenuPerWeek?: number; // Remote Config, default 1 (§12)
}

export function isPremium(entitlement: Entitlement, now: Date = new Date()): boolean {
  if (!entitlement.premium) return false;
  if (!entitlement.expiresAt) return true;
  return new Date(entitlement.expiresAt).getTime() > now.getTime();
}

export type GateResult =
  | { allowed: true }
  | { allowed: false; reason: 'premium_required' | 'quota_exceeded'; limit?: number };

export function canUse(
  feature: Feature,
  entitlement: Entitlement,
  quota: QuotaState,
  now: Date = new Date(),
): GateResult {
  const premium = isPremium(entitlement, now);
  switch (feature) {
    case 'onboarding':
    case 'today':
    case 'text_logging':
    case 'vision_static':
    case 'recipes_free':
    case 'share_card_basic':
    case 'safety_privacy':
      return { allowed: true };
    case 'photo_logging': {
      if (premium) return { allowed: true };
      const limit = quota.freePhotoPerDay ?? 3;
      return quota.photoUsedToday < limit
        ? { allowed: true }
        : { allowed: false, reason: 'quota_exceeded', limit };
    }
    case 'menu_scan': {
      if (premium) return { allowed: true };
      const limit = quota.freeMenuPerWeek ?? 1;
      return quota.menuUsedThisWeek < limit
        ? { allowed: true }
        : { allowed: false, reason: 'quota_exceeded', limit };
    }
    case 'next_meal_alternatives':
    case 'vision_live_projection':
    case 'recipes_all':
    case 'share_card_vision':
      return premium ? { allowed: true } : { allowed: false, reason: 'premium_required' };
  }
}
