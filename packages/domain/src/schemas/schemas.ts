import { z } from 'zod';

// §6 / §13 shared schemas. Used by app, backend functions and rule tests,
// whichever backend is chosen (Firebase or Supabase — decision pending).

export const sexForCalcSchema = z.enum(['female', 'male', 'unspecified']);
export const activitySchema = z.enum(['sedentary', 'light', 'active', 'very_active']);
export const goalTypeSchema = z.enum(['lose', 'maintain', 'gain', 'lean_muscle']);
export const dietStyleSchema = z.enum([
  'balanced',
  'higher_protein',
  'lower_carb',
  'moderate_carb',
  'plant_protein',
]);
export const dietPrefSchema = z.enum([
  'halal',
  'vegetarian',
  'vegan',
  'pescatarian',
  'gluten_free',
  'dairy_free',
  'kosher',
]);
export const healthFlagSchema = z.enum([
  't2_diabetes',
  'thyroid',
  'pcos',
  'high_bp',
  'pregnant_or_breastfeeding',
]);
export const mealSlotSchema = z.enum(['breakfast', 'lunch', 'snack', 'dinner', 'evening_snack']);
export const dateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'yyyy-MM-dd');
export const timeStringSchema = z.string().regex(/^\d{2}:\d{2}$/, 'HH:MM');

export const profileSchema = z.object({
  birthYear: z.number().int().min(1900).max(2100),
  sexForCalc: sexForCalcSchema,
  heightCm: z.number().min(100).max(250),
  startWeightKg: z.number().min(25).max(350),
  activity: activitySchema,
  goalType: goalTypeSchema,
  dietPrefs: z.array(dietPrefSchema).default([]),
  allergens: z.array(z.string()).default([]),
  dislikes: z.array(z.string()).default([]),
  healthFlags: z.array(healthFlagSchema).default([]),
  dietStyle: dietStyleSchema,
  schedule: z.object({
    wake: timeStringSchema,
    sleep: timeStringSchema,
    meals: z.array(
      z.object({ slot: mealSlotSchema, time: timeStringSchema, enabled: z.boolean() }),
    ),
  }),
});
export type Profile = z.infer<typeof profileSchema>;

export const planSchema = z.object({
  targetWeightKg: z.number().min(25).max(350),
  startDate: dateStringSchema,
  paceKgPerWeek: z.number().min(0).max(1),
  dailyKcal: z.number().min(1000).max(6000),
  macros: z.object({
    proteinG: z.number().min(0),
    carbsG: z.number().min(0),
    fatG: z.number().min(0),
    fibreG: z.number().min(0),
  }),
  waterMl: z.number().min(0).max(5000),
  waterGlasses: z.number().min(0).max(20),
  goalDate: dateStringSchema,
  version: z.number().int().min(1),
});
export type PlanData = z.infer<typeof planSchema>;

export const foodLogItemSchema = z.object({
  name: z.string().min(1),
  portion: z.enum(['S', 'M', 'L']),
  grams: z.number().positive().optional(),
  kcalLow: z.number().min(0),
  kcalHigh: z.number().min(0),
  kcal: z.number().min(0).max(5000),
  proteinG: z.number().min(0),
  carbsG: z.number().min(0),
  fatG: z.number().min(0),
  fibreG: z.number().min(0),
  confidence: z.enum(['high', 'medium', 'low']),
});

export const foodLogSchema = z.object({
  date: dateStringSchema,
  slot: mealSlotSchema,
  source: z.enum(['suggested', 'text', 'photo', 'menu', 'recipe', 'recent', 'favourite']),
  items: z.array(foodLogItemSchema).min(1),
  totalKcal: z.number().min(0).max(5000),
  recipeId: z.string().optional(),
});
export type FoodLog = z.infer<typeof foodLogSchema>;

export const recipeSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  slots: z.array(mealSlotSchema).min(1),
  timeMin: z.number().int().positive(),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  servingsBase: z.number().positive(),
  kcal: z.number().min(0),
  proteinG: z.number().min(0),
  carbsG: z.number().min(0),
  fatG: z.number().min(0),
  fibreG: z.number().min(0),
  diet: z.array(dietPrefSchema),
  allergens: z.array(z.string()),
  tags: z.array(z.string()),
  tier: z.enum(['free', 'premium']),
  ingredients: z
    .array(z.object({ name: z.string().min(1), qty: z.number().positive(), unit: z.string() }))
    .min(1),
  steps: z.array(z.string().min(1)).min(1),
  image: z.string(),
  imageCredit: z.string().optional(),
});
export type Recipe = z.infer<typeof recipeSchema>;

export const avatarSchema = z.object({
  sexBase: z.enum(['f', 'm']),
  skinTone: z.number().int().min(0).max(7),
  bodyShape: z.enum(['A', 'B', 'C', 'D', 'E']),
  clothing: z.enum(['athletic', 'relaxed', 'modest']),
  hijab: z.boolean(),
  hair: z.number().int().min(0).max(5),
});
export type AvatarConfig = z.infer<typeof avatarSchema>;
