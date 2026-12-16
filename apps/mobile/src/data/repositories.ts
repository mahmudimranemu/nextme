import type { FoodLog, PlanData, Profile } from '@shapeward/domain';

// Repository interfaces (spec §4.3): screens/hooks depend on these, never on
// the backend SDK directly. Supabase implementations land in M2+; the
// interfaces keep the backend swappable.
export interface ProfileRepository {
  getProfile(userId: string): Promise<Profile | null>;
  saveProfile(userId: string, profile: Profile, plan: PlanData): Promise<void>;
}

export interface LogRepository {
  addFoodLog(userId: string, log: FoodLog): Promise<void>;
  addWater(userId: string, date: string, ml: number): Promise<void>;
  addWeighIn(userId: string, date: string, weightKg: number): Promise<void>;
}

export interface AiRepository {
  // Calls Supabase Edge Functions (analyze-text / analyze-photo / scan-menu).
  // No AI keys in the app. Typed stubs until M4/M5.
  analyzeText(text: string, slot: string): Promise<unknown>;
  analyzePhoto(uploadPath: string, slot: string): Promise<unknown>;
  scanMenu(uploadPath: string, remainingKcal: number): Promise<unknown>;
}
