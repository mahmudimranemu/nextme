export type SexForCalc = 'female' | 'male' | 'unspecified';
export type ActivityLevel = 'sedentary' | 'light' | 'active' | 'very_active';
export type GoalType = 'lose' | 'maintain' | 'gain' | 'lean_muscle';
export type DietStyle =
  | 'balanced'
  | 'higher_protein'
  | 'lower_carb'
  | 'moderate_carb'
  | 'plant_protein';
export type DietPref =
  | 'halal'
  | 'vegetarian'
  | 'vegan'
  | 'pescatarian'
  | 'gluten_free'
  | 'dairy_free'
  | 'kosher';
export type HealthFlag =
  | 't2_diabetes'
  | 'thyroid'
  | 'pcos'
  | 'high_bp'
  | 'pregnant_or_breastfeeding';
export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'evening_snack';
export type BmiBand = 'underweight' | 'healthy' | 'overweight' | 'obese';

export interface ProfileInput {
  birthYear: number;
  sexForCalc: SexForCalc;
  heightCm: number;
  currentWeightKg: number;
  activity: ActivityLevel;
  goalType: GoalType;
  dietStyle: DietStyle;
  healthFlags?: HealthFlag[];
}

export interface Plan {
  targetWeightKg: number;
  startDate: string; // yyyy-MM-dd (user local)
  paceKgPerWeek: number;
  dailyKcal: number;
  macros: { proteinG: number; carbsG: number; fatG: number; fibreG: number };
  waterMl: number;
  waterGlasses: number;
  goalDate: string; // yyyy-MM-dd
  version: number;
}
